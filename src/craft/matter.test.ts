import { expect, test } from 'vitest'
import { church, openChurch } from './church'
import { MATTER } from './matter'

type Way = { name: string; now?: boolean; grade?: string; margin?: number; error?: string; facts?: Record<string, number> }
const ways = (x: unknown) => (x as { ways: Way[] }).ways

test('every use of a material is a choice that the design has, and every source is named', () => {
  for (const m of MATTER) { expect(m.source).toBeTruthy(); for (const u of m.uses) { const f = church.measures.fields[u.measure]; expect(f?.kind === 'choice' && f.options.some(o => o.value === u.value), `${m.id} ${u.measure}`).toBe(true) } }
  expect(new Set(MATTER.map(m => m.id)).size).toBe(MATTER.length)
  // Whatever a part may be made of is told of here.
  for (const k of ['pierStone', 'buttressStone', 'vaultStone', 'pierCore', 'towerCore', 'roofFrame', 'glass', 'statueStone']) { const f = church.measures.fields[k]; if (f.kind === 'choice') for (const o of f.options) if (o.value !== 'solid') expect(MATTER.some(m => m.uses.some(u => u.measure === k && u.value === o.value)), `${k} ${o.value}`).toBe(true) }
})
test('a material says where it is used now, and owns up when Scripture is silent', () => {
  const s = openChurch(); expect(s.matter('limestone')).toMatchObject([{ nowIn: expect.arrayContaining(['church.pierStone']) }]); expect(s.matter('granite')).toMatchObject([{ meaning: { silent: true }, nowIn: [] }]); expect(s.matter('plastic')).toHaveProperty('error')
})
test('choices are set side by side, and nothing is kept', () => {
  const s = openChurch(), was = s.now(), all = ways(s.weigh({ tool: 'church', measure: 'pierCore' }))
  expect(all.map(w => w.name)).toEqual(['solid', 'concrete', 'steel', 'tendons']); expect(all[0].now).toBe(true); expect(all[1].facts!.concreteOrSteelInOneBayM3).toBeGreaterThan(0); expect(s.now()).toBe(was)
  expect(ways(s.weigh({ tool: 'church', measure: 'vaultHeight', values: ['45 m', 'high'] }))[1].error).toBeTruthy()
  expect(s.weigh({ tool: 'church', measure: 'naveSpan' })).toHaveProperty('error'); expect(s.weigh({ tool: 'church', measure: 'nave' })).toHaveProperty('error')
})
test('whole ways of building are weighed, and mending stops once what was asked is borne', () => {
  const s = openChurch(), ask = { quake: 30, fireFor: 120, lasts: 500 }, held = { pierCore: 'tendons', buttressCore: 'tendons', towerCore: 'tendons', foundation: 'isolated', hiddenSteel: 'stainless', roofGuard: 'divided', moveJoints: 'hidden' }
  const [plain, whole] = ways(s.weigh({ ways: [{ name: 'plain', steps: [{ tool: 'church', action: 'set', values: ask }] }, { name: 'held', steps: [{ tool: 'church', action: 'set', values: { ...ask, ...held } }] }] }))
  expect(plain.grade).toBe('fails'); expect(whole.grade).toBe('stands')
  const r = s.act([{ tool: 'church', action: 'set', values: { ...ask, ...held } }, { tool: 'church', action: 'mend' }]); expect(r.said.at(-1)).toBe('Everything stands.'); expect(s.now().design.pierDiameter).toBe(5)
})
