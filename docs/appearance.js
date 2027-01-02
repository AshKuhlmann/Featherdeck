// This preference is per installation. The original "minimal" was the Aqua theme.
export const looks = {
  minimal: "Minimal", aqua: "Aqua", classic: "Classic", modern: "Modern", anki: "Anki",
};
export const modes = { auto: "Auto", light: "Light", dark: "Dark" };
export const lookKey = "featherdeck-look-v2";
export const modeKey = "featherdeck-mode";

export function preferences(storage) {
  const old = storage.getItem("featherdeck-appearance");
  const next = storage.getItem(lookKey);
  const mode = storage.getItem(modeKey);
  const migrated = old === "minimal" ? "aqua" : old === "classic" ? "classic" : "minimal";
  return {
    look: Object.hasOwn(looks, next) ? next : migrated,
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
