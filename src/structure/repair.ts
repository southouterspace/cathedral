import { readOwn, writeOwn } from '../model/own'
import type { BayDesign } from '../model/params'
import { clamp } from '../model/store'
import { COLUMNS } from '../chapels/design'
import { analyse, type Analysis, type PartId } from './analyse'

/** Every part is brought a little past the line between "at risk" and "stands". */
const TARGET = 1.55

export interface Knob { key: keyof BayDesign; step: number; most: number; add?: number; dear: number; helps: PartId[] }
/**
 * What a master mason would reach for, and how dear each is. The figure, the storeys, the windows and the arches are
 * never touched: the design stays the player's, and only the thickness of things changes. `most` ends the period's range.
 */
export const KNOBS: Knob[] = [
  { key: 'pierDiameter', step: 0.1, most: 8, dear: 1, helps: ['pier', 'ground', 'wall', 'crossing', 'tower'] },
  { key: 'wallThickness', step: 0.1, most: 8, dear: 1.2, helps: ['wall', 'pier'] },
  { key: 'crossingPier', step: 0.05, most: 2.2, dear: 0.4, helps: ['crossing', 'ground'] },
  { key: 'towerWall', step: 0.1, most: 9, dear: 0.5, helps: ['tower', 'spire'] },
  { key: 'flyerDepth', step: 0.1, most: 6, dear: 0.7, helps: ['flyer', 'wall', 'pier'] },
  { key: 'flyerWidth', step: 0.1, most: 6, dear: 0.8, helps: ['flyer', 'wall', 'pier'] },
  { key: 'flyerReach', step: 0.01, most: 1, add: 0.06, dear: 0.5, helps: ['wall', 'pier', 'flyer', 'buttress'] },
  { key: 'flyerSlope', step: 1, most: 55, add: 4, dear: 0.5, helps: ['flyer', 'buttress', 'wall', 'pier'] },
  { key: 'buttressDepth', step: 0.5, most: 26, dear: 0.8, helps: ['buttress', 'ground'] },
  { key: 'buttressWidth', step: 0.1, most: 10, dear: 0.8, helps: ['buttress', 'ground'] },
  { key: 'pinnacleHeight', step: 0.5, most: 36, add: 6, dear: 0.6, helps: ['buttress'] },
  { key: 'footingSpread', step: 0.05, most: 3, dear: 0.4, helps: ['ground'] },
  { key: 'ribDepth', step: 0.05, most: 2.2, dear: 0.7, helps: ['vault'] },
  { key: 'webThickness', step: 0.05, most: 1.8, dear: 1, helps: ['vault'] },
  { key: 'domeShell', step: 0.1, most: 6, dear: 0.7, helps: ['dome'] },
  { key: 'domeWall', step: 0.1, most: 6, dear: 0.7, helps: ['dome'] },
  { key: 'rebar', step: 0.25, most: 4, dear: 0.4, helps: ['pier', 'wall', 'vault', 'flyer', 'buttress', 'crossing', 'tower', 'spire'] },
  { key: 'squeeze', step: 0.25, most: 4, dear: 0.4, helps: ['pier', 'wall', 'vault', 'flyer', 'buttress', 'crossing', 'tower', 'spire', 'aisle'] },
]

export interface Repair { design: BayDesign; analysis: Analysis; changed: (keyof BayDesign)[]; sound: boolean }

const need = (a: Analysis) => a.checks.reduce((s, c) => s + Math.max(0, Math.log(TARGET / Math.max(0.05, c.safety))), 0)
const round = (k: Knob, v: number) => clamp(k.key, Number((Math.round(v / k.step) * k.step).toFixed(3)))

/**
 * Finds a small set of changes that makes the whole bay stand, not only the part that was weakest: every trial is
 * judged by all the checks together, so trouble cannot simply be moved from one part to the next.
 */
