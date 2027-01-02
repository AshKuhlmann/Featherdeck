// Run against the same local origin as the upgrade suite. Each device gets
// its own storage. Resizing must keep the same page, review and editor alive.
const assert = require("node:assert/strict");
const { chromium, webkit, firefox, devices } = require("playwright");

async function checkSize(page, label) {
  const layout = await page.evaluate(() => {
    const modal = document.querySelector("dialog[open]");
    const root = modal || document.documentElement;
    const rect = modal?.getBoundingClientRect();
    const badTargets = [...root.querySelectorAll("button")].filter((button) => {
      if (!button.getClientRects().length) return false;
      const { width, height } = button.getBoundingClientRect();
      return width < 43.9 || height < 43.9;
    });
    return {
      overflow: root.scrollWidth > root.clientWidth + 1,
      outside: !!rect && (rect.top < -1 || rect.bottom > innerHeight + 1),
      undersized: badTargets.map((b) => b.dataset.action || b.textContent),
    };
  });
  assert.deepEqual(layout, { overflow: false, outside: false, undersized: [] },
    label + " " + JSON.stringify(layout));
}

async function appearance(page, device, touchMode) {
  const hit = async (selector) => {
    const target = page.locator(selector).first();
    if (touchMode) await target.tap();
    else await target.click();
  };
  const root = page.locator("html");
  await hit("footer [data-action=guide]");
  await checkSize(page, device + " guide");
  assert.doesNotMatch(await page.innerText("dialog"), /Preview/);
  await hit("[data-action=close]");
  await hit("[data-action=studyDeck]");
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.doesNotMatch(await page.innerText(".study"), /Ottawa/);
  await hit("[data-action=show]");
  assert.match(await page.innerText(".study"), /Ottawa/);
  await hit("header [data-action=Decks]");
  await hit("nav [data-action=Stats]");
  assert.match(await page.innerText("main"), /0 reviews in 30 days/);
  await hit("header [data-action=Decks]");
  console.log(device, "direct study without a rating passed");
  const automatic = touchMode ? "classic" : "aqua";
  assert.equal(await root.getAttribute("data-look"), automatic);
  const shot = async (name) => {
    if (process.env.SHOTS && device.startsWith("webkit"))
      await page.screenshot({ path: process.env.SHOTS + "/" + device + "-" + name + ".png", scale: "css" });
  };
  const pref = (id) => hit(`dialog [data-action=preference][data-id="${id}"]`);
  const checkMenu = async () => {
    await checkSize(page, device + " compact settings");
    const menu = page.locator("dialog");
    assert.equal(await menu.locator(".pref-row").count(), 6);
    assert.ok(await menu.evaluate(d => d.scrollHeight <= d.clientHeight + 1), device + " settings scroll");
  };
  const mode = async (value) => {
    await hit("[data-action=settings]");
    await pref("appearance");
    await hit(`.modes label:has([value="${value}"])`);
    assert.ok(await page.locator(`[name=mode][value="${value}"]`).isChecked());
    if (value === "dark") await shot((await root.getAttribute("data-look")) + "-appearance-dark");
    await hit("[data-action=close]");
  };
  await hit("[data-action=settings]");
  await checkMenu();
  await pref("appearance");
  assert.ok(await page.locator('[name=look][value=device]').isChecked());
  assert.equal((await page.innerText(".device-note strong")).toLowerCase(), automatic);
  const expected = ["device", touchMode ? "aqua" : "classic", "minimal"];
  const choices = () => page.locator(".looks input").evaluateAll(inputs => inputs.map(i => i.value));
  assert.deepEqual(await choices(), expected);
  assert.equal(await page.locator(".looks img").first().getAttribute("src"), "icon-" + automatic + ".png");
  await shot("device-appearance");
  assert.ok(await page.locator('[name=mode][value=auto]').isChecked());
  await hit('.modes label:has([value="light"])');
  await hit("[data-action=close]");
  for (const look of ["aqua", "classic", "modern", "anki", "minimal"]) {
    const legacy = look === "modern" || look === "anki";
    if (legacy) {
      // Existing installations may still use themes absent from the new picker.
      await page.evaluate(key => localStorage.setItem("featherdeck-look-v2", key), look);
      await page.reload();
      await page.locator(".hero").waitFor();
    }
    await hit("[data-action=settings]");
    await pref("appearance");
    assert.deepEqual(await choices(), expected);
    if (legacy) {
      assert.ok(await page.locator(".legacy-note").isVisible());
      assert.equal(await page.locator(".looks :checked").count(), 0);
    } else {
      const key = look === automatic ? "device" : look;
      await hit(`.look-choice:has([value="${key}"])`);
      assert.ok(await page.locator(`[name=look][value="${key}"]`).isChecked());
      assert.equal(await page.locator(".legacy-note").count(), 0);
      const selected = page.locator(".appearance .modes label:has(:checked)");
      assert.match(await selected.evaluate(el => getComputedStyle(el).backgroundImage), /linear-gradient/);
    }
    if (look === "classic") {
      assert.equal(await page.innerText("dialog [data-action=settings]"), "Back");
      assert.equal(await page.innerText("dialog [data-action=close]"), "Done");
    } else assert.equal(await page.locator("dialog .between button svg").count(), 2);
    assert.equal(await root.getAttribute("data-look"), look);
    await checkSize(page, device + " " + look + " settings");
    await shot(look + "-appearance");
    await hit("dialog [data-action=settings]");
    await checkMenu();
    await shot(look + "-settings");
    await pref("offline");
    await checkSize(page, device + " " + look + " offline guide");
    assert.match(await page.innerText("#offline-status h3"), /Ready offline/);
    assert.equal(await page.locator(".install-steps li").count(), 3);
    await shot(look + "-offline");
    if (look === "aqua") {
      for (const [value, text] of [["ios", /Open as Web App/], ["mac", /Add to Dock/], ["other", /bookmark/]]) {
        await hit(`.install-options label:has([value="${value}"])`);
        assert.match(await page.innerText(".install-steps"), text);
        await checkSize(page, device + " install " + value);
      }
    }
    await hit("dialog [data-action=settings]");
    await pref("library");
    await checkSize(page, device + " " + look + " library");
    const cleanup = page.locator("[data-action=examples]");
    await cleanup.waitFor();
    assert.ok(await cleanup.evaluate(b => {
      const s = getComputedStyle(b);
      return s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.backgroundColor !== s.color && +s.opacity === 1;
    }));
    await shot(look + "-library");
    await hit("[data-action=close]");
    await page.reload();
    await page.locator(".hero").waitFor();
    assert.equal(await root.getAttribute("data-look"), look);
    await checkSize(page, device + " " + look);
    const image = "icon-" + look + ".png";
    for (const rel of ["icon", "apple-touch-icon"])
      assert.equal(await page.locator(`link[rel="${rel}"]`).getAttribute("href"), image);
    const logo = page.locator("header .theme-icon");
    assert.equal(await logo.getAttribute("src"), image);
    await logo.evaluate(img => img.decode());
    if (look === "aqua") {
      const chrome = await page.evaluate(() => ({
        hero: getComputedStyle(document.querySelector(".hero")).backgroundImage,
        bar: getComputedStyle(document.querySelector("header")).backgroundImage,
        tab: getComputedStyle(document.querySelector(".tile"), "::before").content,
        tint: document.querySelector('meta[name="theme-color"]').content,
      }));
      assert.match(chrome.hero, /aqua\.svg/);
      assert.doesNotMatch(chrome.hero, /hills/);
      assert.match(chrome.bar, /linear-gradient/);
      assert.notEqual(chrome.tab, "none");
      assert.equal(chrome.tint, "#dedfe2");
      await page.evaluate(async () => {
        const art = new Image();
        art.src = "./aqua.svg";
        await art.decode();
      });
    }
    if (look === "classic") {
      const notebook = await page.evaluate(async () => {
        for (const file of ["grain.svg", "pen.svg"]) {
          const image = new Image();
          image.src = file;
          await image.decode();
        }
        return {
          pen: getComputedStyle(document.querySelector(".hero"), "::after").backgroundImage,
          toolbar: getComputedStyle(document.querySelector("header")).backgroundImage,
          offset: Math.abs(document.querySelector(".brand").getBoundingClientRect().top -
            document.querySelector("header > .flex").getBoundingClientRect().top),
        };
      });
      assert.match(notebook.pen, /pen\.svg/);
      assert.match(notebook.toolbar, /grain\.svg/);
      assert.ok(notebook.offset < 6, device + " wrapped toolbar");
    }
    await page.locator("html:not(.dark)").waitFor();
    await shot(look);
    if (look === "anki") {
      assert.equal(await page.locator(".deck-list tbody tr").count(), 3);
      assert.deepEqual(await page.locator(".deck-list tbody tr").first().locator("td").allTextContents(), ["5","0","0",""]);
    }
    await hit("[data-deck] [data-action=options]");
    await checkSize(page, device + " " + look + " options");
    assert.doesNotMatch(await page.innerText("dialog"), /Preview|Add card|Browse/);
    assert.deepEqual(await page.locator(".deck-summary strong").allTextContents(), ["5", "0", "0"]);
    await shot(look + "-deck-options");
    await hit("[data-action=close]");
    await hit(look === "anki" ? ".deck-list tbody td" : "[data-deck] .count");
    assert.match(await page.innerText(".study"), /Canada/);
    await hit("header [data-action=Browse]");
    await checkSize(page, device + " " + look + " browse");
    const importHeight = await page.locator("#filter + button").evaluate(el => el.offsetHeight);
    assert.ok(importHeight <= 48, device + " " + look + " import label wrapped");
    await shot(look + "-browse");
    await hit("nav [data-action=Stats]");
    await page.selectOption("#period", "90");
    assert.equal(await page.locator(".heat li").count(), 90);
    await page.selectOption("#scope", { index: 1 });
    assert.equal(await page.locator(".forecast progress").count(), 7);
    await checkSize(page, device + " " + look + " statistics");
    await shot(look + "-stats");
    await hit("[data-action=History]");
    await checkSize(page, device + " " + look + " history");
    await hit("header [data-action=Decks]");
    await mode("dark");
    await page.locator("html.dark").waitFor();
    assert.equal(await root.getAttribute("data-look"), look);
    await shot(look + "-dark");
    await hit("header [data-action=settings]");
    await pref("library");
    await checkSize(page, device + " " + look + " dark library");
    await shot(look + "-library-dark");
    await hit("[data-action=close]");
    await hit(".hero [data-action=study]");
    await hit("[data-action=show]");
    await checkSize(page, device + " " + look + " dark ratings");
    if (look === "aqua") {
      assert.equal(await page.locator(".study").evaluate((el) =>
        getComputedStyle(el).backgroundImage), "none");
      assert.equal(await page.locator('meta[name="theme-color"]').getAttribute("content"), "#353c48");
    }
    await shot(look + "-review");
    await hit("[data-action=Decks]");
    await mode("light");
    await page.locator("html:not(.dark)").waitFor();
  }
  await hit("[data-action=settings]");
  await pref("appearance");
  await hit('.look-choice:has([value=device])');
  await hit("[data-action=close]");
  await page.reload();
  await page.locator(".hero").waitFor();
  assert.equal(await root.getAttribute("data-look"), automatic);
  assert.equal(await page.locator("header .theme-icon").getAttribute("src"), "icon-" + automatic + ".png");
  assert.deepEqual(await page.evaluate(() => [
    localStorage.getItem("featherdeck-look-v2"), localStorage.getItem("featherdeck-mode"),
  ]), ["device", "light"]);
  console.log(device, "device theme, manual override, persistence and dark study passed");
}

