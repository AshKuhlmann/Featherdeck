// This preference is per installation. The original "minimal" was the Aqua theme.
export const looks = {
  minimal: "Minimal", aqua: "Aqua", classic: "Classic", modern: "Modern", anki: "Anki",
};
export const modes = { auto: "Auto", light: "Light", dark: "Dark" };
export const lookKey = "featherdeck-look-v2";
export const modeKey = "featherdeck-mode";

// Use stable browser hints rather than viewport size. An iPad requesting
// desktop pages can report Macintosh, while Windows laptops can have touch.
export function deviceProfile({ userAgent = "", platform = "", maxTouchPoints = 0, userAgentData }) {
  const mac = /Macintosh/i.test(userAgent) || /^Mac/i.test(platform);
  const ios = /iPhone|iPad|iPod/i.test(userAgent) || (mac && maxTouchPoints > 1);
  const mobile = ios || userAgentData?.mobile || userAgentData?.platform === "Android" ||
    /Android|Mobile|Tablet|Silk\/|Kindle/i.test(userAgent);
  return {
    look: mobile ? "classic" : "aqua",
    install: ios ? "ios" : mac ? "mac" : "other",
  };
}

// Device represents the local default, so never repeat it in the picker.
export function themeChoices(defaultLook) {
  return ["device", defaultLook === "classic" ? "aqua" : "classic", "minimal"];
}

export function preferences(storage) {
  const old = storage.getItem("featherdeck-appearance");
  const next = storage.getItem(lookKey);
  const mode = storage.getItem(modeKey);
  const migrated = old === "minimal" ? "aqua" : old === "classic" ? "classic" :
    old === "default" ? "minimal" : "device";
  return {
    look: next === "device" || Object.hasOwn(looks, next) ? next : migrated,
    mode: Object.hasOwn(modes, mode) ? mode : "auto",
  };
}

// Use local calendar time so DST changes don't shift the next switch.
export function lighting(mode, now = new Date()) {
  if (mode !== "auto") return { dark: mode === "dark", next: null };
  const hour = now.getHours();
  const next = new Date(now);
  next.setHours(hour < 7 ? 7 : hour < 19 ? 19 : 31, 0, 0, 0);
  return { dark: hour < 7 || hour >= 19, next: +next };
}
