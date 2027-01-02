// Use local calendar boundaries, including days with a daylight-saving change.
export function midnight(time, offset = 0) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return +date;
}

export function activity(logs, now = Date.now()) {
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
    if (index === week.length - 1 && !log.before.reps) introduced++;
  }
  return { week, today: week[6].count, introduced };
}

// Compute shared budgets once. Individual deck counts assume that deck goes next.
export function plan(data, now = Date.now()) {
  const { today, introduced } = activity(data.logs, now);
  const ratings = Math.max(0, data.limit - today);
  const fresh = Math.max(0, data.newLimit - introduced);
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
  for (const counts of decks.values()) {
    counts.available = Math.min(
      ratings,
      counts.reviews + Math.min(fresh, counts.fresh),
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
    const pinned = candidates.includes(active) && (active.schedule.reps > 0 || fresh > 0);
    const rest = candidates.filter((c) => c !== active);
    const slots = fresh - (pinned && !active.schedule.reps ? 1 : 0);
    return [
      ...(pinned ? [active] : []),
      ...rest.filter((c) => c.schedule.reps),
      ...rest.filter((c) => !c.schedule.reps).slice(0, slots),
    ].slice(0, ratings);
  }
  // When new cards are capped, a learning step may still be due before midnight.
  function upcoming(deckId) {
    const tomorrow = midnight(now, 1);
    let next = Infinity, capped = false;
    for (const { deck, schedule } of data.cards) {
      if (deckId && deck !== deckId) continue;
      const blocked = !ratings || (!fresh && !schedule.reps);
      if (blocked && schedule.dueAt < tomorrow) capped = true;
      else next = Math.min(next, +schedule.dueAt);
    }
    return { next, limited: capped && next >= tomorrow, now };
  }
  return { decks, queue, ratings, fresh, upcoming, stages, today };
}