async function touch(browser, url, name, profile, width, height) {
  const context = await browser.newContext({
    ...devices[profile], viewport: { width, height }, hasTouch: true, isMobile: true,
  });
  try {
    const p = await context.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(12000);
    const button = (action) => p.locator('[data-action="' + action + '"]:visible').first();
    const tap = (action) => button(action).tap();
    const resize = async (w, h) => {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForFunction((w) => Math.abs(innerWidth - w) <= 1, w);
      await p.evaluate(() => new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    };
    await p.goto(url);
    await p.locator("body > footer").filter({ hasText: "Ready offline" }).waitFor();
    await checkSize(p, name + " home");
    assert.equal(await p.getAttribute("html", "data-look"), "classic");
    if (name === "iPhone") {
      await resize(320, 660);
      await appearance(p, browser.browserType().name() + "-phone", true);
      await resize(width, height);
    } else if (name === "iPad mini") {
      await appearance(p, browser.browserType().name() + "-mini", true);
    }
    if (name === "iPad") {
      // Exercise a full-size portrait tablet as well as the mini and split view.
      await resize(1065, 1536);
      await tap("settings");
      await p.tap("dialog [data-id=appearance]");
      assert.ok(await p.locator('[name=look][value=device]').isChecked());
      assert.equal(await p.locator(".looks label").count(), 3);
      await p.tap('.modes label:has([value="light"])');
      await p.tap("dialog [data-action=settings]");
      await checkSize(p, "iPad Classic settings");
      const menuHeight = await p.locator("dialog").evaluate(d => d.scrollHeight);
      assert.ok(menuHeight < 600, "tablet settings too tall: " + menuHeight);
      if (process.env.SHOTS && browser.browserType().name() === "webkit")
        await p.screenshot({ path: process.env.SHOTS + "/webkit-ipad-classic-settings.png", scale: "css" });
      await p.tap("dialog [data-id=library]");
      await checkSize(p, "iPad Classic library");
      await tap("close");
      await resize(width, height);
    }
    await tap("study");
    await button("show").waitFor();
    const question = await p.innerText(".study .text");
    await resize(height, width);
    assert.equal(await p.getAttribute("html", "data-look"), "classic");
    assert.equal(await p.innerText(".study .text"), question);
    await tap("show");
    await p.locator(".ratings button").last().waitFor();
    assert.equal(await p.locator(".ratings button").count(), 4);
    await checkSize(p, name + " landscape answer");
    await resize(width, height);
    assert.match(await p.innerText(".study"), /Ottawa/);
    await checkSize(p, name + " portrait answer");
    await p.locator(".ratings button").nth(2).tap();
    await tap("undo");
    // Show answer is already visible on the next question during the write.
    await button("undo").waitFor({ state: "hidden" });
    await button("show").waitFor();
    assert.equal(await p.innerText(".study .text"), question);
    await tap("Browse");
    await tap("add");
    const front = p.locator("[name=front]");
    await front.fill("A draft through rotation");
    await resize(height, width);
    await checkSize(p, name + " landscape editor");
    await resize(320, 560);
    await checkSize(p, name + " narrow editor");
    assert.equal(await front.inputValue(), "A draft through rotation");
    await p.fill("[name=back]", "Saved from the touch editor");
    await p.locator("dialog form button.primary").tap();
    await p.locator("dialog").waitFor({ state: "hidden" });
    await checkSize(p, name + " narrow browse");
    await p.reload();
    await tap("Browse");
    await p.fill("#search", "through rotation");
    await p.getByText("A draft through rotation", { exact: false }).first().waitFor();
    await tap("settings");
    await checkSize(p, name + " narrow settings");
    await resize(660, 320);
    await checkSize(p, name + " landscape settings");
    if (process.env.SHOTS && browser.browserType().name() === "webkit")
      await p.screenshot({ path: process.env.SHOTS + "/webkit-" + name.replace(" ", "") + "-landscape.png", scale: "css" });
    assert.ok(await p.locator("dialog").evaluate(d => d.scrollHeight <= d.clientHeight + 1));
    await tap("close");
    await resize(width, height);
    await tap("Stats");
    await tap("History");
    await checkSize(p, name + " history");
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), name, "rotation, touch, undo and persistence passed");
  } finally {
    await context.close();
  }
}

