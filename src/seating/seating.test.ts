import { describe, expect, it } from 'vitest'
import { DEFAULT, PRESETS } from '../model/params'
import { lay, piers } from '../model/plan'
import { checkSeats, passage } from './check'
import { readSeating, SEATING_DEFAULT, type SeatingDesign } from './design'
import { seat, wheelsFor } from './layout'

const churches = [DEFAULT, ...PRESETS.map(p => p.design)], made = (p: Partial<SeatingDesign>, d = DEFAULT) => seat({ ...SEATING_DEFAULT, ...p }, d, lay(d))
const full: Partial<SeatingDesign> = { people: 'benches', aisles: 'yes', crossing: 'yes', maze: 'covered' }

describe('the seating', () => {
  it('reads damaged files without harm', () => {
    expect(readSeating(null)).toEqual(SEATING_DEFAULT); expect(readSeating(JSON.parse(JSON.stringify(SEATING_DEFAULT)))).toEqual(SEATING_DEFAULT)
    expect(readSeating({ people: 'sofas', each: NaN, pitch: 99, cross: 2.4, wheels: -3, alone: { 'nave-a1': 'clear', __proto__: 'x', 'moon-a1': 'open', 'nave-b2': 'sofas' } })).toMatchObject({ people: 'open', each: 0.56, pitch: 1.4, cross: 2, wheels: 0, alone: { 'nave-a1': 'clear' } })
  })
  it('counts every seat once, clear of piers and of one another', () => {
    for (const d of churches) for (const p of [full, { people: 'chairs' as const }]) {
      const l = lay(d), q = made(p, d), rows = q.blocks.flatMap(b => b.rows), seats = [...rows.flatMap(r => r.seats), ...q.blocks.flatMap(b => b.wheels)], stone = piers(d, l)
      expect(q.seats).toBeGreaterThan(150); expect(rows.reduce((t, r) => t + r.count, 0)).toBe(q.seats); expect(seats.length).toBe(q.seats + q.wheels); expect(q.people).toBe(q.seats + q.wheels + q.ledge + q.standing)
      expect(Math.min(...seats.flatMap(s => stone.map(([x, z, r]) => Math.hypot(s.x - x, s.z - z) - r)))).toBeGreaterThan(0.3)
      let least = 9; for (let i = 0; i < seats.length; i++) for (let j = 0; j < i; j++) least = Math.min(least, Math.hypot(seats[i].x - seats[j].x, seats[i].z - seats[j].z))
      expect(least).toBeGreaterThan(0.5)
      // A bench stands where those who sit on it are, also once a wheelchair has taken its end.
      for (const r of rows) { const mid = (k: 'x' | 'z') => r.seats.reduce((t, s) => t + s[k], 0) / r.count, c = Math.cos(r.turn), s = Math.sin(r.turn); expect(Math.hypot(r.x - 0.25 * s - mid('x'), r.z - 0.25 * c - mid('z'))).toBeLessThan(0.01) }
    }
  })
  it('keeps the labyrinth clear unless told otherwise, and says what that costs', () => {
    const d = { ...DEFAULT, labyrinth: 'yes' as const }, clear = made({ people: 'chairs' }, d), over = made({ people: 'chairs', maze: 'covered' }, d)
    expect(clear.maze).toBe(over.seats - clear.seats); expect(clear.maze).toBeGreaterThan(50); expect(over.maze).toBe(0)
  })
  it('holds a crowd on the open floor, as the period did', () => {
    const q = made({}); expect(q.seats).toBe(0); expect(q.standing).toBeGreaterThan(400); expect(q.ledge).toBeGreaterThan(20); expect(q.stalls).toBeGreaterThan(20); expect(q.clergy).toBe(4)
  })
  it('lets one block differ', () => {
    const q = made({ people: 'benches', alone: { 'nave-a1': 'clear', 'nave-b1': 'open' } }), [a, b] = ['nave-a1', 'nave-b1'].map(id => q.blocks.find(x => x.id === id)!)
    expect(a.rows).toHaveLength(0); expect(a.standing).toBe(0); expect(b.standing).toBeGreaterThan(20); expect(q.seats).toBeGreaterThan(50)
  })
  it('hides the altar behind stone, and shows it down the nave', () => {
    const open = made({ people: 'benches', arms: 'no' }, { ...DEFAULT, choirScreen: 'open' }), shut = made({ people: 'benches', arms: 'no' }, { ...DEFAULT, choirScreen: 'screen' })
    expect(open.sees / open.seats).toBeGreaterThan(0.9); expect(shut.sees).toBeLessThan(open.sees * 0.5)
  })
})

describe('what is asked of it', () => {
  it('follows the published tables', () => {
    expect([3, 25, 50, 150, 300, 500, 501, 650, 651, 5000, 5001].map(wheelsFor)).toEqual([0, 1, 2, 4, 5, 6, 7, 7, 8, 36, 37])
    expect(passage(14, 2)).toBeCloseTo(0.305); expect(passage(24, 2)).toBeCloseTo(0.381); expect(passage(99, 2)).toBeCloseTo(0.559); expect(passage(9, 1)).toBeCloseTo(0.3354)
  })
  it('stands as first offered in every starting church, for each way of sitting', () => {
    for (const d of churches) for (const people of ['open', 'benches', 'chairs'] as const) { const s = { ...SEATING_DEFAULT, people }; expect(checkSeats(s, made(s, d), d).filter(f => f.state === 'fails')).toEqual([]) }
  })
  it('mends what it complains of', () => {
    for (const bad of [{ pitch: 0.8 }, { middle: 0.9 }, { middle: 1.5 }, { side: 0.5 }]) {
      const s: SeatingDesign = { ...SEATING_DEFAULT, people: 'benches', ...bad }, f = checkSeats(s, made(s)).find(f => f.state !== 'stands' && f.fix)!
      expect(f, JSON.stringify(bad)).toBeTruthy(); const t = { ...s, ...f.fix!.patch }; expect(checkSeats(t, made(t)).find(g => g.id === f.id)!.state).toBe('stands')
    }
  })
})
