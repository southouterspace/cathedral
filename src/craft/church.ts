import { analyseBelfry } from '../belfry/analyse'
import { BELFRY_DEFAULT, clampBelfry, RANGE as BELLS, type BelfryDesign, type Measure as BellMeasure } from '../belfry/design'
import { CHOICES, STEPS } from '../belfry/guide'
import { clampStage, STAGE_CHOICES, STAGE_DEFAULT, STAGE_HARD, STAGE_RANGE, type StageMeasure } from '../belfry/stage'
import { SPAN as NICHE, CHAPELS_DEFAULT, type ChapelsDesign } from '../chapels/design'
import { guides } from '../model/figure'
import { OWNABLE, readOwn, writeOwn, type OwnSet } from '../model/own'
import { DEFAULT, derive, PIED, PRESETS, type BayDesign } from '../model/params'
import { lay, piers } from '../model/plan'
import { clamp } from '../model/store'
import { numberSymbol, PARTS, SYMBOLS, symbolsOf, type SymbolPart } from '../model/symbols'
import { judgeChurch } from '../structure/church'
import { isHidden, making } from '../structure/core'
import { checkSanctuary, later, stoneOf } from '../sanctuary/check'
import { SANCTUARY_DEFAULT, schemeOf, SCHEMES, SPAN as ALTAR, type SanctuaryDesign, type Size } from '../sanctuary/design'
import { arrange } from '../sanctuary/layout'
import { checkSeats } from '../seating/check'
import { SEATING_DEFAULT, SPAN as SEATS, type SeatingDesign } from '../seating/design'
import { seat } from '../seating/layout'
import { KNOBS } from '../structure/repair'
import { movement, pullOf, roofBurns, senses, trials } from '../structure/trials'
import { SECTIONS } from '../ui/controls'
import { glass, mosaic, saints } from './furnish'
import { story, walk } from './journey'
import { MATTER } from './matter'
import type { Finding } from './judge'
import { createMeasures, speaks, type Measure } from './measures'
import { teaches } from './teach'
import { begin, built, towersOf, type Work } from './work'
import { labyrinth } from './labyrinth'
import { tracery } from './tracery'
import { createWorkshop, defineTool, type Line } from './workshop'

const far = 1e9, told = (c: { part: string; label: string; safety: number; status: Finding['grade']; why: string; fix: string }): Finding => ({ id: c.part, label: c.label, margin: c.safety, grade: c.status, why: c.why, ...(c.status === 'stands' ? {} : { fix: c.fix }) })

const NUMBERS: Record<number, string> = { 1: 'one God|unity', 2: 'two|twofold', 3: 'three|threefold|trinity', 4: 'four', 5: 'five', 6: 'six', 7: 'seven|sevenfold', 8: 'eight|eighth', 9: 'nine', 10: 'ten', 12: 'twelve', 15: 'fifteen', 24: 'twenty-four', 40: 'forty', 50: 'fifty' }
const fields: Record<string, Measure<BayDesign>> = {}
for (const s of SECTIONS) for (const c of s.controls) fields[c.key] = c.kind === 'choice' ? { kind: 'choice', label: `${s.name}, ${c.label.toLowerCase()}`, section: s.id, options: c.options }
  : { kind: 'number', label: `${s.name}, ${c.label.toLowerCase()}`, section: s.id, period: [c.range[0], c.range[1]], hard: [clamp(c.key, -far), clamp(c.key, far)], whole: c.kind === 'count', ...(c.kind === 'length' ? { unit: 'pieds', metres: PIED } : c.kind === 'number' && c.unit ? { unit: c.unit } : {}) }
