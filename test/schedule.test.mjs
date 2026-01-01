import test from 'node:test'
import assert from 'node:assert/strict'
import { SCHEDULE } from '../src/data/schedule.js'
import { NOTICES } from '../src/data/notices.js'
import { activeNotices, nextDepartures, suspendedIds } from '../src/lib/schedule.js'
import { toMinutes } from '../src/lib/format.js'

test('nextDepartures 按时间排序并限制条数', () => {
  const r = nextDepartures(SCHEDULE, toMinutes('09:30'), 3)
  assert.deepEqual(r.map((s) => s.id), ['A-1000', 'B-1100', 'A-1230'])
})

test('nextDepartures 跳过停航班次', () => {
  const r = nextDepartures(SCHEDULE, toMinutes('14:00'), 2, new Set(['A-1500']))
  assert.deepEqual(r.map((s) => s.id), ['B-1530', 'A-1730'])
})

test('suspendedIds 只取日期范围内公告', () => {
  assert.deepEqual([...suspendedIds(NOTICES, '2026-12-21')].sort(), ['A-1500', 'B-1530', 'B-2000'])
  assert.deepEqual([...suspendedIds(NOTICES, '2026-12-12')], ['B-2000'])
})

test('activeNotices 边界日期含首尾', () => {
  assert.equal(activeNotices(NOTICES, '2026-12-20').length, 2)
  assert.equal(activeNotices(NOTICES, '2026-12-23').length, 1)
})
