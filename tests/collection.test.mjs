import test from "node:test";
import assert from "node:assert/strict";
import FSRS from "../docs/fsrs.js";
import { statistics } from "../docs/stats.js";
import { spoken, phrases, narrator, voices } from "../docs/speech.js";
import { deckGroups, deckLabel, unpack, additions, hydrate, compact } from "../docs/pack.js";
import { parseBackup, shared } from "../docs/library.js";
import { merge } from "../docs/merge.js";

const scheduler = await FSRS.DefaultScheduler({ enableFuzz: false });
const pack = {
  format: "featherdeck-pack-1",
  decks: [{ id: "intro", name: "Intro", color: 0 }],
  notes: [
    ["fd-" + "a".repeat(24), "intro", "Listen", "하늘: sky", "Basic", "하늘"],
    ["fd-" + "b".repeat(24), "intro", "{{c1::north::direction}} and {{c2::south}}", "Compass", "Cloze", ""],
  ],
};
const data = () => ({ version: 1, logs: [], ret: 90, remind: 7,
  newLimit: 20, limit: 200, ...unpack(pack, scheduler) });

test("pack imports are stable, additive and preserve edits and reviewed siblings", () => {
  const lib = data();
  assert.deepEqual(lib, data());
  assert.equal(lib.cards.length, 3);
  lib.cards[0].schedule.reps = 8;
  lib.cards[0].front = "edited";
  lib.cards.pop();
  assert.deepEqual(additions(lib, data()), { decks: [], cards: [] });
  assert.equal(lib.cards[0].schedule.reps, 8);
  assert.throws(() => unpack({ ...pack, notes: [...pack.notes, pack.notes[0]] }, scheduler));
  assert.throws(() => unpack({ ...pack, decks: [] }, scheduler));
});

test("the private index preserves ratings, deletions, custom cards and edits across devices", () => {
  const original = data(), local = data();
  local.cards[0].back = "edited";
  local.cards[1].schedule = scheduler.review({ card: local.cards[1].schedule, grade: 3, now: new Date() }).card;
  local.cards.pop();
  const schedule = scheduler.newCard({ now: new Date() });
  local.cards.push({ ...local.cards[0], id: schedule.cardId, schedule });
  const index = compact(local, ["ref"], original.cards);
  assert.equal(compact(original, ["ref"], original.cards).cards.length, 0);
  assert.equal(index.removed.length, 1);
  const copy = hydrate(index, original.cards);
  assert.deepEqual(shared(parseBackup(JSON.stringify(copy))), local);
  assert.deepEqual(merge(original, local, copy, scheduler), local);
  assert.throws(() => hydrate({ ...index, removed: ["missing"] }, original.cards));
});

test("spoken fronts hide only the active blank, backs give context, voices rotate by review", () => {
  const [word, first, second] = data().cards;
  assert.equal(spoken(word, false), "하늘");
  assert.equal(spoken(word, true), word.back);
  assert.equal(spoken(first, false), "direction and south");
  assert.ok(!spoken(second, false).includes("south"));
  assert.equal(spoken(second, true), "north and south\nCompass");
  const cast = new Set();
  for (let i = 0; i < voices.length; i++) {
    word.schedule.reps = i;
    cast.add(narrator(word));
  }
  assert.equal(cast.size, 6);
  assert.deepEqual(phrases("Good morning!\n안녕하세요.").map((x) => x.lang), ["en", "ko"]);
  assert.ok(phrases("long ".repeat(200)).every((x) => x.text.length <= 130));
});

test("statistics use local dates, review-only recall and independent deck filters", () => {
  const lib = data(), now = +new Date(2026, 2, 9, 12);
  function log(day, state, grade) {
    lib.logs.push({ time: +new Date(2026, 2, day, 10), grade,
      before: { cardId: lib.cards[0].id, state, reps: state ? 2 : 0 } });
  }
  log(7, 2, 1); log(8, 2, 3); log(9, 0, 1); log(9, 1, 2); log(10, 2, 3);
  Object.assign(lib.cards[1].schedule, { reps: 5, scheduledDays: 21, state: 2, dueAt: new Date(now - 1) });
  Object.assign(lib.cards[2].schedule, { reps: 2, state: 3, dueAt: new Date(2026, 2, 10, 0) });
  const stats = statistics(lib, "intro", 7, now);
  assert.deepEqual(stats.grades, [2, 1, 1, 0]);
  assert.deepEqual([stats.today, stats.newToday, stats.attempts, stats.recalled], [2, 1, 2, 1]);
  assert.deepEqual(stats.states, [1, 0, 1, 0, 1]);
  assert.equal(stats.streak, 3);
  assert.equal(stats.due, 1);
  assert.deepEqual(stats.week.map((d) => d.count), [1, 1, 0, 0, 0, 0, 0]);
  assert.deepEqual(stats.calendar.map((d) => d.count), [0, 0, 0, 0, 1, 1, 2]);
  assert.equal(statistics(lib, "other", 90, now).total, 0);
  assert.equal(statistics(data(), "", 30, now).streak, 0);
});

test("existing source packs form sections without changing the synced decks", () => {
  const decks = [
    { id: "korean-01", name: "Korean · Chapter 01" },
    { id: "security-1", name: "Security+ · 1.0 General Security Concepts" },
    { id: "personal", name: "My · Notes" },
    { id: "korean-02", name: "Korean · Chapter 02" },
    { id: "study", name: "Korean::Practice" },
    { id: "security-2", name: "My custom name" },
  ];
  const before = structuredClone(decks);
  const groups = deckGroups(decks);
  assert.deepEqual(groups.map(g => g.subject), ["Korean", "Security+", "", ""]);
  assert.deepEqual(groups[0].sections.map(s => s.label), ["Chapter 1", "Chapter 2", "Practice"]);
  assert.equal(groups[1].sections[0].deck, decks[1]);
  assert.equal(deckLabel(decks[1]), "Security+ › 1.0 General Security");
  assert.equal(deckLabel(decks[5]), decks[5].name);
  assert.deepEqual(decks, before);
});
