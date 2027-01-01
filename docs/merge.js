// Three-way merge against the exact GitHub blob both copies descended from.
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byId = (rows) => new Map(rows.map((row) => [row.id, row]));
const logId = (l) => l.id || [l.before.cardId, l.time, l.grade].join(":");
const indexLogs = (logs) => new Map(logs.map((l) => [logId(l), l]));

export function merge(base, local, remote, scheduler) {
  function pick(old, a, b, label) {
    if (equal(a, b) || equal(old, b)) return a;
    if (equal(old, a)) return b;
    throw Error(
      "Sync paused. Both devices changed " +
        label +
        ". Save a backup and resolve the differing edits before syncing again.",
    );
  }
  const result = { ...remote };
  for (const k of ["ret", "limit", "newLimit", "remind"])
    result[k] = pick(base[k], local[k], remote[k], k);
  // A rating is an immutable event. Never silently remove a shared event.
  const history = indexLogs(base.logs),
    left = indexLogs(local.logs),
    right = indexLogs(remote.logs);
  for (const id of history.keys())
    if (!left.has(id) || !right.has(id))
      throw Error(
        "Shared review history is missing. Sync stopped without replacing it.",
      );
  // Replaying a review can change its before/after schedules, never the
  // underlying choice. A lost upload response can put one event on both sides.
  for (const [id, event] of left) {
    const other = right.get(id);
    if (!other) continue;
    for (const copy of [other, history.get(id)]) {
      if (
        copy &&
        (copy.grade !== event.grade ||
          copy.time !== event.time ||
          copy.before.cardId !== event.before.cardId)
      )
        throw Error(
          "Sync paused. A shared review changed. Back up both devices.",
        );
    }
  }
  const events = new Map([...left, ...right]);
  const increments = new Map();
  result.logs = [...events.values()].sort((a, b) => {
    if (a.time !== b.time) return a.time - b.time;
    const x = logId(a), y = logId(b);
    return x === y ? 0 : x < y ? -1 : 1;
  });
  for (const l of result.logs) {
    if (history.has(logId(l))) continue;
    const id = l.before.cardId;
    if (!increments.has(id)) increments.set(id, []);
    increments.get(id).push(l);
  }
  for (const type of ["decks", "cards"]) {
    const [old, a, b] = [base, local, remote].map((x) => byId(x[type]));
    result[type] = [];
    for (const id of new Set([...b.keys(), ...a.keys(), ...old.keys()])) {
      const o = old.get(id),
        x = a.get(id),
        y = b.get(id);
      const label = (o || x || y).name || (o || x || y).front;
      if (type === "decks" || !x || !y || !o) {
        const item = pick(o, x, y, label);
        if (item) result[type].push(item);
        continue;
      }
      const fields = ({ schedule, ...rest }) => rest;
      const card = { ...pick(fields(o), fields(x), fields(y), label) };
      const extra = increments.get(id) || [];
      if (
        !equal(x.schedule, o.schedule) &&
        !equal(y.schedule, o.schedule) &&
        (!equal(x.schedule, y.schedule) ||
          extra.some((l) => !left.has(logId(l)) || !right.has(logId(l))))
      ) {
        if (!extra.length) throw Error("Missing review events for " + label);
        // Preserve ratings and original timestamps, recalculating the combined schedule.
        let schedule = o.schedule;
        for (const l of extra) {
          if (l.time < +schedule.lastReviewAt)
            throw Error(
              "Review timestamps conflict. Check both device clocks.",
            );
          const r = scheduler.review({
            card: schedule,
            grade: l.grade,
            now: new Date(l.time),
          });
          events.set(logId(l), {
            ...l,
            before: schedule,
            after: r.card,
            revlog: r.revlog,
          });
          schedule = r.card;
        }
        card.schedule = schedule;
      } else card.schedule = pick(o.schedule, x.schedule, y.schedule, label);
      result.cards.push(card);
    }
  }
  const decks = byId(result.decks);
  if (result.cards.some((c) => !decks.has(c.deck)))
    throw Error(
      "A deck was deleted while cards were added on another device. Move the new cards into a different deck before syncing.",
    );
  result.logs = result.logs.map((l) => events.get(logId(l)));
  return result;
}