async function desktop(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(12000);
  try {
    await page.goto(url + "#start");
    await page.locator("dialog[open] .guide").waitFor();
    await page.locator("dialog [data-action=sync]").click();
    assert.match(await page.locator("dialog a").getAttribute("href"), /contents=write/);
    await page.locator("dialog [data-action=close]").click();
    await page.locator(".hero [data-action=study]").waitFor();
    await checkSize(page, "desktop");
    await page.setViewportSize({ width: 375, height: 700 });
    assert.equal(await page.getAttribute("html", "data-look"), "aqua");
    await page.setViewportSize({ width: 1366, height: 900 });
    await appearance(page, browser.browserType().name() + "-desktop", false);
    await page.locator(".hero [data-action=study]").click();
    await page.keyboard.press("Space");
    await page.locator(".ratings").waitFor();
    await page.keyboard.press("3");
    await page.locator("[data-action=undo]").waitFor();
    await page.keyboard.press("z");
    await page.locator("[data-action=undo]").waitFor({ state: "hidden" });
    assert.match(await page.innerText(".study"), /Canada/);
    await page.keyboard.press("b");
    await page.fill("#search", "Canada");
    assert.equal(await page.locator("#results .row").count(), 1);
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), "desktop keyboard passed");

    // An old Minimal profile must reopen as Aqua. Simulate a device waking
    // in the evening with an editor open, then verify a fixed override.
    await page.evaluate(() => {
      localStorage.setItem("featherdeck-appearance", "minimal");
      localStorage.removeItem("featherdeck-look-v2");
      localStorage.removeItem("featherdeck-mode");
    });
    const daytime = await page.evaluate(() => new Date().setHours(12, 0, 0, 0));
    await page.clock.setFixedTime(new Date(daytime));
    await page.reload();
    await page.locator('html[data-look=aqua]:not(.dark) .hero').waitFor();
    await page.locator("main [data-action=add]").first().click();
    await page.fill("[name=front]", "A draft at dusk");
    const wake = async (hour) => {
      await page.clock.setFixedTime(new Date(daytime + (hour - 12) * 3600000));
      await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    };
    await wake(20);
    await page.locator("html.dark").waitFor();
    assert.equal(await page.inputValue("[name=front]"), "A draft at dusk");
    await page.click("[data-action=close]");
    await page.click("header [data-action=settings]");
    await page.click('dialog [data-id=appearance]');
    await page.click('.modes label:has([value=dark])');
    await wake(12);
    assert.ok(await page.locator("html.dark").count());
    await page.click('.modes label:has([value=auto])');
    await page.locator("html:not(.dark)").waitFor();
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), "Aqua migration, day/night draft and override passed");
  } finally {
    await page.close();
  }
}

