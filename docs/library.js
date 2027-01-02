// Note syntax is shared by editing, import, study and backup validation.
export function parts(text) {
  const match = /^c([1-9]\d{0,4})::(.+?)(?:::(.+))?$/s.exec(text);
  return match
    ? { n: +match[1], answer: match[2], hint: match[3] }
    : { n: 1, answer: text };
}
export function ordinals(c) {
  return [...new Set([...c.front.matchAll(cloze)].map((m) => parts(m[1]).n))];
}
export const cloze = /\{\{([^{}]+)\}\}/g;
export const validText = (c) =>
  c.front.trim() &&
  (c.kind === "Cloze"
    ? !!c.front.match(cloze)
    : c.kind === "Basic" && c.back.trim());
export const validImage = (s) =>
  s === "" ||
  /^data:image\/(png|jpeg|gif|webp);base64,[a-zA-Z0-9+/]+=*$/.test(s);

export function shared(d) {
  const { version, decks, cards, logs, ret, newLimit, limit, remind } = d;
  return { version, decks, cards, logs, ret, newLimit, limit, remind };
}

export function parseBackup(text) {
  try {
    return decode(text);
  } catch {
    throw Error("Invalid Featherdeck backup. Choose a complete Featherdeck JSON file.");
  }
}

function decode(text) {
  const obj = JSON.parse(text, (k, v) =>
    ["lastReviewAt", "dueAt", "reviewTime"].includes(k) && v !== null
      ? new Date(typeof v === "string" || typeof v === "number" ? v : NaN)
      : v,
  );
  const id = (s) => typeof s === "string" && /^[a-z0-9-]+$/i.test(s);
  const str = (s) => typeof s === "string";
  const range = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const schedule = (s) =>
    s &&
    id(s.cardId) &&
    Number.isFinite(+s.dueAt) &&
    s.dueAt instanceof Date &&
    (s.lastReviewAt === null ||
      (s.lastReviewAt instanceof Date && Number.isFinite(+s.lastReviewAt))) &&
    range(s.state, 0, 3) &&
    ["new", "learning", "review"].includes(s.scheduleStatus) &&
    ["reps", "lapses", "learningStep"].every((k) =>
      Number.isSafeInteger(s[k]) && s[k] >= 0,
    ) &&
    [
      "stability",
      "stabilityFast",
      "difficulty",
      "scheduledDays",
    ].every((k) => Number.isFinite(s[k]));
  const decks = new Set(obj.decks.map((d) => d.id));
  const groups = new Map();
  function validGroup(c) {
    if (c.group == null) return c.ordinal == null;
    if (!id(c.group) || c.kind !== "Cloze" || !ordinals(c).includes(c.ordinal))
      return false;
    // A sibling can be deleted independently, but one ordinal cannot occur twice.
    if (!groups.has(c.group)) groups.set(c.group, { first: c, seen: new Set() });
    const { first, seen } = groups.get(c.group);
    if (seen.has(c.ordinal)) return false;
    seen.add(c.ordinal);
    return ["deck", "front", "back", "image"].every((key) => c[key] === first[key]);
  }
  if (
    obj.version !== 1 ||
    !["cards", "decks", "logs"].every((k) => Array.isArray(obj[k])) ||
    !range(obj.ret, 70, 99) ||
    !range(obj.limit, 0, 99999) ||
    !range(obj.newLimit, 0, 99999) ||
    !range(obj.remind, 0, 365) ||
    !obj.decks.every((d) => id(d.id) && str(d.name) && range(d.color, 0, 3) &&
      (d.newLimit === undefined || range(d.newLimit, 0, 99999))) ||
    !["cards", "decks"].every(
      (k) => new Set(obj[k].map((o) => o.id)).size === obj[k].length,
    ) ||
    !obj.cards.every(
      (c) =>
        decks.has(c.deck) &&
        schedule(c.schedule) &&
        c.id === c.schedule.cardId &&
        str(c.image) &&
        validImage(c.image) &&
        (c.voice == null || (str(c.voice) && c.voice.length <= 200)) &&
        str(c.front) &&
        str(c.back) &&
        validText(c) &&
        validGroup(c),
    ) ||
    new Set(
      obj.logs.map(
        (l) => l.id || [l.before?.cardId, l.time, l.grade].join(":"),
      ),
    ).size !== obj.logs.length ||
    !obj.logs.every(
      (l) =>
        (!l.id || id(l.id)) &&
        l.before?.cardId === l.after?.cardId &&
        str(l.deck) &&
        (l.deckId === undefined || id(l.deckId)) &&
        str(l.front) &&
        Number.isFinite(l.time) && Number.isFinite(+new Date(l.time)) &&
        range(l.grade, 1, 4) &&
        schedule(l.before) &&
        schedule(l.after) &&
        l.revlog,
    )
  )
    throw Error("Invalid Featherdeck backup.");
  // Never inherit a sync point, revision or unrelated metadata from a file.
  return { ...shared(obj), dark: obj.dark === true };
}
