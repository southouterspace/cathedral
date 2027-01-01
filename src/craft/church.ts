import { analyseBelfry } from '../belfry/analyse'
import { BELFRY_DEFAULT, clampBelfry, RANGE as BELLS, type BelfryDesign, type Measure as BellMeasure } from '../belfry/design'
import { CHOICES, recommend, STEPS } from '../belfry/guide'
import { belfryTowers } from '../build/front'
import { SPAN as NICHE, CHAPELS_DEFAULT, type ChapelsDesign } from '../chapels/design'
import { guides } from '../model/figure'
import { OWNABLE, readOwn, writeOwn, type OwnSet } from '../model/own'
import { DEFAULT, derive, PIED, PRESETS, type BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { clamp } from '../model/store'
import { numberSymbol, PARTS, SYMBOLS, symbolsOf, type SymbolPart } from '../model/symbols'
import { judgeChurch } from '../structure/church'
import { KNOBS } from '../structure/repair'
import { SECTIONS } from '../ui/controls'
import type { Finding } from './judge'
import { createMeasures, type Measure } from './measures'
import { createWorkshop, defineTool, type Line } from './workshop'

/** What is designed: the same three things that a saved file holds. */
export interface Work { design: BayDesign; belfry: BelfryDesign; chapels: ChapelsDesign }
const far = 1e9, told = (c: { part: string; label: string; safety: number; status: Finding['grade']; why: string; fix: string }): Finding => ({ id: c.part, label: c.label, margin: c.safety, grade: c.status, why: c.why, ...(c.status === 'stands' ? {} : { fix: c.fix }) })

const fields: Record<string, Measure<BayDesign>> = {}
for (const s of SECTIONS) for (const c of s.controls) fields[c.key] = c.kind === 'choice' ? { kind: 'choice', label: `${s.name}, ${c.label.toLowerCase()}`, section: s.id, options: c.options }
  : { kind: 'number', label: `${s.name}, ${c.label.toLowerCase()}`, section: s.id, period: [c.range[0], c.range[1]], hard: [clamp(c.key, -far), clamp(c.key, far)], whole: c.kind === 'count', ...(c.kind === 'length' ? { unit: 'pieds', metres: PIED } : c.kind === 'number' && c.unit ? { unit: c.unit } : {}) }
fields.vaultHeight.idle = d => (d.scheme === 'free' ? undefined : 'No effect while the square or the triangle rules the height. Set scheme to "free" first.')
fields.rebar.idle = d => ([d.pierCore, d.vaultCore, d.buttressCore, d.towerCore, d.flyerCore].some(c => c === 'concrete') ? undefined : 'No effect while nothing has a concrete core.')
fields.shaftDiameter.idle = d => (d.pierShafts ? undefined : 'No effect on a pier without shafts.')

const places = (d: BayDesign, group: string) => {
  const l = lay(d), out: string[] = [], arms: [string, number, string, string][] = [['nave', l.nave, 'south', 'north'], ['choir', l.choir, 'south', 'north'], ['south arm', l.transept, 'west', 'east'], ['north arm', l.transept, 'west', 'east']]
  for (const [arm, n, a, b] of arms) for (const side of [a, b]) for (let i = 1; i <= n; i++) {
    if (group === 'frame' || (group === 'buttress' && i > 1)) out.push(`${arm}, pier ${i}, ${side} side`)
    if (group === 'aisle' || (group === 'panel' && !(arm === 'nave' && i === n))) out.push(`${arm}, bay ${i + 1}, ${side} side`)
  }
  return out
}
export const church = defineTool<Work, BayDesign>({
  name: 'church', title: 'The stone of the church', about: 'Plan, spans, heights, piers, windows, vaults, buttresses, towers and furnishing. Lengths are pieds du roi (0.3248 m); "12 m" is understood too.',
  measures: createMeasures(fields, DEFAULT), get: w => w.design, put: (w, design) => ({ ...w, design }),
  judge: w => judgeChurch({ ...w.design, chapels: w.chapels }, w.belfry).checks.map(told),
  facts: ({ design: d }) => { const g = derive(d), l = lay(d); return { vaultHeightMetres: Number(g.H.toFixed(1)), naveSpanMetres: Number(g.N.toFixed(1)), insideWidthMetres: Number(g.total.toFixed(1)), lengthMetres: Number(l.length.toFixed(0)), vaultToNave: Number((g.H / g.N).toFixed(2)) } },
  models: PRESETS.map(p => ({ id: p.id, name: p.name, about: p.note, patch: Object.fromEntries(Object.entries(p.design).filter(([k]) => k in fields)) })),
  lines: ({ design: d }) => { const g = derive(d), seen = new Set<string>(); return (['section', 'plan'] as const).flatMap(v => guides(d, g, v, 0)).filter(l => !seen.has(l.id) && seen.add(l.id)).map((l): Line<BayDesign> => ({ id: l.id, label: l.name, at: l.size(l.at), unit: 'm', rests: l.snaps.map(s => ({ at: l.size(s.at), label: s.label })), move: at => l.move(l.at + (at - l.size(l.at)) / (l.size(l.at + 1) - l.size(l.at)), true) })) },
  apart: {
    groups: OWNABLE, places,
    of: (d, g, p) => readOwn(d.own)[`${g}|${p}`] ?? {}, put: (d, g, p, own) => ({ ...d, own: writeOwn({ ...readOwn(d.own), [`${g}|${p}`]: own as Partial<BayDesign> }) }),
    all: d => Object.entries(readOwn(d.own)).map(([k, own]) => ({ group: k.split('|')[0] as OwnSet, place: k.split('|')[1], own })),
  },
  // What a mason would thicken. The spires and the flèche are shape, so they are left to whoever designs.
  knobs: KNOBS.map(k => ({ ...k, helps: k.helps.map(h => `church.${h}`) })),
  meanings: ask => {
    const n = Number(ask), p = ask.toLowerCase(), part = Object.entries(PARTS).find(([k, v]) => k.toLowerCase() === p || v.toLowerCase() === p)?.[0], one = numberSymbol(n)
    const hits = ask.trim() && Number.isFinite(n) ? (one ? [one] : []) : part ? symbolsOf(part as SymbolPart) : SYMBOLS.filter(s => `${s.title} ${s.text}`.toLowerCase().includes(p)).slice(0, 8)
    return hits.map(({ title, text, source, quote, silent }) => ({ title, text, source, ...(quote ? { quote } : {}), ...(silent ? { silent } : {}) }))
  },
})

const bell: Record<string, Measure<BelfryDesign>> = {}
const SAID: Record<BellMeasure, string> = { count: 'Number of bells', largest: 'Mouth of the greatest bell', swing: 'Swing to either side', timber: 'Main timbers', clearance: 'Room round the frame', seat: 'Foot of the frame', slope: 'Slope of the louvres', gap: 'From one louvre to the next', brace: 'Braces against main timbers', post: 'Posts against main timbers', headroom: 'Room over the swing', board: 'Depth of a louvre', boardThick: 'Thickness of a louvre', recess: 'Louvres set back', tall: 'Height of the bells against the usual', rules: 'Raised rules on a bell' } as Record<BellMeasure, string>
for (const k of Object.keys(BELLS) as BellMeasure[]) if (SAID[k]) bell[k] = { kind: 'number', label: SAID[k], period: [BELLS[k][0], BELLS[k][1]], hard: [clampBelfry(k, -far), clampBelfry(k, far)], whole: BELLS[k][2] === 1 && clampBelfry(k, 1.4) === 1, ...(['largest', 'timber', 'clearance', 'gap', 'headroom', 'board', 'boardThick', 'recess'].includes(k) ? { unit: 'm' } : k === 'swing' || k === 'slope' ? { unit: '°' } : {}) }
for (const [k, c] of Object.entries(CHOICES)) if (k in BELFRY_DEFAULT && typeof BELFRY_DEFAULT[k as keyof BelfryDesign] === 'string') bell[k] = { kind: 'choice', label: c.label, about: c.why, options: c.options.map(o => ({ value: o.value, label: o.name, about: o.text })) }
export const belfry = defineTool<Work, BelfryDesign>({
  name: 'belfry', title: 'Bells and their frame', about: `${STEPS.find(s => s.id === 'bells')?.intro ?? 'The ring of bells.'} Lengths are metres.`,
  measures: createMeasures(bell, BELFRY_DEFAULT), get: w => w.belfry, put: (w, belfry) => ({ ...w, belfry }),
  judge: w => analyseBelfry(w.belfry, belfryTowers(w.design)).checks.map(told),
  facts: w => { const a = analyseBelfry(w.belfry, belfryTowers(w.design)); return { bronzeKg: Math.round(a.bronze), soundLetOut: Number(a.open.toFixed(2)) } },
  knobs: [{ key: 'timber', step: 0.01, most: BELLS.timber[1], dear: 1 }, { key: 'clearance', step: 0.05, most: BELLS.clearance[1], dear: 0.4, add: 0.1 }, { key: 'swing', step: 1, most: BELLS.swing[1], dear: 1, add: 8 }, { key: 'largest', step: 0.01, most: BELLS.largest[1], dear: 2, add: 0.1 }],
})

const yes = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }], pick = (label: string, ...all: string[]): Measure<ChapelsDesign> => ({ kind: 'choice', label, options: all.map(value => ({ value, label: value })) })
export const chapels = defineTool<Work, ChapelsDesign>({
  name: 'chapels', title: 'Chapels, niches and the crypt', about: 'What stands round the altar and under it. Lengths are metres.',
  measures: createMeasures<ChapelsDesign>({
    side: pick('Chapels between the buttresses', 'none', 'nave', 'choir', 'both'), lady: { kind: 'number', label: 'Bays added to the Lady chapel', period: [0, 3], whole: true }, crypt: pick('Crypt', 'none', 'shrine', 'hall', 'ring'), footings: pick('Footings beside the crypt', 'deep', 'shallow'),
    gallery: pick('Galleries of a ring crypt', 'choir', 'whole'), column: { kind: 'number', label: 'Columns of the crypt', period: [0.24, 0.7], unit: 'm' }, statues: pick('Saints on the walls', 'framed', 'cut', 'none'), head: pick('Head of a niche', 'round', 'pointed', 'cusped'),
    ...Object.fromEntries((['arcade', 'piscina', 'aumbry', 'tomb', 'candle'] as const).map(k => [k, { kind: 'choice', label: k, options: yes }])),
    width: { kind: 'number', label: 'Width of a niche', period: [NICHE.width[0], NICHE.width[1]], unit: 'm' }, height: { kind: 'number', label: 'Height of a niche', period: [NICHE.height[0], NICHE.height[1]], unit: 'm' }, depth: { kind: 'number', label: 'Depth of a niche', period: [NICHE.depth[0], NICHE.depth[1]], unit: 'm' },
  }, CHAPELS_DEFAULT), get: w => w.chapels, put: (w, chapels) => ({ ...w, chapels }),
})

export const begin = (design: BayDesign = DEFAULT): Work => ({ design, chapels: CHAPELS_DEFAULT, belfry: recommend(BELFRY_DEFAULT, belfryTowers(design)) })
export const openChurch = (start: Work = begin()) => createWorkshop<Work>({ tools: [church, belfry, chapels], start })
