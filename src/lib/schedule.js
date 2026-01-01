import { toMinutes } from './format.js'

export function activeNotices(notices, dateStr) {
  return notices.filter((n) => dateStr >= n.from && dateStr <= n.to)
}

export function suspendedIds(notices, dateStr) {
  const ids = new Set()
  for (const n of activeNotices(notices, dateStr)) {
    n.affects.forEach((id) => ids.add(id))
  }
  return ids
}

export function nextDepartures(schedule, nowMin, limit = 3, suspended = new Set()) {
  return schedule
    .filter((s) => !suspended.has(s.id) && toMinutes(s.depart) >= nowMin)
    .sort((a, b) => toMinutes(a.depart) - toMinutes(b.depart))
    .slice(0, limit)
}
