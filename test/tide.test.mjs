import test from 'node:test'
import assert from 'node:assert/strict'
import { TIDES } from '../src/data/tide.js'
import { eventsFor, nextEvent, shallowLows } from '../src/lib/tide.js'
import { toMinutes } from '../src/lib/format.js'

test('eventsFor 没有这一天的潮汐表时返回空数组', () => {
  assert.deepEqual(eventsFor(TIDES, '2030-01-01'), [])
})

test('nextEvent 取当前时间之后的第一次潮汐', () => {
  const events = eventsFor(TIDES, '2026-12-12')
  assert.equal(nextEvent(events, toMinutes('12:00')).time, '18:10')
  assert.equal(nextEvent(events, toMinutes('23:59')), null)
})

test('shallowLows 只列低于阈值的低潮', () => {
  const events = eventsFor(TIDES, '2026-12-12')
  assert.deepEqual(shallowLows(events).map((e) => e.time), ['11:55', '23:58'])
  assert.deepEqual(shallowLows(events, 0.8).map((e) => e.time), ['11:55'])
})