export function repair(from: BayDesign, judge: (d: BayDesign) => Analysis = analyse): Repair {
  let design = from, analysis = judge(from), left = need(analysis)
  const take = (d: BayDesign) => { design = d; analysis = judge(d); left = need(analysis) }
  const status = (p: PartId) => analysis.checks.find(c => c.part === p)?.status ?? 'fails'
  // A part that was made weaker than its neighbours goes back to being like them before anything else is touched.
  if (left > 0 && design.own) for (const key of Object.keys(readOwn(design.own))) { const all = readOwn(design.own); delete all[key]; const own = writeOwn(all); if (need(judge({ ...design, own })) < left - 1e-3) take({ ...design, own }) }
  if (left > 0) {
    // Some faults cannot be cured by thickness.
    if (design.buttressStone === 'oak' && status('buttress') !== 'stands') take({ ...design, buttressStone: 'limestone' })
    // Ornament holds nothing up. Where no core does the work either, the flyers must.
    if (design.flyerCore === 'ornament' && design.pierCore === 'solid' && status('wall') !== 'stands') take({ ...design, flyerCore: 'concrete' })
    if (!Math.round(design.flyerTiers) && design.pierCore === 'solid' && status('wall') !== 'stands') take({ ...design, flyerTiers: 2 })
  }
  // A crypt has thicknesses of its own: of its columns, and of the earth left under the footings beside it.
  if (left > 0 && design.chapels) {
    const weak = (p: PartId) => (analysis.checks.find(c => c.part === p)?.safety ?? 9) < TARGET, turn = (p: Partial<NonNullable<BayDesign['chapels']>>) => take({ ...design, chapels: { ...design.chapels!, ...p } })
    if (weak('footing')) turn({ footings: 'deep' })
    while (weak('crypt') && design.chapels.crypt === 'hall' && design.chapels.column < COLUMNS.most - 1e-6) { const was = design, before = left; turn({ column: Math.min(COLUMNS.most, Number((design.chapels.column + COLUMNS.step).toFixed(2))) }); if (left >= before) { take(was); break } }
    while (weak('niche') && design.chapels.statues === 'cut' && design.chapels.depth > 0.25) turn({ depth: Math.max(0.25, Number((design.chapels.depth - 0.05).toFixed(2))) })
  }
  // A waved wall leans by the difference between its two edges and by its bow. Each step draws in whichever helps most.
  const crest = (a: Analysis) => a.checks.find(c => c.part === 'aisle')?.safety ?? 9, trim = (v: number) => (Math.abs(v) < 0.1 ? 0 : Number((v * 0.92).toFixed(2)))
  for (let i = 0; i < 80 && crest(analysis) < TARGET; i++) {
    const apart = design.waveTop - design.waveFoot, near: Partial<BayDesign>[] = [...(Math.abs(apart) > 0.05 ? [{ waveTop: Number((design.waveTop - Math.sign(apart) * 0.1).toFixed(2)) }] : []), ...(design.waveBow ? [{ waveBow: trim(design.waveBow) }] : []), { waveFoot: trim(design.waveFoot), waveTop: trim(design.waveTop) }]
    const [best] = near.map(p => ({ p, s: crest(judge({ ...design, ...p })) })).sort((a, b) => b.s - a.s)
    take({ ...design, ...best.p })
  }
  // A chain costs the eye nothing. Where the drum spreads, it comes first.
  if (left > 0 && (design.domeChain === 'none' || design.domeChain === 'oak') && status('dome') !== 'stands') { const was = left, chained: BayDesign = { ...design, domeChain: 'iron' }; if (need(judge(chained)) < was - 1e-3) take(chained) }
  const set = (d: BayDesign, k: Knob, v: number) => ({ ...d, [k.key]: round(k, v) })
  for (let turn = 0; turn < 26 && left > 0; turn++) {
    const weak = new Set(analysis.checks.filter(c => c.safety < TARGET).map(c => c.part)), barred = [design.pierCore, design.vaultCore, design.buttressCore, design.towerCore, design.flyerCore, design.waveCore], use = KNOBS.filter(k => k.helps.some(p => weak.has(p)) && (k.key !== 'rebar' || barred.some(c => c !== 'solid' && c !== 'tendons')) && (k.key !== 'squeeze' || barred.includes('tendons')))
    // A part that is nowhere near standing shows no gain from a small change, so larger ones are tried as well.
    const hopeless = analysis.checks.some(c => c.safety < 0.3)
    let best: { d: BayDesign; gain: number; worth: number } | null = null
    const attempt = (d: BayDesign, cost: number) => {
      const gain = left - need(judge(d))
      if (gain > 1e-3 && (!best || gain / cost > best.worth)) best = { d, gain, worth: gain / cost }
    }
    for (const k of use) {
      const v = design[k.key] as number
      for (const s of k.add ? [k.add, -k.add] : [Math.max(v * 0.12, k.step), Math.max(v * 0.35, k.step * 2), ...(hopeless ? [v, v * 2, v * 4] : [])]) {
        const d = set(design, k, v + s), to = d[k.key] as number
        if (to === v) continue
        // Going past what the period built is allowed, but only when nothing else will do.
        attempt(d, k.dear * (k.add ? Math.abs(s) / k.add * 0.15 : Math.log(to / v)) * (to > k.most ? 6 : 1) + 0.03)
      }
    }
    // When no single change helps, several must move together.
    if (!best) attempt(use.reduce((d, k) => (k.add ? d : set(d, k, (d[k.key] as number) * 1.2)), design), 1)
    if (!best) {
      if (!weak.has('wall') || design.flyerTiers >= 3 || design.flyerCore === 'ornament') break
      take({ ...design, flyerTiers: Math.round(design.flyerTiers) + 1 }); continue
    }
    take((best as { d: BayDesign }).d)
  }
  // No thickness of wall holds down a needle that is too tall. It is lowered as little as will do.
  for (const [k, p] of [['spireHeight', 'spire'], ['flecheHeight', 'fleche'], ['spireHeight', 'tower'], ['towerHeight', 'tower']] as const) for (let i = 0; i < 40 && (analysis.checks.find(c => c.part === p)?.safety ?? 9) < TARGET && design[k] > 5; i++) take({ ...design, [k]: Math.round(design[k] * 0.95) })
  // Give back whatever turned out not to be needed.
  if (left === 0) for (const k of KNOBS) {
    const was = from[k.key] as number, now = design[k.key] as number
    if (was === now) continue
    let lo = 0, hi = 1
    for (let i = 0; i < 6; i++) { const t = i ? (lo + hi) / 2 : 0; if (need(judge(set(design, k, was + (now - was) * t))) === 0) { hi = t; if (!t) break } else lo = t }
    const d = hi === 0 ? { ...design, [k.key]: was } : set(design, k, was + (now - was) * hi)
    if (need(judge(d)) === 0) design = d
  }
  analysis = judge(design)
  return { design, analysis, changed: (Object.keys(from) as (keyof BayDesign)[]).filter(k => from[k] !== design[k]), sound: analysis.status === 'stands' }
}
