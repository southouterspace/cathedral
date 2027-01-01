import { touchOf } from './action'
import { furnish } from './inside'
import type { BayDesign } from '../model/params'
import { lay, type Plan } from '../model/plan'
import { clampOrgan, temperOf, type OrganDesign } from './design'
import { hidden, layoutOrgan, settle, weightOf, type OrganLayout } from './layout'
import { demand, reckon, settings, supply, type Reckoning } from './pipes'
import { KINDS, SMALLEST, stopName } from './stops'
import { thirdOff } from './tuning'

export type Grade = 'stands' | 'risk' | 'fails'
export interface Fix { say: string; organ: OrganDesign }
export interface Finding { id: string; label: string; status: Grade; text: string; fixes: Fix[] }
export interface OrganCheck { layout: OrganLayout; sum: Reckoning; weight: number; findings: Finding[]; status: Grade }

const m = (v: number) => `${v.toFixed(1)} m`, spread = (o: OrganDesign, f: (s: OrganDesign['divisions'][number]['stops'][number]) => OrganDesign['divisions'][number]['stops'][number]) => ({ ...o, divisions: o.divisions.map(d => ({ ...d, stops: d.stops.map(f) })) })

/** Looks an organ over as its builder would: whether it fits, has wind, speaks, and stands well in the church. */
export function checkOrgan(o: OrganDesign, d: BayDesign, l: Plan = lay(d)): OrganCheck {
  const layout = layoutOrgan(o, d, l), sum = reckon(o), weight = weightOf(o, layout), out: Finding[] = []
  const add = (id: string, label: string, status: Grade, text: string, fixes: Fix[] = []) => out.push({ id, label, status, text, fixes: status === 'stands' ? [] : fixes })
  const { main, room } = layout, fits = () => { const t = settle(o, d, l); return [{ say: `Take ${t.case.towers} towers and a front of ${t.case.front} feet`, organ: t }] }

  const wide = main.width / room.wide, high = main.crowned / room.high
  add('width', 'Room across', wide > 1 ? 'fails' : wide > 0.96 ? 'risk' : 'stands', `The case is ${m(main.width)} wide, and there is room for ${m(room.wide)}.`, fits())
  add('height', 'Room above', high > 1 ? 'fails' : high > 0.95 ? 'risk' : 'stands', `It rises ${m(main.crowned)}, and the vault leaves ${m(room.high)}.`, fits())
  const gone = hidden(layout)
  if (layout.rose) {
    const low = { ...o, case: { ...o.case, middle: 'low' as const } }, better = hidden(layoutOrgan(low, d, l)), smaller = [24, 16, 12, 8].filter(f => f < o.case.front).map(f => ({ ...low, case: { ...low.case, front: f } })).find(t => hidden(layoutOrgan(t, d, l)) < 0.12), fixes: Fix[] = []
    if (o.case.middle === 'high' && better < gone - 0.05) fixes.push({ say: `Let the middle tower be the lowest, to hide ${Math.round(better * 100)}%`, organ: low })
    if (smaller) fixes.push({ say: `Lower the front to ${smaller.case.front} feet as well`, organ: smaller })
    add('rose', 'The west rose', gone > 0.35 ? 'fails' : gone > 0.12 ? 'risk' : 'stands', gone < 0.01 ? 'The whole rose is seen above the case.' : `From the nave the case hides ${Math.round(gone * 100)}% of the rose, and its evening light.`, fixes)
  }

  const need = demand(o), give = supply(o), short = need / Math.max(1, give), more = clampOrgan('bellows', Math.ceil((o.bellows * short) / 0.85))
  add('wind', 'Wind', short > 1.15 ? 'fails' : short > 0.92 ? 'risk' : 'stands', `Full organ asks for ${Math.round(need)} litres a second. The bellows give ${Math.round(give)}.${short > 0.92 ? ' Great chords would sag and go sour.' : ''}`,
    [{ say: `Lay ${more} bellows`, organ: { ...o, bellows: more } }, ...(o.bellowsArea < 4 ? [{ say: 'Make each bellows larger', organ: { ...o, bellowsArea: clampOrgan('bellowsArea', Math.min(6, Math.ceil(((o.bellowsArea * short) / 0.85) * 10) / 10)) } }] : [])])

  const all = o.divisions.flatMap(q => q.stops.map(s => ({ q, s, k: KINDS[s.kind], v: settings(s) }))), flues = all.filter(x => x.k.family !== 'reed'), wild = flues.filter(x => x.v.voice > 2.8), dull = flues.filter(x => x.v.voice < 0.95)
  add('speech', 'Speech', wild.length ? 'fails' : dull.length ? 'risk' : 'stands', wild.length ? `${wild.map(x => x.s.name).join(', ')}: with an Ising number near 3 the pipes jump to their octave.` : dull.length ? `${dull.map(x => x.s.name).join(', ')}: cut so high, the pipes are slow and dull.` : 'Every flue pipe is cut to speak promptly, with Ising numbers between 1 and 2.8.',
    [{ say: 'Voice them again as is usual for their kind', organ: spread(o, s => { const x = flues.find(q => q.s === s); if (!x || (x.v.voice <= 2.8 && x.v.voice >= 0.95)) return s; const { voice: _, ...rest } = s; return rest }) }])

  // A chorus stands on its deepest principal. Without the octaves between, a mixture floats loose above it.
  for (const q of o.divisions) {
    if (q.id === 'pedal' || !q.stops.length) continue
    const has = (f: number) => q.stops.some(s => (KINDS[s.kind].family === 'principal' || KINDS[s.kind].family === 'flute') && Math.abs(s.feet - f) < 0.02), mix = q.stops.some(s => s.kind === 'mixture' || s.kind === 'cymbale')
    if (mix && !(has(8) && has(4) && has(2))) add(`chorus-${q.id}`, `Chorus of the ${q.name}`, 'risk', `Its mixture has no ${[8, 4, 2].filter(f => !has(f)).join('- or ')}-foot stop beneath it to join to.`,
      [{ say: 'Add what is missing', organ: { ...o, divisions: o.divisions.map(x => (x === q ? { ...x, stops: [...[8, 4, 2].filter(f => !has(f)).map(f => ({ id: `principal-${q.id}${f}`, kind: 'principal' as const, name: f === 8 ? 'Principal' : 'Octave', feet: f })), ...x.stops] } : x)) } }])
  }
  const third = Math.max(...[0, 5, 7, 2].map(k => thirdOff(temperOf(o), k)))
  if (all.some(x => x.s.kind === 'cornet' || x.s.kind === 'tierce' || x.s.kind === 'sesquialtera')) add('thirds', 'Thirds in the pipes', third > 18 ? 'risk' : 'stands', third > 18 ? `The tierces are tuned pure, but on the keys the common thirds are ${third.toFixed(0)} cents wide, so full chords growl against them.` : `The tierces agree with the thirds on the keys, to ${third.toFixed(0)} cents in the common keys.`, [{ say: 'Tune in meantone', organ: { ...o, temper: 'meantone', own: undefined } }, { say: 'Tune after Vallotti', organ: { ...o, temper: 'vallotti', own: undefined } }])

  const stand = furnish(o, main, !!layout.back), lack = stand.deep - main.depth, tight = Math.max(lack, stand.over), could = Math.ceil(stand.deep * 10) / 10
  add('inside', 'Room inside', lack > 0.9 || stand.over > 0.5 ? 'fails' : tight > 0.05 ? 'risk' : 'stands', `The chests, and the boards between them for the tuner, want a case ${m(stand.deep)} deep. It is ${m(main.depth)}.${stand.over > 0.05 ? ` The longest row is ${m(stand.over)} too wide.` : ''}`,
    lack > 0.05 && could <= room.deep ? [{ say: `Make the case ${could.toFixed(1)} m deep`, organ: { ...o, case: { ...o.case, deep: could } } }] : [])
  if (stand.reach > main.height + 0.5) add('headroom', 'Headroom', stand.reach > room.high ? 'fails' : 'risk', `The pipes inside reach ${m(stand.reach)}, and the front is ${m(main.height)} high, so they would be seen over it.`)

  const keys = touchOf(o).filter(t => t.division.id !== 'pedal' && t.pallets.length).map(t => ({ t, one: t.at(60), all: t.coupled(60) })), hard = keys.reduce<(typeof keys)[number] | null>((b, k) => (!b || k.all > b.all ? k : b), null), block = o.divisions.some(q => q.stops.some(s => s.kind === 'blockwerk'))
  if (hard) { const heavy = hard.one > 260 || hard.all > 500; add('touch', 'Weight of the keys', heavy && !block ? 'risk' : 'stands', `At middle C the ${hard.t.division.name} takes about ${Math.round(hard.one / 5) * 5} grams to break${hard.all > hard.one ? `, and ${Math.round(hard.all / 5) * 5} with everything coupled to it` : ''}.${block && heavy ? ' A block organ was played by the whole hand.' : heavy ? ' Fast music would tire the hand.' : ''}`,
    [...(hard.all > 500 || hard.one > 260 ? [{ say: 'Fit a lever action, as from 1839', organ: { ...o, action: 'lever' as const } }] : [])]) }
  const tiny = all.filter(x => x.s.breaks?.some((b, i, a) => { const end = Math.min(x.q.to, (a[i + 1]?.key ?? 128) - 1); return end >= b.key && b.feet.some(f => f / 2 ** ((end - 36) / 12) < SMALLEST * 0.9) }))
  if (tiny.length) add('tiny', 'Smallest pipes', 'risk', `${tiny.map(x => stopName(x.s)).join(', ')}: some pipes would be shorter than ${Math.round(SMALLEST * 304.8)} mm of speaking length, too small to make or to tune. Break back sooner.`)

  const depth = main.depth, hold = o.place === 'nest' ? weight > 6000 : false
  add('weight', 'Weight', hold ? 'risk' : 'stands', `About ${(weight / 1000).toFixed(1)} tonnes with its case${o.place === 'nest' ? ', all carried by the wall it hangs on' : `, standing over ${(depth * main.width).toFixed(0)} square metres`}.${hold ? ' That is a great deal for one bay of wall.' : ''}`, [{ say: 'Move it to a gallery at the west end', organ: { ...o, place: 'west' } }])
  const worst = { stands: 0, risk: 1, fails: 2 }
  return { layout, sum, weight, findings: out, status: out.reduce<Grade>((a, f) => (worst[f.status] > worst[a] ? f.status : a), 'stands') }
}
