import test from "node:test";
import assert from "node:assert/strict";
import { deviceProfile, themeChoices, preferences, lookKey, modeKey, lighting } from "../docs/appearance.js";

test("first launch, legacy looks and explicitly selected looks are distinct", () => {
  const read = (legacy, look, mode) => preferences({
    getItem(key) {
      return { "featherdeck-appearance": legacy, [lookKey]: look, [modeKey]: mode }[key] ?? null;
    },
  });
  assert.deepEqual(read(), { look: "device", mode: "auto" });
  assert.equal(read("default").look, "minimal");
  assert.equal(read("minimal").look, "aqua");
  assert.equal(read("classic").look, "classic");
  assert.equal(read("minimal", "minimal").look, "minimal");
  assert.deepEqual(read("classic", "device", "dark"), { look: "device", mode: "dark" });
  assert.deepEqual(read(null, "modern", "dark"), { look: "modern", mode: "dark" });
  assert.deepEqual(read(null, "__proto__", "other"), read());
});

test("automatic lighting changes at 07:00 and 19:00 local time across DST and year boundaries", () => {
  for (const [m, d] of [[2, 7], [9, 31], [11, 31]]) {
    const at = (h) => new Date(2026, m, d, h);
    for (const [hour, dark, next] of [[6, true, 7], [7, false, 19], [18, false, 19], [19, true, 31], [23, true, 31]])
      assert.deepEqual(lighting("auto", at(hour)), { dark, next: +at(next) });
    assert.deepEqual(lighting("light", at(23)), { dark: false, next: null });
    assert.deepEqual(lighting("dark", at(12)), { dark: true, next: null });
  }
});

test("Mac, desktop-mode iPad and iPhone share detection with the installation guide", () => {
  const mac = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)", platform: "MacIntel" };
  assert.deepEqual(deviceProfile(mac), { look: "aqua", install: "mac" });
  for (const nav of [
    { ...mac, maxTouchPoints: 5 },
    { platform: "MacIntel", maxTouchPoints: 2 },
    { userAgent: "Mozilla/5.0 (iPad; CPU OS 17) Safari" },
    { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17) Mobile" },
  ]) assert.deepEqual(deviceProfile(nav), { look: "classic", install: "ios" });
});

test("mobile hints select Classic while touchscreen PCs and unknown browsers get Aqua", () => {
  for (const nav of [
    { userAgent: "Mozilla/5.0 (Linux; Android 13) Chrome" },
    { userAgent: "Tablet" },
    { userAgentData: { mobile: true } },
    { userAgentData: { platform: "Android", mobile: false } },
  ]) assert.deepEqual(deviceProfile(nav), { look: "classic", install: "other" });
  for (const nav of [
    { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", maxTouchPoints: 10 },
    { userAgent: "Mozilla/5.0 (X11; Linux x86_64)" }, {},
  ]) assert.deepEqual(deviceProfile(nav), { look: "aqua", install: "other" });
});

test("the three theme choices always have different visual results", () => {
  for (const [local, other] of [["classic", "aqua"], ["aqua", "classic"]]) {
    const keys = themeChoices(local);
    assert.deepEqual(keys, ["device", other, "minimal"]);
    assert.equal(new Set(keys.map(k => k === "device" ? local : k)).size, 3);
  }
});
