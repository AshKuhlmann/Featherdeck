// Integration check with real model weights. Only the built-in demo is spoken.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");

module.exports = async function speech(url) {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      const context = await browser.newContext();
      const p = await context.newPage();
      p.on("console", msg => {
        if (msg.type() === "error") console.log("Voice diagnostic", msg.text().slice(0, 220));
      });
      p.on("pageerror", err => console.log("Page diagnostic", err.stack?.slice(0, 480)));
      p.on("worker", w => w.on("close", () => console.log("Worker released")));
      p.setDefaultTimeout(15000);
      await p.goto(url);
      const click = (name) => p.locator("[data-action=" + name + "]").first().click();
      await click("settings");
      await p.click("dialog [data-id=voices]");
      await p.exposeFunction("logVoice", (s) => console.log(engine.name(), s));
      await p.evaluate(() => {
        const status = document.querySelector("#voiceInfo");
        new MutationObserver(() => window.logVoice(status.textContent))
          .observe(status, { childList: true, subtree: true });
      });
      await click("installVoice");
      await Promise.race([
        p.waitForFunction(() => /ready offline|retry|unavailable|Tap play/.test(
          document.querySelector("#voiceInfo").textContent), null, { timeout: 120000 }),
        p.waitForEvent("pageerror", {timeout: 125000}).then((e) => { throw e; }),
      ]);
      assert.match(await p.innerText("#voiceInfo"), /ready offline/);
      await click("close");
      await p.reload();
      await click("study");
      // Reject external downloads during the second, cold start.
      await context.route("https://**", route => route.abort());
      await click("readFront");
      await p.waitForFunction(() => /Playing|unavailable/.test(document.querySelector("#speech").textContent),
        null, { timeout: 60000 });
      const first = await p.innerText("#speech");
      assert.match(first, /Playing/);
      await click("show");
      await click("readBack");
      await p.waitForFunction(() => document.querySelector("#speech").textContent.includes("Playing"));
      await click("voiceNext");
      await p.waitForFunction((prior) => {
        const text = document.querySelector("#speech").textContent;
        return text.includes("Playing") && text !== prior;
      }, first);
      await click("voiceStop");
      console.log(engine.name(), "real speech, offline restart, both faces and voice change passed");
    } finally { await browser.close(); }
  }
};
