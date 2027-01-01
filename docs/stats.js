import { midnight } from "./study.js";

export function statistics(data, deck = "", days = 30, now = Date.now()) {
  const dates = new Map(), grades = [0, 0, 0, 0], states = [0, 0, 0, 0, 0];
  const first = midnight(now, 1 - days);
  const week = Array.from({ length: 7 }, (_, i) => ({
    date: new Date(midnight(now, i)), count: 0,
  }));
  const ids = new Set();
  let due = 0, attempts = 0, recalled = 0, newToday = 0;
  for (const { id, deck: owner, schedule: s } of data.cards) {
    if (deck && owner !== deck) continue;
    if (deck) ids.add(id);
    if (!s.reps) { states[0]++; continue; }
    if (s.state === 2) states[s.scheduledDays >= 21 ? 4 : 3]++;
    else states[s.state === 3 ? 2 : 1]++;
    if (s.dueAt <= now) due++;
    if (s.dueAt >= midnight(now, 7)) continue;
    let i = 6;
    while (i && s.dueAt < week[i].date) i--;
    week[i].count++;
  }
  for (const log of data.logs) {
    if (log.time > now || (deck && !ids.has(log.before.cardId))) continue;
    const date = midnight(log.time);
    dates.set(date, (dates.get(date) || 0) + 1);
    if (log.time < first) continue;
    grades[log.grade - 1]++;
    if (date === +week[0].date && !log.before.reps) newToday++;
    // Count scheduled recall trials separately from learning and relearning.
    if (log.before.state === 2) {
      attempts++;
      if (log.grade !== 1) recalled++;
    }
  }
  const calendar = Array.from({ length: days }, (_, i) => {
    const date = midnight(first, i);
    return { date: new Date(date), count: dates.get(date) || 0 };
  });
  let streak = 0;
  const end = dates.has(midnight(now)) ? 0 : -1;
  while (dates.has(midnight(now, end - streak))) streak++;
  return {
    week, grades, states, calendar, due, attempts, recalled, streak, newToday,
    today: calendar[days - 1].count,
    active: calendar.filter((day) => day.count).length,
    total: grades.reduce((a, b) => a + b, 0),
  };
}