fields.naveBays.about = fields.choirBays.about = fields.transeptBays.about = 'Counted after the bay beside the crossing, which every arm has besides these.'
fields.pierShafts.about = 'The four crossing piers always have 12.'
fields.naveSpan.about = 'From the middle of one pier to the middle of the other.'
fields.kings.about = 'Also sets how close the small blind arches stand lower down.'
fields.vaultHeight.idle = d => (d.scheme === 'free' ? undefined : 'No effect while the square or the triangle rules the height. Set scheme to "free" first.')
fields.rebar.idle = d => ([d.pierCore, d.vaultCore, d.buttressCore, d.towerCore, d.flyerCore].some(c => c === 'concrete') ? undefined : 'No effect while nothing has a concrete core.')
fields.squeeze.idle = d => ([d.pierCore, d.vaultCore, d.buttressCore, d.towerCore, d.flyerCore, d.waveCore].includes('tendons') ? undefined : 'No effect while nothing is held by tendons.')
fields.hiddenSteel.idle = d => (isHidden(d) ? undefined : 'No effect while nothing is hidden in the stone.')
fields.quake.about = 'How hard the rock below may shake, in hundredths of gravity. 0 asks nothing. Look up the place: a quiet land is under 5, and a shaken one 25 or more.'
fields.fireFor.about = 'Minutes that a fire may burn before anything falls. 0 asks nothing.'
fields.lasts.about = 'Years before what is hidden must be opened up. 0 asks nothing.'
for (const k of ['pierCore', 'vaultCore', 'flyerCore', 'buttressCore', 'towerCore']) fields[k].about = 'Unseen. The face is the same stone whatever is chosen. Tendons let the stone itself carry, with nothing cast or clad.'
fields.waveFoot.about = fields.waveTop.about = 'How far the outer wall of each aisle swells outwards between its buttresses. 0 is straight, and below 0 it swells inwards. Any wave is later than High Gothic: serpentine garden walls are of the 1600s, and a wave that differs from foot to top is of the 1900s.'
for (const k of ['waveCount', 'waveCountTop', 'waveSlideFoot', 'waveSlideTop', 'waveBreadth', 'waveBoth', 'waveRest', 'waveCore'] as const) fields[k].idle = d => (d.waveFoot || d.waveTop || d.waveBow ? undefined : 'No effect while both waves and the bow are 0.')
fields.waveSlideFoot.about = fields.waveSlideTop.about = 'Moves the crests along the wall: below 0 towards the crossing, above 0 away from it. Where foot and top differ, the crests lean as they rise.'
fields.waveBoth.about = '0 sends every swell the same way. 100 sends them out and in by turns.'
fields.waveBow.about = 'How far the wall bulges at half its height, over and above its two waves. With any bow the uprights are no longer straight lines.'
fields.shaftDiameter.idle = d => (d.pierShafts ? undefined : 'No effect on a pier without shafts.')

