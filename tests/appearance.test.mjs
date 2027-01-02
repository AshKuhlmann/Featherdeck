import test from "node:test";
import assert from "node:assert/strict";
import { preferences, lookKey, modeKey, lighting } from "../docs/appearance.js";

test("first launch, legacy looks and explicitly selected looks are distinct", () => {
  const read = (legacy, look, mode) => preferences({
    getItem(key) {
      return { "featherdeck-appearance": legacy, [lookKey]: look, [modeKey]: mode }[key] ?? null;
    },
  });
  assert.deepEqual(read(), { look: "minimal", mode: "auto" });
  assert.equal(read("default").look, "minimal");
  assert.equal(read("minimal").look, "aqua");
  assert.equal(read("classic").look, "classic");
  assert.equal(read("minimal", "minimal").look, "minimal");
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
