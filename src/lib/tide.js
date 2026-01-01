import { toMinutes } from './format.js'

export function eventsFor(table, dateStr) {
  const day = table.find((d) => d.date === dateStr)
  return day ? day.events : []
}

export function nextEvent(events, nowMin) {
  return events.find((e) => toMinutes(e.time) >= nowMin) || null
}

export function shallowLows(events, limit = 1.0) {
  return events.filter((e) => e.type === 'low' && e.height <= limit)
}
