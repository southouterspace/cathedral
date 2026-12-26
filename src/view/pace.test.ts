import { expect, test } from 'vitest'
import { Pace } from './pace'

/** Plays a card that needs `full` milliseconds for a frame at full sharpness. */
function play(full: number, frames = 600) {
  const p = new Pace(), seen: number[] = []
  let now = 0
  for (let i = 0; i < frames; i++) { now += 16; p.moved = now; const s = p.scale(now); seen.push(s); p.note(full * s * s, true, false, now) }
  return { p, seen, now }
}

test('a fast card keeps full sharpness', () => expect(new Set(play(8).seen)).toEqual(new Set([1])))
test('a slow card gives up sharpness and then holds still', () => {
  const { p, seen, now } = play(24)
  expect(seen.at(-1)! ** 2 * 24).toBeLessThan(13)
  expect(new Set(seen.slice(-300)).size).toBe(1)
  expect(p.scale(now + 1000)).toBe(1)
})
test('gathering light yields to movement', () => {
  const p = new Pace(); for (let i = 0; i < 20; i++) p.note(40, true, true, i * 16)
  expect(p.probes).toBe(12)
})