fields.pierTop.about = 'Width of the core under its capital, in hundredths of its width at the foot. 100 is straight. The four crossing piers stay straight.'
fields.flutesFoot.about = fields.flutesTop.about = '0 is plain and round. Where foot and top differ, one set runs out as the other begins.'
fields.fluteDepth.idle = d => (d.flutesFoot || d.flutesTop ? undefined : 'No effect on a pier without flutes.')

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
  judge: w => { const d = { ...w.design, chapels: w.chapels }; return [...judgeChurch(d, w.belfry).checks, ...trials(built(w)).map(t => ({ ...t, part: t.id }))].map(told) },
  facts: w => { const d = built(w), g = derive(d), l = lay(d), t = towersOf(w)[0], all = piers(d, l), M = (v: number) => Number(v.toFixed(2)), made = making(d), felt = senses(d, l); return { baysInNaveWithCrossingBay: d.naveBays + 1, baysInChoirWithCrossingBay: d.choirBays + 1, crossingPierShafts: 12, naveBetweenCoresMetres: M(g.N - g.D), freePiers: all.length, piersRoundChoir: all.filter(p => p[1] < 1 - l.corner && Math.abs(p[0]) < l.g.a + 0.1).length, apseChapels: l.chapels ? l.sides : 0, towerTopMetres: M(t.top), spireTopMetres: M(t.top + t.crown.drum + t.crown.spire), vaultHeightMetres: M(g.H), naveSpanMetres: M(g.N), insideWidthMetres: M(g.total), lengthMetres: M(l.length), vaultToNave: Number((g.H / g.N).toFixed(2)),
    stoneInOneBayM3: Math.round(made.stone), concreteOrSteelInOneBayM3: Math.round(made.core), blocksInOneBay: Math.round(made.blocks), cranedPiecesInOneBay: Math.round(made.pieces), daylightPercent: Number(felt.daylight.toFixed(1)), echoSeconds: Number(felt.echo.toFixed(1)), roofBearsFireMinutes: Math.round(roofBurns(d)), growsWinterToSummerMm: Math.round(movement(d, l.length)), ...(d.quake && d.foundation === 'isolated' ? { bearingsMoveMm: Math.round(pullOf(d, g.H).moves * 1000) } : {}) } },
  models: PRESETS.map(p => ({ id: p.id, name: p.name, about: p.note, patch: Object.fromEntries(Object.entries(p.design).filter(([k]) => k in fields)) })),
  lines: ({ design: d }) => { const g = derive(d), seen = new Set<string>(); return (['section', 'plan'] as const).flatMap(v => guides(d, g, v, 0)).filter(l => !seen.has(l.id) && seen.add(l.id)).map((l): Line<BayDesign> => ({ id: l.id, label: l.name, at: l.size(l.at), unit: 'm', rests: l.snaps.map(s => ({ at: l.size(s.at), label: s.label })), move: at => l.move(l.at + (at - l.size(l.at)) / (l.size(l.at + 1) - l.size(l.at)), true) })) },
  apart: {
    groups: OWNABLE, places, counted: 'Piers and bays are counted from the crossing outwards. The crossing piers are not counted.',
    of: (d, g, p) => readOwn(d.own)[`${g}|${p}`] ?? {}, put: (d, g, p, own) => ({ ...d, own: writeOwn({ ...readOwn(d.own), [`${g}|${p}`]: own as Partial<BayDesign> }) }),
    all: d => Object.entries(readOwn(d.own)).map(([k, own]) => ({ group: k.split('|')[0] as OwnSet, place: k.split('|')[1], own })),
  },
  // What a mason would thicken. The spires and the flèche are shape, so they are left to whoever designs.
  knobs: KNOBS.map(k => ({ ...k, helps: [...k.helps, ...(k.helps.some(h => h === 'pier' || h === 'buttress') ? ['quake'] : [])].map(h => `church.${h}`) })),
  matter: MATTER,
  meanings: ask => {
    const n = Number(ask), word = NUMBERS[n], p = ask.toLowerCase(), part = Object.entries(PARTS).find(([k, v]) => k.toLowerCase() === p || v.toLowerCase() === p)?.[0], one = numberSymbol(n)
    const hits = ask.trim() && Number.isFinite(n) ? [...(one ? [one] : []), ...(word ? SYMBOLS.filter(s => s !== one && new RegExp(`\\b(${word})\\b`, 'i').test(`${s.title} ${s.text}`)) : [])] : part ? symbolsOf(part as SymbolPart) : SYMBOLS.filter(s => speaks(ask, `${s.title} ${s.text} ${s.quote ?? ''} ${s.source}`)).slice(0, 8)
    return hits.map(({ title, text, source, quote, silent }) => ({ title, text, source, ...(quote ? { quote } : {}), ...(silent ? { silent } : {}) }))
  },
})

