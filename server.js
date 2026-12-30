const express = require("express");
const { DatabaseSync } = require("node:sqlite");
const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const derive = require("node:util").promisify(scrypt);
const fs = require("node:fs");
process.umask(0o077);
const dir = process.env.DATA_DIR || __dirname + "/data";
fs.mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(dir + "/notes.db");
db.exec(`CREATE TABLE IF NOT EXISTS users(
 name TEXT PRIMARY KEY COLLATE NOCASE, salt TEXT, hash BLOB, admin INTEGER,
 workspace TEXT, revision INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER)`);
const sql = (query) => db.prepare(query);
const token = () => randomBytes(32).toString("hex");
async function create(name, password, admin = 0) {
  const salt = token(),
    hash = await derive(password, salt, 64, {
      N: 32768,
      maxmem: 64 * 1024 ** 2,
    });
  return sql(
    "INSERT OR IGNORE INTO users(name,salt,hash,admin) VALUES(?,?,?,?)",
  ).run(name, salt, hash, admin).changes;
}
const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
  );
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.use(express.static(__dirname + "/public"));
const modules = __dirname + "/node_modules/";
app.use("/quill", express.static(modules + "quill/dist"));
app.get("/icons.svg", (req, res) =>
  res.sendFile(modules + "lucide-static/sprite.svg"),
);
app.get("/inter.woff2", (req, res) =>
  res.sendFile(
    modules + "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  ),
);
app.use(
  "/api",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET" && req.get("X-PiNotes") !== "1")
      return res.sendStatus(403);
    req.sid =
      req.headers.cookie?.match(/(?:^|; *)pinotes=([a-f0-9]{64})/)?.[1] || "";
    req.user = sql(
      "SELECT users.name,admin FROM sessions JOIN users USING(name) WHERE token=? AND expires>?",
    ).get(req.sid, Date.now());
    if (!req.user && req.path != "/login") return res.sendStatus(401);
    next();
  },
  express.json({ limit: "10mb" }),
);
const attempts = new Map();
app.post("/api/login", async (req, res) => {
  const { name, password } = req.body;
  if (
    typeof name !== "string" ||
    typeof password !== "string" ||
    password.length > 256
  )
    return res.sendStatus(400);
  const now = Date.now();
  const rate = attempts.get(req.ip);
  const entry = rate?.until > now ? rate : { until: now + 60000, count: 0 };
  attempts.set(req.ip, entry);
  if (++entry.count > 12) return res.sendStatus(429);
  const u = sql("SELECT name,salt,hash FROM users WHERE name=?").get(name);
  const hash = await derive(password, u?.salt || token(), 64, {
    N: 32768,
    maxmem: 64 * 1024 ** 2,
  });
  if (!u || !timingSafeEqual(hash, u.hash)) return res.sendStatus(401);
  const sid = token(),
    maxAge = 7 * 86400000;
  sql("DELETE FROM sessions WHERE expires<=? OR token=?").run(now, req.sid);
  sql("INSERT INTO sessions VALUES(?,?,?)").run(sid, u.name, now + maxAge);
  res
    .cookie("pinotes", sid, {
      httpOnly: true,
      sameSite: "strict",
      secure: req.secure || process.env.SECURE_COOKIE === "1",
      maxAge,
    })
    .json({});
});
app.post("/api/logout", (req, res) => {
  sql("DELETE FROM sessions WHERE token=?").run(req.sid);
  res.clearCookie("pinotes").json({});
});
app.use("/api/users", (req, res, next) =>
  req.user.admin ? next() : res.sendStatus(403),
);
app.get("/api/users", (req, res) =>
  res.json(sql("SELECT name,admin FROM users ORDER BY admin DESC,name").all()),
);
app.post("/api/users", async (req, res) => {
  const { name, password } = req.body;
  if (
    typeof name !== "string" ||
    !/^[a-z0-9_.-]{3,32}$/i.test(name) ||
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 256
  )
    return res.sendStatus(400);
  if (!(await create(name, password))) return res.sendStatus(409);
  res.json({});
});
const revisionFor = sql("SELECT revision FROM users WHERE name=?");
app.get("/api/workspace", (req, res) => {
  if (req.query.since !== undefined) {
    const { revision } = revisionFor.get(req.user.name);
    if (String(revision) === req.query.since)
      return res.json({ name: req.user.name, revision });
  }
  const { workspace, revision } = sql(
    "SELECT workspace,revision FROM users WHERE name=?",
  ).get(req.user.name);
  res.json({ ...req.user, workspace: JSON.parse(workspace), revision });
});
app.put("/api/workspace", (req, res) => {
  const { workspace, revision } = req.body;
  if (req.body.name !== req.user.name) return res.sendStatus(409);
  if (
    !Array.isArray(workspace?.books) ||
    !Array.isArray(workspace.pages) ||
    !Number.isInteger(revision)
  )
    return res.sendStatus(400);
  const saved = sql(
    "UPDATE users SET workspace=?,revision=revision+1 WHERE name=? AND revision=?",
  ).run(JSON.stringify(workspace), req.user.name, revision);
  if (!saved.changes) return res.sendStatus(409);
  res.json({ revision: revision + 1 });
});
// A separate LAN listener keeps the loopback reverse proxy available.
function serveLan(port) {
  if (!fs.existsSync(dir + "/lan-ip")) return;
  try {
    const ip = fs.readFileSync(dir + "/lan-ip", "utf8").trim();
    if (require("node:net").isIPv4(ip) === false || ip === "0.0.0.0")
      throw Error("Expected a specific IPv4 address in lan-ip");
    const server = require("node:https").createServer({
      key: fs.readFileSync(dir + "/lan.key"),
      cert: fs.readFileSync(dir + "/lan.crt"),
    }, app);
    server.on("error", (error) => {
      console.error("LAN HTTPS:", error.message);
      if (error.code === "EADDRNOTAVAIL")
        setTimeout(() => server.listen(port, ip), 15000).unref();
    });
    server.listen(port, ip, () => console.log("PiNotes https://" + ip + ":" + port));
  } catch (error) {
    console.error("LAN HTTPS:", error.message);
  }
}

async function start() {
  if (!sql("SELECT name FROM users WHERE admin=1").get()) {
    const name = process.env.ADMIN_USERNAME;
    if (!name || !/^[a-z0-9_.-]{3,32}$/i.test(name))
      throw Error("Set ADMIN_USERNAME on first run (3–32 letters, numbers, dots, underscores or hyphens)");
    const password = process.env.ADMIN_PASSWORD;
    if (!password || password.length < 8 || password.length > 256)
      throw Error("Set ADMIN_PASSWORD on first run (8–256 characters)");
    await create(name, password, 1);
  }
  const port = Number(process.env.PORT || 3180),
    host = process.env.HOST || "127.0.0.1";
  serveLan(port);
  app.listen(port, host, () =>
    console.log("PiNotes http://" + host + ":" + port),
  );
}
start();
