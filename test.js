const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const dir = fs.mkdtempSync("/tmp/pinotes-");
const password = require("node:crypto").randomUUID();
const server = require("child_process").spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    DATA_DIR: dir,
    ADMIN_USERNAME: "test-admin",
    ADMIN_PASSWORD: password,
    PORT: "13781",
    HOST: "127.0.0.1",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
async function test() {
  let browser;
  try {
    await Promise.race([
      require("events").once(server.stdout, "data"),
      require("events")
        .once(server, "exit")
        .then(() => {
          throw Error("Startup failed");
        }),
    ]);
    browser = await chromium.launch();
    const p = await browser.newPage({ viewport: { width: 1380, height: 860 } });
    p.setDefaultTimeout(5000);
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:13781");
    const login = async (name) => {
      await p.fill("#signin input[name=name]", name);
      await p.fill("#signin input[name=password]", password);
      await p.click("#signin .primary");
      await p.waitForSelector(".ql-editor");
    };
    await p.waitForSelector("#signin");
    if (process.env.SHOTS)
      await p.screenshot({ path: "/tmp/pinotes-login.png" });
    await login("test-admin");
    if (process.env.SHOTS)
      await p.screenshot({ path: "/tmp/pinotes-desk.png" });
    await p.click("[data-action=users]");
    await p.fill("#modal input[name=name]", "member");
    await p.fill("#modal input[name=password]", password);
    await p.click("#modal .primary");
    await p.waitForSelector(".users >> text=member");
    await p.click("[data-action=close]");
    await p.click("#new");
    await p.fill("#title", "Private");
    await p.fill(".ql-editor", "needle");
    await p.waitForSelector("#saved >> text=Saved");
    await p.reload();
    await p.fill("#search", "needle");
    await p.waitForSelector(".card >> text=Private");
    await p.fill("#search", "");
    await p.click("[data-action=trash]");
    await p.click("[data-view=trash]");
    await p.click("[data-action=restore]");
    await p.click("[data-view=all]");
    await p.waitForSelector(".card >> text=Private");
    await p.waitForSelector("#saved >> text=Saved");
    await p.click("[data-action=logout]");
    await login("member");
    assert.equal(await p.locator("[data-action=users]").count(), 0);
    assert.equal(
      (await p.request.get("http://127.0.0.1:13781/api/users")).status(),
      403,
    );
    assert.equal(await p.locator(".card").count(), 1);
    const url = "http://127.0.0.1:13781/api/workspace";
    const snapshot = await (await p.request.get(url)).json();
    for (const override of [{ name: "test-admin" }, { revision: -1 }]) {
      const r = await p.request.put(url, {
        headers: { "X-PiNotes": "1" },
        data: { ...snapshot, workspace: { books: [], pages: [] }, ...override },
      });
      assert.equal(r.status(), 409);
    }
    await p.setViewportSize({ width: 390, height: 800 });
    await p.click(".card");
    await p.click("#back");
    await p.click("#menu");
    await p.click("#new");
    await p.fill("#title", "Mobile");
    await p.waitForSelector("#saved >> text=Saved");
    console.log("PiNotes browser checks passed");
  } finally {
    await browser?.close();
    server.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
test();