const bell: Record<string, Measure<BelfryDesign>> = {}
const SAID: Record<BellMeasure, string> = { count: 'Number of bells', largest: 'Mouth of the greatest bell', swing: 'Swing to either side', timber: 'Main timbers', clearance: 'Room round the frame', seat: 'Foot of the frame', slope: 'Slope of the louvres', gap: 'From one louvre to the next', brace: 'Braces against main timbers', post: 'Posts against main timbers', headroom: 'Room over the swing', board: 'Depth of a louvre', boardThick: 'Thickness of a louvre', recess: 'Louvres set back', tall: 'Height of the bells against the usual', rules: 'Raised rules on a bell' } as Record<BellMeasure, string>
for (const k of Object.keys(BELLS) as BellMeasure[]) if (SAID[k]) bell[k] = { kind: 'number', label: SAID[k], section: 'bells', period: [BELLS[k][0], BELLS[k][1]], hard: [clampBelfry(k, -far), clampBelfry(k, far)], whole: BELLS[k][2] === 1 && clampBelfry(k, 1.4) === 1, ...(['largest', 'timber', 'clearance', 'gap', 'headroom', 'board', 'boardThick', 'recess'].includes(k) ? { unit: 'm' } : k === 'swing' || k === 'slope' ? { unit: '°' } : {}) }
const STAGE: Record<StageMeasure, string> = { rows: 'Rows of openings', openWide: 'Openings, share of the face', openTall: 'Openings, share of the storey', sharp: 'Sharpness of their arches', lights: 'Lights in an opening', foils: 'Foils over the lights', bars: 'Weight of the bars', rolls: 'Mouldings round an opening', hoodTall: 'Height of the hood', buttress: 'Corner buttresses stand out', parapetHigh: 'Height of the parapet', cornerTall: 'Height of the corner pinnacles', lantern: 'Lantern under the spire, share of its height', spireWide: 'Width of the spire', spireShare: 'Spire against the height set for both', lucarnes: 'Rows of gabled windows on the spire' }
for (const k of Object.keys(STAGE) as StageMeasure[]) bell[k] = { kind: 'number', label: STAGE[k], section: 'tower', period: [STAGE_RANGE[k][0], STAGE_RANGE[k][1]], hard: STAGE_HARD[k], whole: clampStage(k, 1.4) === 1 && STAGE_RANGE[k][2] === 1, ...(k === 'parapetHigh' ? { unit: 'm' } : {}) }
for (const [k, c] of Object.entries(CHOICES)) if (k in BELFRY_DEFAULT && typeof BELFRY_DEFAULT[k as keyof BelfryDesign] === 'string') bell[k] = { kind: 'choice', label: c.label, about: c.why, section: k in STAGE_CHOICES ? 'tower' : 'bells', options: c.options.map(o => ({ value: o.value, label: o.name, about: o.text })) }
export const belfry = defineTool<Work, BelfryDesign>({
  name: 'belfry', title: 'Bells, their frame, and the heads of the towers', about: `${STEPS.find(s => s.id === 'bells')?.intro ?? 'The ring of bells.'} Lengths are metres.`,
  measures: createMeasures(bell, BELFRY_DEFAULT), get: w => w.belfry, put: (w, belfry) => ({ ...w, belfry }),
  judge: w => analyseBelfry(w.belfry, towersOf(w)).checks.map(told),
  facts: w => { const a = analyseBelfry(w.belfry, towersOf(w)); return { bronzeKg: Math.round(a.bronze), soundLetOut: Number(a.open.toFixed(2)) } },
  apart: {
    groups: { tower: Object.keys(STAGE_DEFAULT) }, places: () => ['north'], counted: 'The north tower can differ from the south. What is set for the belfry itself is the south tower, and the north where it has nothing of its own.',
    of: d => d.north as Record<string, unknown>, put: (d, _g, _p, own) => ({ ...d, north: own }), all: d => (Object.keys(d.north).length ? [{ group: 'tower', place: 'north', own: d.north as Record<string, unknown> }] : []),
  },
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

const size = (k: 'each' | 'pitch' | 'middle' | 'side', label: string, about?: string): Measure<SeatingDesign> => ({ kind: 'number', label, period: [SEATS[k][0], SEATS[k][1]], unit: 'm', ...(about ? { about } : {}) })
const seated = (w: Work) => seat(w.seating, built(w), lay(built(w)))
export const seating = defineTool<Work, SeatingDesign>({
  name: 'seating', title: 'Where the people and the clergy sit', about: 'How many the church holds, what they see of the altar, and the ways between them. Lengths are metres.',
  measures: createMeasures<SeatingDesign>({
    people: { kind: 'choice', label: 'How the people take their places', options: [{ value: 'open', label: 'Standing and kneeling on the open floor, as the period had it' }, { value: 'benches', label: 'Oak benches, later than the period in France' }, { value: 'chairs', label: 'Rush chairs, later than the period' }] },
    ...Object.fromEntries(([['ledge', 'Stone bench along the aisle walls'], ['arms', 'Places in the arms of the cross'], ['crossing', 'Places under the crossing'], ['aisles', 'Places in the aisles'], ['kneel', 'Boards to kneel on'], ['sedilia', 'Three seats for the ministers, south of the altar'], ['throne', 'The bishop’s seat, north of the altar']] as const).map(([k, label]) => [k, { kind: 'choice', label, options: yes }])),
    maze: { kind: 'choice', label: 'The labyrinth', options: [{ value: 'clear', label: 'Kept clear' }, { value: 'covered', label: 'Under the seats' }] },
    middle: size('middle', 'Way down the middle'), side: size('side', 'Ways beside the piers'), pitch: size('pitch', 'From the back of one row to the back of the next'), each: size('each', 'Width for each person'),
    cross: { kind: 'number', label: 'Bays from one cross way to the next', period: [SEATS.cross[0], SEATS.cross[1]], whole: true },
  }, SEATING_DEFAULT), get: w => w.seating, put: (w, s) => ({ ...w, seating: s }),
  judge: w => checkSeats(w.seating, seated(w), w.design).map((f): Finding => ({ id: f.id, label: f.label, grade: f.state, why: f.say, ...(f.fix ? { fix: f.fix.label } : {}) })),
  facts: w => { const q = seated(w); return { holds: q.all, seats: q.seats, standing: q.standing, onTheStoneBench: q.ledge, wheelchairs: q.wheels, singersInTheChoir: q.stalls, clergy: q.clergy, seatsThatSeeTheAltar: q.sees, furthestSeatMetres: Math.round(q.furthest), seatsGivenUpForTheLabyrinth: q.maze } },
})

const long = (k: Size, label: string, about?: string): Measure<SanctuaryDesign> => ({ kind: 'number', label, period: [ALTAR[k][0], ALTAR[k][1]], ...(k === 'columns' || k === 'lamps' ? { whole: true } : { unit: 'm' }), ...(about ? { about } : {}) })
const among = (label: string, ...options: [value: string, label: string][]): Measure<SanctuaryDesign> => ({ kind: 'choice', label, options: options.map(([value, label]) => ({ value, label })) })
const laid = (w: Work) => { const d = built(w); return { d, q: arrange(w.sanctuary, d, lay(d)) } }
export const sanctuary = defineTool<Work, SanctuaryDesign>({
  name: 'sanctuary', title: 'The altar and everything round it', about: 'The altar, its steps, what honours it, where the Sacrament is kept, and what the ministers need. Lengths are metres. The number of steps and of candles is set with the tool church, as altarSteps and altarCandles.',
  measures: createMeasures<SanctuaryDesign>({
    form: among('Shape of the altar', ['block', 'Plain and solid'], ['arches', 'Solid, with saints under arches'], ['columns', 'A table on columns']), stone: among('Stone', ['limestone', 'Limestone'], ['marble', 'White marble'], ['dark', 'Dark marble']), front: among('Its front', ['bare', 'Bare stone'], ['cloth', 'A cloth of the day’s colour'], ['gold', 'A plate of beaten gold']),
    colour: among('Colour of the day', ['white', 'White: Christmas, Easter, Our Lady'], ['red', 'Red: Pentecost, Apostles, martyrs'], ['green', 'Green: ordinary Sundays'], ['violet', 'Violet: Advent and Lent'], ['black', 'Black: the dead, Good Friday'], ['gold', 'Cloth of gold: the greatest feasts']),
    wide: long('wide', 'Width'), deep: long('deep', 'Depth'), high: long('high', 'Height'), slab: long('slab', 'Thickness of the table'), columns: long('columns', 'Columns in front, where it stands on columns'), forward: long('forward', 'Distance west of the apse'),
    before: long('before', 'Top step before the altar', 'At least 1.07, to kneel on.'), beside: long('beside', 'Top step at its ends'), back: long('back', 'Top step behind it'), tread: long('tread', 'Depth of a step'), rise: long('rise', 'Height of a step'),
    over: among('Over the altar', ['none', 'Nothing'], ['curtains', 'Curtains between columns with angels'], ['ciborium', 'A stone canopy on four pillars']), overHigh: long('overHigh', 'Height of the columns, or of the canopy to its eaves'), behind: among('Behind the altar', ['none', 'Nothing, so that the apse is seen'], ['retable', 'A low retable of gilded arches'], ['winged', 'A painted altarpiece with wings, later than the period'], ['dossal', 'A hanging cloth']), backHigh: long('backHigh', 'Height of what is behind it'),
    cross: among('The cross', ['altar', 'On the altar'], ['rod', 'On a rod behind it'], ['hung', 'Hung over it']), crossHigh: long('crossHigh', 'Height of the cross'), lights: among('The candles', ['altar', 'On the altar'], ['floor', 'On tall sticks beside it']), standards: { kind: 'choice', label: 'Two great candles at the foot of the steps', options: yes },
    sacrament: among('Where the Blessed Sacrament is kept', ['hung', 'Above the altar in a dove, the way of the period'], ['tabernacle', 'In a tabernacle on the altar, later'], ['tower', 'In a tower of stone to the north, later'], ['chapel', 'In the chapel behind the apse']), towerHigh: long('towerHigh', 'Height of the tower'), lamps: long('lamps', 'Lamps before the Sacrament', 'An uneven number.'),
    relics: among('The relics', ['sealed', 'Sealed in the stone'], ['seen', 'Seen under the table'], ['raised', 'In a shrine raised behind the altar']), credence: { kind: 'choice', label: 'Side table for the bread and wine', options: yes }, piscina: { kind: 'choice', label: 'Basin that drains into the ground', options: yes },
    ambo: among('Ambo', ['none', 'None'], ['one', 'One, to the north'], ['two', 'One for the Gospel and one for the Epistle']), rail: among('Rail', ['none', 'None'], ['brass', 'Brass'], ['stone', 'Marble, where the people kneel, later than the period']), paving: among('Its floor', ['church', 'As the rest of the church'], ['tiles', 'Glazed tiles'], ['rounds', 'Rounds of coloured marble']),
    lent: { kind: 'choice', label: 'The veil of Lent before the altar', options: yes }, people: { kind: 'choice', label: 'An altar for the people in the nave', options: yes },
  }, SANCTUARY_DEFAULT), get: w => w.sanctuary, put: (w, s) => ({ ...w, sanctuary: s }),
  models: SCHEMES.map(x => ({ id: x.id, name: x.name, about: `${x.note}${x.later ? ` ${x.later}` : ''} It asks for altarSteps ${x.church.altarSteps} and altarCandles ${x.church.altarCandles} in the tool church.`, patch: { ...x.design } })),
  judge: w => { const { d, q } = laid(w); return checkSanctuary(w.sanctuary, q, d).map((f): Finding => ({ id: f.id, label: f.label, grade: f.state, why: f.say, ...(f.fix ? { fix: f.fix.label } : {}) })) },
  facts: w => { const { d, q } = laid(w), s = stoneOf(w.sanctuary); return { follows: schemeOf(w.sanctuary, d.altarSteps, d.altarCandles)?.id ?? 'its own', tableOverTheNaveMetres: Number((q.up + q.table).toFixed(2)), floorBeforeTheStepsMetres: Number(q.floor.toFixed(2)), stoneTonnes: Number((s.all / 1000).toFixed(1)), laterThanThePeriod: later(w.sanctuary).join(' ') } },
})

export { begin, built, towersOf, type Work }
/** Every tool on one church, what the whole already teaches, and how it is met on foot. */
export const openChurch = (start: Work = begin()) => { const shop = createWorkshop<Work>({ tools: [church, belfry, chapels, glass, saints, mosaic, tracery, story, seating, sanctuary, labyrinth], start }); return { ...shop, teaches: () => teaches(shop.now()), walk: (at?: string) => walk(shop.now(), at) } }