async function sections(browser, url) {
  const p = await browser.newPage({ viewport: { width: 960, height: 930 } });
  p.setDefaultTimeout(9000);
  const shot = async name => {
    if (process.env.SHOTS && browser.browserType() === webkit)
      await p.screenshot({ path: process.env.SHOTS + "/groups-" + name + ".png", fullPage: true });
  };
  try {
    await p.goto(url);
    await p.click("header [data-action=Browse]");
    await p.click("main [data-action=import]");
    const decks = [
      { id: "security-1", name: "Security+ · 1.0 General Security Concepts", color: 0 },
      { id: "korean-01", name: "Korean · Chapter 01", color: 1 },
    ];
    const notes = decks.map((d, i) => ["fd-" + String(i + 1).repeat(24), d.id,
      "Question " + i, "Answer " + i, "Basic", ""]);
    await p.setInputFiles("[name=file]", {
      name: "lessons.json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ format: "featherdeck-pack-1", decks, notes })),
    });
    await p.waitForSelector("dialog .sample");
    await p.click("form .primary");
    await p.waitForSelector("dialog", { state: "hidden" });
    await p.click("header [data-action=Decks]");
    p.on("dialog", d => d.accept());
    await p.click("header [data-action=settings]");
    await p.click("dialog [data-id=library]");
    await p.click("[data-action=examples]");
    await p.waitForSelector("dialog", { state: "hidden" });
    for (const look of ["classic", "anki", "aqua", "modern", "minimal"]) {
      await p.evaluate(look => {
        localStorage.setItem("featherdeck-look-v2", look);
        localStorage.setItem("featherdeck-mode", "light");
      }, look);
      await p.reload();
      const korean = p.locator('.subject[data-id=Korean]');
      const chapter = p.locator('.section-row [data-id=korean-01].open');
      await korean.waitFor();
      assert.equal(await p.locator(".subject").count(), 2);
      assert.equal(await chapter.innerText(), "Chapter 1");
      assert.equal(await p.locator(".section-row [data-id=security-1].open").innerText(), "1.0 General Security");
      await p.setViewportSize({ width: 960, height: 930 });
      const bottom = await p.locator("body > footer").evaluate(el => innerHeight - el.getBoundingClientRect().bottom);
      assert.ok(bottom >= 0 && bottom <= 30, look + " footer gap " + bottom);
      if (look === "classic") {
        await p.hover(".brand");
        await p.mouse.down();
        assert.ok(await p.locator(".brand").evaluate(el => {
          const s = getComputedStyle(el);
          return s.backgroundImage === "none" && s.boxShadow === "none" && el.scrollWidth <= el.clientWidth + 1;
        }));
        await shot("pressed");
        await p.mouse.up();
      }
      await shot(look);
      if (look === "classic") {
        await p.click("[data-action=options][data-id=korean-01]");
        await p.click("dialog [data-action=rename]");
        assert.equal(await p.inputValue("[name=name]"), "Korean::Chapter 1");
        await p.click("dialog [data-action=close]");
        await p.click("[data-action=new]");
        await p.fill("[name=name]", "Korean::Chapter 1");
        await p.click("form .primary");
        await p.waitForSelector("#formError:has-text('unique')");
        await p.click("dialog [data-action=close]");
      }
      await p.setViewportSize({ width: 320, height: 600 });
      await checkSize(p, "grouped " + look);
      await shot(look + "-phone");
      await korean.click();
      assert.equal(await korean.getAttribute("aria-expanded"), "false");
      assert.ok(await chapter.isHidden());
      assert.ok(await p.locator(".section-row [data-id=security-1].open").isVisible());
      await korean.click();
      await chapter.click({ button: "right" });
      assert.equal(await p.innerText("dialog h2"), "Korean › Chapter 1");
      await checkSize(p, look + " chapter options");
      if (look === "classic") {
        const saveLimit = async value => {
          await p.fill("[name=deckLimit]", value);
          await p.click("dialog form .primary");
          await p.locator("dialog").waitFor({ state: "hidden" });
        };
        await saveLimit("0");
        await p.reload();
        await chapter.click();
        assert.match(await p.innerText("output"), /Daily limit/);
        assert.equal(await p.locator(".study").count(), 0);
        await p.click("[data-action=options][data-id=korean-01]");
        assert.equal(await p.inputValue("[name=deckLimit]"), "0");
        await saveLimit("");
      } else await p.click("dialog [data-action=close]");
      await chapter.click();
      assert.equal(await p.locator("dialog[open]").count(), 0);
      assert.match(await p.innerText(".study"), /Question 1/);
      await p.click("header [data-action=Decks]");
    }
    console.log(browser.browserType().name(), "source sections, brand press and status placement passed");
  } finally {
    await p.close();
  }
}

module.exports = async function checkDevices(url) {
  for (const engine of [webkit, chromium, firefox]) {
    const browser = await engine.launch();
    try {
      await sections(browser, url);
      await desktop(browser, url);
      if (engine === firefox) continue;
      await touch(browser, url, "iPhone", "iPhone 13", 390, 844);
      await touch(browser, url, "iPad mini", "iPad Mini", 744, 1133);
      await touch(browser, url, "iPad", "iPad Pro 11", 834, 1194);
    } finally {
      await browser.close();
    }
  }
};
