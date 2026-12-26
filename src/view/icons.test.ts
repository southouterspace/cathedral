import { expect, test } from 'vitest'
import { ICON_GROUPS, ICONS, iconById, type IconContext } from './icons'

/** A canvas that only takes notes, and has nothing a worker's canvas would lack. */
function notebook() {
  const calls: { op: string; args: unknown[] }[] = [], colours = new Set<string>()
  let depth = 0, lowest = 0
  const ops = ['beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'ellipse', 'arc', 'fill', 'stroke', 'clip', 'fillRect', 'scale', 'translate', 'rotate']
  const ctx: Record<string, unknown> = { save: () => { depth++ }, restore: () => { depth--; lowest = Math.min(lowest, depth) } }
  for (const op of ops) ctx[op] = (...args: unknown[]) => { calls.push({ op, args }); if (op === 'fill') colours.add(String(ctx.fillStyle)) }
  return { ctx: ctx as unknown as IconContext, calls, colours, balance: () => [depth, lowest] }
}

test('there are about forty medallions, each with its own id and title, in every group', () => {
  expect(ICONS.length).toBeGreaterThanOrEqual(40)
  expect(new Set(ICONS.map(i => i.id)).size).toBe(ICONS.length)
  expect(new Set(ICONS.map(i => i.title)).size).toBe(ICONS.length)
  expect(new Set(ICONS.map(i => i.group))).toEqual(new Set(Object.keys(ICON_GROUPS)))
  expect(ICONS.filter(i => i.group === 'evangelists')).toHaveLength(4)
  // Peter is under the keys.
  expect(ICONS.filter(i => i.group === 'apostles')).toHaveLength(12)
})

test('every meaning cites a chapter and verse of Scripture, or a numbered place in Durandus', () => {
  const scripture = /^(\d )?(Matthew|Mark|Luke|John|Acts|Corinthians|James|Peter|Jude|Apocalypse|Genesis|Numbers|Psalm|Canticle|Wisdom|Isaias) \d+:\d+([–,] ?\d+)*$/
  const durandus = /^Durandus, Rationale(, Proeme \d+| I\.\d+\.\d+( and (I\.\d+\.\d+|VII\.\d+))?)$/
  for (const i of ICONS) {
    expect(i.meaning.length, i.id).toBeGreaterThan(40)
    for (const s of i.source.split('; ')) expect(scripture.test(s) || durandus.test(s), `${i.id}: ${s}`).toBe(true)
  }
})

test.each(ICONS.map(i => [i.id, i] as const))('%s paints to scale and leaves the canvas as it was', (_, icon) => {
  const n = notebook()
  icon.paint(n.ctx, 30)
  expect(n.balance()).toEqual([0, 0])
  expect(n.calls[0]).toEqual({ op: 'scale', args: [0.3, 0.3] })
  expect(n.colours.size).toBeGreaterThanOrEqual(4)
  for (const { op, args } of n.calls) for (const a of args) if (typeof a === 'number') expect(Number.isFinite(a), op).toBe(true)
})

test('an unknown id is undefined, not an error', () => {
  expect(iconById('lamb')?.title).toBe('Lamb of God')
  expect(iconById('no-such-picture')).toBeUndefined()
})
