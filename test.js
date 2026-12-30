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
    const p = await browser.newPage({ colorScheme: "dark", viewport: { width: 1380, height: 860 } });
    p.setDefaultTimeout(5000);
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:13781");
    const primary = p;
    const login = async (name, p = primary) => {
      await p.fill("#signin input[name=name]", name);
      await p.fill("#signin input[name=password]", password);
      await p.click("#signin .primary");
      await p.waitForSelector(".ql-editor");
    };
    await p.waitForSelector("#signin");
    const theme = () => p.locator("html").getAttribute("data-theme");
    assert.equal(await theme(), "dark");
    assert.equal((await p.request.get("http://127.0.0.1:13781/favicon.svg")).status(), 200);
    await p.waitForFunction(() => document.querySelector("#art .brand svg").getBBox().width > 0);
    if (process.env.SHOTS)
      await p.screenshot({ path: "/tmp/pinotes-night.png" });
    await p.setViewportSize({ width: 320, height: 568 });
    const brand = await p.locator("#signin .brand").boundingBox();
    const toggle = await p.locator("#login .theme").boundingBox();
    assert(toggle.x + toggle.width <= 320 && toggle.y < brand.y + brand.height);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.click("#login .theme");
    await p.setViewportSize({ width: 1380, height: 860 });
    assert.equal(await theme(), "light");
    if (process.env.SHOTS)
      await p.screenshot({ path: "/tmp/pinotes-login.png" });
    await login("test-admin");
    if (process.env.SHOTS)
      await p.screenshot({ path: "/tmp/pinotes-desk.png" });
    assert.equal(await theme(), "light");
    await p.waitForSelector("#saved >> text=Saved");
    await p.click("aside .theme");
    await p.emulateMedia({ colorScheme: "light" });
    await p.reload();
    await p.waitForSelector(".ql-editor");
    assert.equal(await theme(), "dark");
    await p.waitForFunction(() => document.querySelector(".card svg").getBBox().width > 0);
    if (process.env.SHOTS)
      await p.screenshot({ path: "/tmp/pinotes-dark.png" });
    await p.click("[data-action=users]");
    await p.fill("#modal input[name=name]", "member");
    await p.fill("#modal input[name=password]", password);
    await p.click("#modal .primary");
    await p.waitForSelector(".users >> text=member");
    await p.click("[data-action=close]");
    await p.waitForSelector("#saved >> text=Saved");
    const other = await browser.newPage();
    other.setDefaultTimeout(7000);
    other.on("pageerror",console.error);
    await other.goto("http://127.0.0.1:13781");
    await login("test-admin", other);
    await p.click("#new");
    await p.fill("#title", "Private");
    await p.fill(".ql-editor", "needle");
    await p.waitForSelector("#saved >> text=Saved");
    await other.click(".card strong:text-is(\"Private\")");
    await other.waitForSelector(".ql-editor >> text=needle");
    await other.fill(".ql-editor", "needle synced");
    await p.waitForSelector(".ql-editor >> text=needle synced", {timeout: 7000});
    await p.reload();
    await p.fill("#search", "needle");
    await p.waitForSelector(".card strong:text-is(\"Private\")");
    await p.fill("#search", "");
    await p.click("[data-action=trash]");
    await other.locator(".card strong:text-is(\"Private\")").waitFor({state: "detached"});
    await p.click("[data-view=trash]");
    await p.click("[data-action=restore]");
    await p.click("[data-view=all]");
    await p.waitForSelector(".card strong:text-is(\"Private\")");
    await p.waitForSelector("#saved >> text=Saved");
    await other.click(".card strong:text-is(\"Private\")");
    // Delay a local save until the other session has already saved a newer version.
    let release;
    const hold = new Promise(resolve => release = resolve);
    await other.route("**/api/workspace", async route => {
      await hold;
      await route.continue();
    });
    await other.fill(".ql-editor", "unsaved local text");
    await p.fill(".ql-editor", "remote text");
    await p.waitForSelector("#saved >> text=Saved");
    release();
    await other.waitForSelector("#saved >> text=Changed elsewhere");
    assert.equal(await other.locator(".ql-editor").innerText(), "unsaved local text");
    await other.close();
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
    await p.click("aside .theme");
    assert.equal(await theme(), "light");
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
