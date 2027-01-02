import test from "node:test";
import assert from "node:assert/strict";
import FSRS from "../docs/fsrs.js";
import { parseBackup, shared } from "../docs/library.js";
import { merge } from "../docs/merge.js";

const scheduler = await FSRS.DefaultScheduler({
  desiredRetention: 0.9, enableFuzz: false, allowModelOverride: false,
  learningSteps: ["1m", "10m"], relearningSteps: ["10m"],
});
const start = Date.UTC(2026, 4, 1);
function library() {
  const schedule = scheduler.newCard({ now: new Date(start) });
  return {
    version: 1, ret: 90, newLimit: 20, limit: 200, remind: 7,
    decks: [{ id: "a", name: "Geography", color: 0 }],
    cards: [{
      id: schedule.cardId, schedule, deck: "a", front: "Canada", back: "Ottawa",
      kind: "Basic", image: "",
    }],
    logs: [],
  };
}
function rate(data, grade, id, time) {
  const { schedule: before, front } = data.cards[0];
  const { card: after, revlog } = scheduler.review({ card: before, grade, now: new Date(time) });
  data.cards[0].schedule = after;
  data.logs.push({ id, grade, before, after, time, deck: "Geography", front, revlog });
  return data;
}
const restore = (obj) => parseBackup(JSON.stringify(obj));

test("backup round-trips real FSRS schedules and strips local sync metadata", () => {
  const obj = library();
  for (const grade of [1, 2, 3, 4, 1, 3]) {
    rate(obj, grade, "id-" + obj.logs.length, +obj.cards[0].schedule.dueAt);
    const restored = restore({ ...obj, dark: true, rev: 23, syncSha: "old", token: "ignored" });
    assert.deepEqual(restored, { ...obj, dark: true });
    assert.deepEqual(shared(restored), obj);
  }
  obj.cards = [];
  obj.decks = [];
  assert.equal(restore(obj).logs.length, 6);
});

test("backup rejects inconsistent IDs, invalid dates, images and schedules", () => {
  for (const change of [
    (d) => d.cards.push(d.cards[0]),
    (d) => d.decks.push(d.decks[0]),
    (d) => d.logs.push(d.logs[0]),
    (d) => d.cards[0].deck = "missing",
    (d) => d.cards[0].schedule.cardId = "wrong",
    (d) => d.cards[0].schedule.dueAt = false,
    (d) => d.cards[0].schedule.lastReviewAt = "bad",
    (d) => d.cards[0].schedule.reps = -1,
    (d) => d.cards[0].schedule.state = 8,
    (d) => d.cards[0].image = "https://example.invalid/image",
    (d) => d.logs[0].grade = 0,
    (d) => d.logs[0].time = 1e20,
    (d) => d.ret = 50,
  ]) {
    const data = rate(library(), 3, "log", start);
    change(data);
    assert.throws(() => restore(data), /Invalid Featherdeck backup/, String(change));
  }
  for (const text of ["{", "null", '{"cards":[null]}'])
    assert.throws(() => parseBackup(text), /Invalid Featherdeck backup/);
});

test("cloze siblings share text, with distinct ordinals, and allow partial deletion", () => {
  const data = library();
  data.cards.push(library().cards[0]);
  data.cards.forEach((card, i) => Object.assign(card, {
    group: "g", kind: "Cloze", front: "{{c1::A}} {{c2::B}}", ordinal: i + 1,
  }));
  assert.equal(restore(data).cards.length, 2);
  data.cards[1].ordinal = 1;
  assert.throws(() => restore(data));
  data.cards[1].ordinal = 2;
  data.cards[1].back = "different";
  assert.throws(() => restore(data));
  data.cards.pop();
  assert.equal(restore(data).cards.length, 1);
});

test("offline ratings replay in time order, including when a device retries", () => {
  const base = library();
  const a = rate(structuredClone(base), 4, "a", start + 100);
  const b = rate(structuredClone(base), 1, "b", start);
  const expected = rate(rate(structuredClone(base), 1, "b", start), 4, "a", start + 100);
  const result = merge(base, a, b, scheduler);
  assert.deepEqual(result, expected);
  assert.deepEqual(merge(base, b, a, scheduler), expected);
  assert.deepEqual(merge(base, a, result, scheduler), expected);
  assert.equal(base.logs.length, 0);
  assert.equal(a.cards[0].schedule.reps, 1);
});

test("same-millisecond independent ratings survive and resolve in stable order", () => {
  const base = library();
  const a = rate(structuredClone(base), 3, "z", start);
  const b = rate(structuredClone(base), 3, "a", start);
  const result = merge(base, a, b, scheduler);
  assert.equal(result.cards[0].schedule.reps, 2);
  assert.deepEqual(result.logs.map((l) => l.id), ["a", "z"]);
  assert.deepEqual(merge(base, b, a, scheduler), result);
});

test("edits combine with a review but conflicting changes stop sync", () => {
  const base = library();
  const a = structuredClone(base);
  a.cards[0].back = "Ottawa 🍁";
  const b = rate(structuredClone(base), 1, "b", start);
  const result = merge(base, a, b, scheduler);
  assert.equal(result.cards[0].back, "Ottawa 🍁");
  assert.equal(result.cards[0].schedule.reps, 1);
  b.cards[0].back = "Other";
  assert.throws(() => merge(base, a, b, scheduler), /paused/);
  a.cards = [];
  assert.throws(() => merge(base, a, b, scheduler), /paused/);
});

test("missing or rewritten shared reviews cannot silently replace history", () => {
  const base = rate(library(), 2, "review", start);
  const a = structuredClone(base);
  a.logs[0].grade = 4;
  assert.throws(() => merge(base, a, base, scheduler), /changed/);
  assert.throws(() => merge(base, a, a, scheduler), /changed/);
  a.logs = [];
  assert.throws(() => merge(base, base, a, scheduler), /missing/);
});

test("deleting a deck conflicts with concurrent additions", () => {
  const base = library(), a = structuredClone(base), b = structuredClone(base);
  a.cards = a.decks = [];
  b.cards.push(library().cards[0]);
  assert.throws(() => merge(base, a, b, scheduler), /deleted/);
});

test("optional deck caps and review deck IDs survive backup and three-way sync", () => {
  const base = library(), local = library(), remote = library();
  local.cards = structuredClone(base.cards);
  remote.cards = structuredClone(base.cards);
  local.decks[0].newLimit = 0;
  rate(remote, 3, "a-review", start);
  remote.logs[0].deckId = "a";
  const copy = restore(merge(base, local, remote, scheduler));
  assert.equal(copy.decks[0].newLimit, 0);
  assert.equal(copy.logs[0].deckId, "a");
  for (const value of [-1, 1.2, 100000, "10"]) {
    local.decks[0].newLimit = value;
    assert.throws(() => restore(local), /Invalid Featherdeck backup/);
  }
});
