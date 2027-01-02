// Use local calendar boundaries, including days with a daylight-saving change.
export function midnight(time, offset = 0) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return +date;
}

export function activity(logs, now = Date.now(), onIntroduction) {
  const week = Array.from({ length: 7 }, (_, i) => ({
    date: new Date(midnight(now, i - 6)),
    count: 0,
  }));
  const tomorrow = midnight(now, 1);
  let introduced = 0;
  for (const log of logs) {
    if (log.time < week[0].date || log.time >= tomorrow) continue;
    let index = week.length - 1;
    while (index > 0 && log.time < week[index].date) index--;
    week[index].count++;
    if (index === week.length - 1 && !log.before.reps) {
      introduced++;
      onIntroduction?.(log);
    }
  }
  return { week, today: week[6].count, introduced };
}

// Compute shared budgets once. Individual deck counts assume that deck goes next.
export function plan(data, now = Date.now()) {
  // Count today's introductions once. Older ratings only recorded the deck name.
  const remaining = new Map(), legacy = new Map();
  for (const d of data.decks) {
    if (d.newLimit == null) continue;
    remaining.set(d.id, d.newLimit);
    legacy.set(d.name, d.id);
  }
  const { today, introduced } = activity(data.logs, now, log => {
    const id = log.deckId ?? legacy.get(log.deck);
    if (remaining.has(id)) remaining.set(id, Math.max(0, remaining.get(id) - 1));
  });
  const ratings = Math.max(0, data.limit - today);
  const fresh = Math.max(0, data.newLimit - introduced);
  const slotsFor = id => Math.min(fresh, remaining.get(id) ?? fresh);
  const decks = new Map(
    data.decks.map(({ id }) => [id, { total: 0, reviews: 0, fresh: 0 }]),
  );
  const due = [];
  for (const card of data.cards) {
    const counts = decks.get(card.deck);
    counts.total++;
    if (card.schedule.dueAt > now) continue;
    counts[card.schedule.reps ? "reviews" : "fresh"]++;
    due.push(card);
  }
  for (const [id, counts] of decks) {
    counts.available = Math.min(
      ratings,
      counts.reviews + Math.min(slotsFor(id), counts.fresh),
    );
  }
  // The compact table needs the same order as queue() under a daily cap.
  // Group due reviews once, without building a separate queue per deck.
  const byDue = (a, b) => a.schedule.dueAt - b.schedule.dueAt;
  function stages() {
    const columns = new Map();
    for (const [id, { available, reviews }] of decks)
      columns.set(id, [Math.max(0, available - reviews), 0, 0]);
    for (const card of due.filter((c) => c.schedule.reps).sort(byDue)) {
      const row = columns.get(card.deck);
      if (row[1] + row[2] < ratings) row[card.schedule.state === 2 ? 2 : 1]++;
    }
    return columns;
  }
  function queue(deckId, active) {
    const candidates = due.filter((c) => !deckId || c.deck === deckId);
    candidates.sort(byDue);
    // A learning step can become due while the user is recalling a new card.
    // Keep the displayed question ahead of it, even in the final daily slot.
    // Reserve the active card first, then reviews, then new cards in due order.
    // An exhausted section must not consume another section's new-card slot.
    const result = [], budget = new Map(remaining);
    let slots = fresh;
    function take(card) {
      if (!card.schedule.reps) {
        const left = budget.get(card.deck);
        if (!slots || left === 0) return;
        if (left != null) budget.set(card.deck, left - 1);
        slots--;
      }
      result.push(card);
    }
    if (!ratings) return result;
    if (candidates.includes(active)) take(active);
    for (const c of candidates) {
      if (result.length === ratings) return result;
      if (c !== active && c.schedule.reps) take(c);
    }
    for (const c of candidates) {
      if (!slots || result.length === ratings) break;
      if (c !== active && !c.schedule.reps) take(c);
    }
    return result;
  }
  // When new cards are capped, a learning step may still be due before midnight.
  function upcoming(deckId) {
    const tomorrow = midnight(now, 1);
    let next = Infinity, capped = false;
    for (const { deck, schedule } of data.cards) {
      if (deckId && deck !== deckId) continue;
      const blocked = !ratings || (!schedule.reps && !slotsFor(deck));
      if (blocked && schedule.dueAt < tomorrow) capped = true;
      else next = Math.min(next, +schedule.dueAt);
    }
    return { next, limited: capped && next >= tomorrow, now };
  }
  return { decks, queue, ratings, fresh, upcoming, stages, today };
}
