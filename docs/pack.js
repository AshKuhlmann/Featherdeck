import { ordinals, validText } from "./library.js";

// The same note must expand to the same identities and initial due dates on
// every device, independent of clock, timezone and installation order.
export function unpack(pack, scheduler) {
  const validId = (s) => typeof s === "string" && /^[a-z0-9-]+$/i.test(s);
  const invalid = () => { throw Error("Invalid Featherdeck deck pack."); };
  if (pack?.format !== "featherdeck-pack-1" || !Array.isArray(pack.decks) ||
      !Array.isArray(pack.notes) || !pack.notes.length) invalid();
  const decks = new Map(), cards = [], seen = new Set();
  for (const d of pack.decks) {
    if (!validId(d.id) || decks.has(d.id) || typeof d.name !== "string" ||
        !d.name.trim() || ![0, 1, 2, 3].includes(d.color)) invalid();
    decks.set(d.id, { id: d.id, name: d.name, color: d.color });
  }
  const empty = scheduler.newCard({ now: new Date("2000-01-01T00:00:00Z") });
  for (const row of pack.notes) {
    if (!Array.isArray(row) || row.length !== 6 ||
        row.some((field) => typeof field !== "string")) invalid();
    const [key, deck, front, back, kind, voice] = row;
    if (!/^fd-[a-f0-9]{24}$/.test(key) || seen.has(key) ||
        !decks.has(deck) || !validText({ front, back, kind }) ||
        (voice && (kind !== "Basic" || voice.length > 200))) invalid();
    seen.add(key);
    for (const ordinal of kind === "Basic" ? [0] : ordinals({ front })) {
      const id = ordinal ? key + "-" + ordinal : key;
      cards.push({
        id, deck, front, back, kind, image: "",
        ...(voice ? { voice } : {}),
        ...(ordinal ? { group: key, ordinal } : {}),
        schedule: { ...empty, cardId: id },
      });
    }
  }
  return { decks: [...decks.values()], cards };
}

// Preserve edited, moved and reviewed cards. Never splice a new sibling into
// an already edited cloze group.
export function additions(data, pack) {
  const present = new Set(data.cards.flatMap((c) => [c.id, c.group]));
  const cards = pack.cards.filter((c) =>
    !present.has(c.id) && !(c.group && present.has(c.group)));
  const needed = new Set(cards.map((c) => c.deck));
  for (const d of data.decks) needed.delete(d.id);
  return { decks: pack.decks.filter((d) => needed.has(d.id)), cards };
}

// Version 2 is a transport format only. Each referenced pack is immutable.
// Backups and the local database remain complete, independent v1 libraries.
export function hydrate(index, originals) {
  const { packs, removed, ...library } = index;
  const changes = new Map(index.cards.map((card) => [card.id, card]));
  const deleted = new Set(removed);
  if (!Array.isArray(removed) || changes.size !== index.cards.length ||
      deleted.size !== removed.length) throw Error("Invalid library index.");
  const cards = [];
  for (const card of originals) {
    if (deleted.delete(card.id)) {
      if (changes.has(card.id)) throw Error("Conflicting library index.");
      continue;
    }
    cards.push(changes.get(card.id) || card);
    changes.delete(card.id);
  }
  if (deleted.size) throw Error("Missing source pack.");
  return { ...library, version: 1, cards: cards.concat([...changes.values()]) };
}

export function compact(library, packs, originals) {
  const remaining = new Map(originals.map((c) => [c.id, c]));
  const cards = library.cards.filter((c) => {
    const prior = remaining.get(c.id);
    remaining.delete(c.id);
    return !prior || c.schedule.reps || JSON.stringify(c) !== JSON.stringify(prior);
  });
  return { ...library, version: 2, packs, removed: [...remaining.keys()], cards };
}

// Derive subjects without changing IDs or names in packs, backups and sync.
// A renamed deck can opt out or use Subject::Section.
export function deckPath({ id, name }) {
  const custom = name.match(/^(.+?)::(.+)$/);
  if (custom && custom[1].trim() && custom[2].trim())
    return [custom[1].trim(), custom[2].trim()];
  if (/^korean-\d+(-\d+)?$/.test(id) && /^Korean · Chapter \d/.test(name))
    return ["Korean", name.slice("Korean · ".length).replace(/^Chapter 0+(?=\d)/, "Chapter ")];
  if (/^security-\d+$/.test(id) && /^Security\+ · \d/.test(name))
    return ["Security+", name.slice("Security+ · ".length)
      .replace(/^1\.0 General Security Concepts$/, "1.0 General Security")];
  return ["", name];
}

export function deckLabel(deck) {
  return deckPath(deck).filter(Boolean).join(" › ");
}

export function deckGroups(decks) {
  const groups = [], bySubject = new Map();
  for (const deck of decks) {
    const [subject, label] = deckPath(deck);
    let group = bySubject.get(subject);
    if (!group) {
      group = { subject, sections: [] };
      groups.push(group);
      if (subject) bySubject.set(subject, group);
    }
    group.sections.push({ deck, label });
  }
  return groups;
}
