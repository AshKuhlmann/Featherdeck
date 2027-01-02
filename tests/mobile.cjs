const { chromium, webkit, devices } = require("playwright");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
let old = false, upgrade = false;
const server = http.createServer((req, res) => {
  const path = req.url === "/" ? "index.html" : req.url.slice(1);
  if (!/^[\w.-]+$/.test(path) || !fs.existsSync("docs/" + path)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    {
      js: "application/javascript",
      svg: "image/svg+xml",
      html: "text/html",
      webmanifest: "application/manifest+json",
      css: "text/css",
    }[path.split(".").pop()] || "image/" + path.split(".").pop(),
  );
  res.setHeader("Cache-Control", "no-store");
  if (upgrade && path === "sw.js") return res.end(fs.readFileSync("docs/sw.js", "utf8")
    .replace(/featherdeck-v1-\d+/, "featherdeck-v1-fixture"));
  res.end(
    old
      ? execFileSync("git", ["show", "1fc34ad:docs/" + path])
      : fs.readFileSync("docs/" + path),
  );
});
async function run(engine, url) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({
      ...devices["iPhone 13"],
      viewport: { width: 375, height: 667 },
    });
    const errors = [];
    let p;
    async function open() {
      p = await context.newPage();
      p.setDefaultTimeout(6500);
      p.on("dialog", async (d) => {
        if (d.type() === "alert") errors.push(d.message());
        await d.accept();
      });
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(url);
      await p.waitForSelector('body>footer:has-text("Ready offline")');
    }
    const click = (a) =>
      p
        .locator('[data-action="' + a + '"]:visible')
        .first()
        .click();
    const fill = (k, v) => p.fill("[name=" + k + "]", v);
    const submit = () => p.click("form .primary");
    const snap = async (k) => {
      if (process.env.SHOTS && engine === webkit)
        await p.screenshot({ path: process.env.SHOTS + "/" + k + ".png" });
    };
    upgrade = false;
    old = !process.argv[2];
    await open();
    await click("study");
    await click("show");
    await p.locator("[data-action=rate]").last().click();
    await p.waitForSelector("[data-action=undo]");
    if (old) {
      old = false;
      await p.evaluate(async () => {
        const r = await navigator.serviceWorker.ready;
        await r.update();
      });
      await p.waitForFunction(
        async () => !!(await navigator.serviceWorker.ready).waiting,
      );
      // Opening another client while the last one closes can still load the
      // old document. Exercise the explicit upgrade and its reload first.
      await Promise.all([
        p.waitForEvent("load"),
        click("update"),
      ]);
      await p.waitForSelector("body>footer:has-text('Ready offline')");
      await p.waitForFunction(async () => {
        const names = await caches.keys();
        return !names.includes("featherdeck-v1-3") &&
          !!(await caches.match("./study.js"));
      });
      await p.close();
      await open();
    }
    await click("Stats");
    await click("History");
    assert.match(await p.innerText("main"), /Canada/);
    assert.equal(await p.locator(".activity li").count(), 7);
    assert.match(await p.innerText(".activity"), /1 review in the last 7 days/);
    await click("Decks");
    await snap("home");
    await click("new");
    await fill("name", "Quick study");
    await submit();
    await click("add");
    await fill("front", "What is 2+2?");
    await fill("back", "4");
    await p.setInputFiles("[name=pic]", "docs/192.png");
    await p.click("#another");
    await p.waitForFunction(
      () => document.querySelector("[name=front]")?.value === "",
    );
    await p.selectOption("[name=kind]", "Cloze");
    await fill("front", "Earth orbits the Sun");
    await p
      .locator("[name=front]")
      .evaluate((el) => el.setSelectionRange(17, 20));
    await click("cloze");
    assert.equal(
      await p.inputValue("[name=front]"),
      "Earth orbits the {{c1::Sun}}",
    );
    await submit();
    await click("Decks");
    await p.getByText("Quick study", { exact: false }).first().click();
    await p.click("dialog [data-action=study]");
    await click("show");
    await p.waitForSelector("main img");
    await snap("study");
    await click("rate");
    await click("undo");
    await p.waitForSelector("main:has-text('0 done')");
    assert.match(await p.innerText("main"), /0 done/);
    await click("Decks");
    console.log(
      engine.name(),
      "existing review, image, batch editor, cloze and undo passed",
    );
    await click("Browse");
    await click("import");
    const file = async (str) =>
      p.setInputFiles("[name=file]", {
        name: "cards.txt",
        mimeType: "text/plain",
        buffer: Buffer.from(str),
      });
    await file('Front,Back\n"Unclosed,example');
    await p.waitForSelector('#preview:has-text("quote")');
    assert(await p.isDisabled("form .primary"));
    const input =
      "#separator:tab\n#html:true\n#tags column:3\nHello<br>world\tbonjour\ttag\nHello<br>world\tbonjour\tother\n{{c1::Sun}} and {{c2::Moon}}\tSky\ttag";
    await file(input);
    await p.waitForSelector('#preview:has-text("3 cards to add")');
    await snap("preview");
    await submit();
    await click("import");
    await file(input);
    await p.waitForSelector('#preview:has-text("0 cards to add")');
    assert(await p.isDisabled("form .primary"));
    await file(
      Array.from(
        { length: 1500 },
        (_, n) => "word " + n + "\tmeaning " + n,
      ).join("\n"),
    );
    await p.waitForSelector('#preview:has-text("1500 cards")');
    await submit();
    await p.waitForSelector("[data-action=moreCards]");
    assert.equal(await p.locator("#results .row").count(), 50);
    await p.fill("#search", "word 1499");
    await click("edit");
    // Fail one real storage write. Preserve the form for a retry.
    await p.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (args[1] === "data") {
          IDBObjectStore.prototype.put = put;
          throw new DOMException("test", "QuotaExceededError");
        }
        return put.apply(this, args);
      };
    });
    await fill("back", "retry me");
    await submit();
    await p.waitForSelector('#formError:has-text("Storage is full")');
    assert.equal(await p.inputValue("[name=back]"), "retry me");
    await submit();
    await p.waitForSelector("dialog", { state: "hidden" });
    await p.reload();
    await click("Browse");
    await p.fill("#search", "retry me");
    assert.equal(await p.locator("#results .row button").count(), 1);
    console.log(
      engine.name(),
      "bad input, duplicate skip, 1500 rows, storage rollback and retry passed",
    );
    await click("settings");
    await p.click("dialog [data-id=library]");
    await p.setInputFiles("#restore", {
      name: "bad.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"version":1}'),
    });
    await p.waitForSelector('#formError:has-text("Invalid")');
    await click("close");
    for (const width of [320, 375, 390, 430]) {
      await p.setViewportSize({ width, height: 680 });
      await click("Decks");
      assert(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        "Decks overflow " + width,
      );
      await click("settings");
      assert(
        await p.evaluate(() => {
          const d = document.querySelector("dialog");
          return d.scrollWidth <= d.clientWidth + 1;
        }),
        "Settings overflow " + width,
      );
      await click("close");
    }
    await click("settings");
    await p.click("dialog [data-id=library]");
    await click("examples");
    await p.waitForSelector("dialog", { state: "hidden" });
    const remaining = await p.innerText("main");
    assert.match(remaining, /World Geography/);
    assert.match(remaining, /Quick study/);
    assert.doesNotMatch(remaining, /Biology Basics|Astronomy/);
    await click("Stats");
    await click("History");
    const download = p.waitForEvent("download");
    await click("backup");
    const backupPath = await (await download).path();

    const contents = JSON.parse(fs.readFileSync(backupPath));
    assert.equal(contents.logs.length, 1);
    assert.equal(contents.cards.length, 1510);
    assert.equal(
      new Set(contents.cards.map((c) => c.id)).size,
      contents.cards.length,
    );
    assert.equal(
      contents.cards.filter((c) => c.front === "word 1499").length,
      1,
    );
    assert(
      contents.cards
        .find((c) => c.front === "What is 2+2?")
        .image.startsWith("data:image/png"),
    );
    const other = await context.newPage();
    await other.goto(url);
    await other.waitForSelector("body>footer:has-text('Ready offline')");
    // Appearance is local to the browser. A real settings write makes p stale.
    await other.locator("[data-action=settings]").first().click();
    await other.click("dialog [data-id=study]");
    await other.fill("[name=newLimit]", "23");
    await other.click("form .primary");
    await other.locator("dialog").waitFor({ state: "hidden" });
    await p.evaluate(() => {
      const f = window.fetch;
      window.fetch = (url, ...args) => {
        if (String(url).startsWith("https://api.github.com"))
          throw Error("Unexpected network request");
        return f(url, ...args);
      };
    });
    await click("sync");
    await p.fill("#token", "github_pat_test");
    await p.click("#syncNow");
    await p.waitForSelector("#progress:has-text('Another tab')");
    await other.close();
    await p.reload();
    await click("settings");
    await p.click("dialog [data-id=library]");
    await p.setInputFiles("#restore", {
      name: "backup.json",
      mimeType: "application/json",
      buffer: fs.readFileSync(backupPath),
    });
    await p.waitForSelector("dialog", { state: "hidden" }).catch(async (e) => {
      console.log(await p.innerText("dialog"));
      throw e;
    });
    await click("Stats");
    await click("History");
    assert.match(await p.innerText("main"), /Canada/);
    console.log(
      engine.name(),
      "protected samples, stale tab and full backup round trip passed",
    );
    // Restore a longer history generated with actual FSRS review records.
    // Card deletion retains reviews, so these events need no live cards.
    const template = contents.logs[0];
    contents.logs = Array.from({ length: 51 }, (_, i) => {
      const event = structuredClone(template);
      event.id = "event-" + i;
      event.front = "Review number " + i;
      event.before.cardId = event.after.cardId = event.revlog.cardId = "deleted-" + i;
      return event;
    });
    await click("settings");
    await p.click("dialog [data-id=library]");
    await p.setInputFiles("#restore", {
      name: "history.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(contents)),
    });
    await p.waitForSelector("dialog", { state: "hidden" });
    await click("Stats");
    await click("History");
    await p.setViewportSize({ width: 320, height: 680 });
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    assert.equal(await p.locator("main .row").count(), 50);
    await click("moreHistory");
    assert.equal(await p.locator("main .row").count(), 51);
    assert.match(await p.locator("main .row").last().innerText(), /Review number 0/);
    assert.equal(await p.locator("[data-action=moreHistory]").count(), 0);
    await click("Browse");
    const sample = {
      name: "pack.json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({
        format: "featherdeck-pack-1", decks: [{ id: "demo", name: "Demo", color: 1 }],
        notes: [["fd-" + "1".repeat(24), "demo", "Test import", "Example", "Basic", ""]],
      })),
    };
    await click("import");
    await p.setInputFiles("[name=file]", sample);
    await p.waitForSelector("dialog .sample");
    await submit();
    await p.waitForSelector("dialog", { state: "hidden" });
    await click("import");
    await p.setInputFiles("[name=file]", sample);
    await p.waitForSelector("dialog button:has-text('Nothing new')");
    await click("close");
    await click("Stats");
    assert.match(await p.innerText("main"), /51 reviews/);
    if (!process.argv[2]) {
      await click("Decks");
      await click("new");
      await fill("name", "Draft during upgrade");
      upgrade = true;
      await p.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
      await p.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting);
      await p.waitForTimeout(950);
      assert.equal(await p.inputValue("[name=name]"), "Draft during upgrade");
      await submit();
      await p.waitForSelector("dialog", { state: "hidden" });
      await Promise.all([p.waitForEvent("load"), click("Decks")]);
      await p.waitForSelector(".hero");
      assert.match(await p.innerText("main"), /Draft during upgrade/);
      assert.match(await p.innerText("main"), /Demo/);
      await click("Stats");
      assert.match(await p.innerText("main"), /51 reviews/);
      await click("settings");
      assert.match(await p.innerText(".app-version"), /Build \d+/);
      await context.setOffline(true);
      await p.click("#check-update");
      await p.getByText(/Offline. Reconnect to check/).waitFor();
      await context.setOffline(false);
      await p.click("#check-update");
      await p.getByText("No newer build found.").waitFor();
      upgrade = false;
      await p.click("#check-update");
      await p.getByText(/Update ready. Close Settings/).waitFor();
      await click("close");
      await Promise.all([p.waitForEvent("load"), click("Decks")]);
      await p.waitForSelector(".hero");
      assert.match(await p.innerText("main"), /Draft during upgrade/);
      console.log(engine.name(), "manual offline, current and waiting update checks passed");
      console.log(engine.name(), "pack deduplication, draft-protected automatic update and statistics passed");
    }
    assert.deepEqual(errors, []);
    console.log(engine.name(), "invalid backup, 320–430px layouts passed");
  } finally {
    await browser.close();
  }
}
(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  try {
    const url = process.argv[2] || "http://127.0.0.1:" + server.address().port + "/";
    if (process.env.SPEECH_ONLY) await require("./voices.cjs")(url);
    else if (process.env.DEVICES_ONLY) await require("./devices.cjs")(url);
    else for (const engine of [webkit, chromium]) await run(engine, url);
  } finally {
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
