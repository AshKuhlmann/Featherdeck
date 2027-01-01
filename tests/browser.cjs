const { chromium, webkit, devices } = require("playwright");
const http = require("node:http"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
let down = false;
const server = http.createServer((req, res) => {
  if (down) return req.socket.destroy();
  const name = req.url === "/" ? "index.html" : req.url.slice(1);
  if (!/^[\w.-]+$/.test(name) || !fs.existsSync("docs/" + name)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    {
      js: "application/javascript",
      html: "text/html",
      css: "text/css",
      webmanifest: "application/manifest+json",
    }[name.split(".").pop()] || "image/" + name.split(".").pop(),
  );
  res.end(fs.readFileSync("docs/" + name));
});
async function run(engine, url) {
  const browser = await engine.launch();
  let sha,
    fail = null,
    blobs = new Map(),
    errors = [];
  const remote = () => JSON.parse(Buffer.from(blobs.get(sha), "base64"));
  async function device() {
    const ctx = await browser.newContext({ ...devices["iPhone 13"] });
    const p = await ctx.newPage();
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text());
    });
    p.setDefaultTimeout(7000);
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e);
    });
    p.on("dialog", async (d) => {
      if (d.type() === "alert") {
        console.error(d.message());
        errors.push(d.message());
      }
      await d.accept();
    });
    await p.addInitScript(() => {
      const real = window.fetch;
      window.fetch = async (url, options) => {
        if (!String(url).startsWith("https://api.github.com/"))
          return real(url, options);
        const result = await window.githubMock(
          String(url),
          options.method,
          options.body,
        );
        if (!result) throw new TypeError("Network interrupted");
        return new Response(JSON.stringify(result.json), {
          status: result.status || 200,
        });
      };
    });
    await p.exposeFunction("githubMock", (url, method, body) => {
      const r = { abort: () => null, fulfill: (x) => x };

      if (fail === "offline") return r.abort();
      const path = new URL(url).pathname;
      if (method === "PUT") {
        const { sha: prev, content } = JSON.parse(body);
        if (fail === "race" || prev !== sha)
          return r.fulfill({ status: 409, json: {} });
        sha = String(blobs.size + 1).padStart(40, "0");
        blobs.set(sha, content);
        if (fail === "interrupted") return r.abort();
        return r.fulfill({ json: { content: { sha } } });
      }
      return r.fulfill({
        json: path.endsWith("/contents/")
          ? sha
            ? [{ name: "library.json", sha }]
            : []
          : path.includes("/git/blobs/")
            ? { content: blobs.get(path.split("/").pop()) }
            : { private: fail !== "public" },
      });
    });
    await p.goto(url);
    await p.waitForSelector('footer:has-text("Ready offline")');
    const click = (a) =>
      p
        .locator('[data-action="' + a + '"]:visible')
        .first()
        .click();
    async function sync(message) {
      await click("sync");
      if (await p.isVisible("#token"))
        await p.fill("#token", "github_pat_test");
      await p.click("#syncNow");
      if (message) {
        await p.locator("#progress").filter({ hasText: message }).waitFor();
        await click("close");
      } else
        await p
          .waitForSelector("dialog", { state: "hidden" })
          .catch(async (e) => {
            console.log(await p.innerText("dialog"));
            throw e;
          });
    }
    async function rate(n) {
      await click("study");
      await click("show");
      await p
        .locator("[data-action=rate]")
        .nth(n - 1)
        .click();
      await p.waitForSelector("[data-action=undo]");
      await click("Decks");
    }
    async function edit(back) {
      await click("Browse");
      await p.fill("#search", "Canada");
      await click("edit");
      await p.fill("[name=back]", back);
      await p.click("form button.primary");
      await click("Decks");
    }
    return { ctx, p, click, sync, rate, edit };
  }
  try {
    const a = await device();
    assert(await a.p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await a.sync();
    assert.equal(remote().cards.length, 12);
    const b = await device();
    await b.sync();
    assert(
      await a.p.evaluate(
        async () =>
          !!navigator.serviceWorker.controller &&
          !!(await caches.match(location.href)),
      ),
    );
    // WebKit's network emulation rejects navigation before consulting the service worker.
    // Disconnect the local origin instead.
    if (engine === webkit) {
      down = true;
    } else await a.ctx.setOffline(true);
    await a.p.reload();
    await a.p.waitForSelector('footer:has-text("Ready offline")');
    await a.rate(3);
    fail = "offline";
    await a.sync(/offline|interrupted/);
    fail = null;
    down = false;
    await a.ctx.setOffline(false);
    await b.rate(4);
    await b.sync();
    await a.sync();
    assert.equal(remote().logs.length, 2);
    assert.equal(remote().cards[0].schedule.reps, 2);
    assert.equal(remote().logs[1].before.reps, 1);
    await b.sync();
    const clean = sha;
    await b.sync();
    assert.equal(sha, clean);
    console.log(
      engine.name(),
      "offline, overlapping reviews, idempotent retry passed",
    );
    await a.edit("Ottawa 🍁");
    await b.rate(2);
    await b.sync();
    await a.sync();
    assert.equal(remote().logs.length, 3);
    assert.equal(
      remote().cards.find((c) => c.front.includes("Canada")).back,
      "Ottawa 🍁",
    );
    await a.rate(1);
    fail = "race";
    await a.sync("retry");
    assert.equal(remote().logs.length, 3);
    fail = "interrupted";
    await a.sync("interrupted");
    fail = null;
    await a.sync();
    assert.equal(remote().logs.length, 4);
    await b.sync();
    await a.edit("A");
    await b.edit("B");
    await a.sync();
    const saved = sha;
    await b.sync("paused");
    assert.equal(sha, saved);
    fail = "public";
    await b.sync("private");
    fail = null;
    console.log(
      engine.name(),
      "independent edits, lost response, conflicts, private-only checks passed",
    );
    await b.click("sync");
    await b.p.locator("summary").last().click();
    await b.click("pull");
    await b.p.waitForSelector("dialog", { state: "hidden" });
    await b.click("settings");
    await b.click("recovery");
    await b.p.waitForSelector("dialog", { state: "hidden" });
    await b.click("Browse");
    await b.p.fill("#search", "Canada");
    await b.click("edit");
    assert.equal(await b.p.inputValue("[name=back]"), "B");
    await b.click("close");
    const c = await device();
    await c.click("new");
    await c.p.fill("[name=name]", "Vocabulary");
    await c.p.click("form button.primary");
    await c.click("import");
    await c.p.setInputFiles("[name=file]", {
      name: "data.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        'Front,Back,Type\n"hello, world",bonjour,Basic\n{{c1::Red}} and {{c2::Blue}},,Cloze',
      ),
    });
    await c.p.click("form button.primary");
    await c.p.waitForSelector("dialog", { state: "hidden" });
    await c.sync();
    assert.equal(remote().cards.length, 27);
    assert.equal(remote().logs.length, 4);
    const afterImport = sha;
    await c.sync();
    assert.equal(sha, afterImport);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "recovery passed");
  } finally {
    await browser.close();
  }
}
(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  try {
    for (const engine of [webkit, chromium])
      await run(
        engine,
        process.argv[2] || "http://127.0.0.1:" + server.address().port + "/",
      );
  } finally {
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
