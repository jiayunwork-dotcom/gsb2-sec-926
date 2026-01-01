export function pad(n) {
  return n < 10 ? `0${n}` : String(n)
}

// 把 "HH:mm" 折成当天的第几分钟，不带时区
export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function formatClock(minutes) {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

export function localDateStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// 取本地时间的分钟数，船期表按本地时间排
export function nowMinutes(d) {
  return d.getHours() * 60 + d.getMinutes()
}
