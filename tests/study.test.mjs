import test from "node:test";
import assert from "node:assert/strict";
import { plan, activity } from "../docs/study.js";

const now = +new Date(2026, 2, 9, 12);
const card = (deck, reps, offset = 0) => ({
  deck, schedule: { reps, dueAt: new Date(now + offset) },
});
const log = (time, reps = 0) => ({ time: +time, before: { reps } });
const library = (cards, logs = []) => ({
  decks: [{ id: "a" }, { id: "b" }], cards, logs, limit: 3, newLimit: 2,
});

test("new and total limits apply globally, per-deck counts assume that deck goes next", () => {
  const a = card("a", 0), b = card("b", 0), review = card("b", 1);
  const data = library([a, b, review, card("b", 1, 1)], [log(now)]);
  const { queue, decks } = plan(data, now);
  assert.deepEqual(queue(), [review, a]);
  assert.deepEqual(queue("b"), [review, b]);
  assert.equal(decks.get("a").available, 1);
  assert.equal(decks.get("b").available, 2);
  assert.equal(decks.get("b").total, 3);
  assert.equal(plan({ ...data, limit: 0 }, now).queue().length, 0);
  assert.deepEqual(plan({ ...data, newLimit: 0 }, now).queue(), [review]);
});

test("a newly due review cannot steal the final slot during answer reveal", () => {
  const a = card("a", 0), b = card("b", 1, 1000);
  const data = library([a, b], [log(now, 1), log(now, 1)]);
  const [active] = plan(data, now).queue();
  const { queue } = plan(data, now + 1000);
  assert.equal(active, a);
  assert.deepEqual(queue(), [b]);
  assert.deepEqual(queue("", active), [a]);
  assert.deepEqual(queue("b", active), [b]);
});

test("pinning consumes a new slot and respects changed settings", () => {
  const a = card("a", 0), b = card("b", 0);
  const data = library([a, b], [log(now)]);
  assert.deepEqual(plan(data, now).queue("", b), [b]);
  data.newLimit = 0;
  assert.deepEqual(plan(data, now).queue("", b), []);
});

test("seven local calendar days include midnight, with repeated reviews counted once each", () => {
  const at = (d, hour = 0) => new Date(2026, 2, d, hour);
  const logs = [log(at(2, 23)), log(at(3)), log(at(8, 23)), log(at(9)),
    log(now, 1), log(at(10))];
  const result = activity(logs, now);
  assert.deepEqual(result.week.map((d) => d.count), [1, 0, 0, 0, 0, 1, 2]);
  assert.equal(result.today, 2);
  assert.equal(result.introduced, 1);
  assert.equal(plan(library([], logs), +at(10)).ratings, 2);
});

test("deck totals agree with queues across mixed limits and due dates", () => {
  const cards = Array.from({ length: 300 }, (_, i) =>
    card(i % 2 ? "a" : "b", i % 3, i - 200));
  for (const limit of [0, 1, 10, 200]) {
    for (const newLimit of [0, 1, 20, 300]) {
      const { decks, queue } = plan({ ...library(cards), limit, newLimit }, now);
      for (const [id, counts] of decks)
        assert.equal(queue(id).length, counts.available);
      assert.ok(queue().length <= limit);
      assert.ok(queue().filter((c) => !c.schedule.reps).length <= newLimit);
    }
  }
});

test("new-card cap does not hide a later learning step today", () => {
  const data = library([card("a", 0), card("b", 1, 60000)]);
  data.newLimit = 0;
  const { upcoming } = plan(data, now);
  assert.equal(upcoming().limited, false);
  assert.equal(upcoming().next, now + 60000);
  assert.equal(upcoming("a").limited, true);
  data.limit = 0;
  assert.equal(plan(data, now).upcoming().limited, true);
});

test("Anki columns match the exact deck queue including capped learning and relearning", () => {
  const cards = [0, 1, 2, 3, 2, 0].map((state, i) => {
    const c = card("a", state ? 2 : 0, i === 2 ? -20 : i - 10);
    c.schedule.state = state;
    return c;
  });
  for (const limit of [0, 1, 2, 3, 4, 5, 10]) {
    const { stages, queue } = plan({ ...library(cards), limit }, now);
    const visible = queue("a");
    const fresh = visible.filter(c => !c.schedule.reps).length;
    const reviews = visible.filter(c => c.schedule.state === 2).length;
    assert.deepEqual(stages().get("a"), [fresh, visible.length - fresh - reviews, reviews]);
    assert.deepEqual(stages().get("b"), [0, 0, 0]);
  }
});

test("section caps reserve new slots for other decks and keep learning steps", () => {
  const a = card("a", 0), next = card("a", 0), b = card("b", 0);
  const learning = card("a", 1);
  const data = library([a, next, b, learning]);
  data.decks[0].newLimit = 1;
  const view = plan(data, now);
  assert.deepEqual(view.queue(), [learning, a, b]);
  assert.deepEqual(view.queue("", next), [next, learning, b]);
  assert.deepEqual(view.queue("a"), [learning, a]);
  assert.equal(view.decks.get("a").available, 2);
  assert.deepEqual(view.stages().get("a"), [1, 1, 0]);
  data.decks[0].newLimit = 0;
  assert.deepEqual(plan(data, now).queue("", a), [learning, b]);
  assert.deepEqual(plan(data, now).queue("a"), [learning]);
  data.newLimit = 0;
  assert.deepEqual(plan(data, now).queue(), [learning]);
});

test("daily deck caps survive renames, count older logs, and reset on undo or midnight", () => {
  const a = card("a", 0), b = card("b", 0);
  const data = library([a, b]);
  Object.assign(data.decks[0], { name: "Chapter 1", newLimit: 1 });
  for (const attribution of [{ deckId: "a", deck: "Old name" }, { deck: "Chapter 1" }]) {
    data.logs.push({ ...log(now), ...attribution });
    const view = plan(data, now);
    assert.deepEqual(view.queue(), [b]);
    assert.equal(view.upcoming("a").limited, true);
    assert.equal(view.decks.get("a").available, 0);
    assert.deepEqual(plan(data, now + 86400000).queue(), [a, b]);
    data.logs.pop();
    assert.deepEqual(plan(data, now).queue(), [a, b]);
  }
});
