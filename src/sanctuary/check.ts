import type { BayDesign } from '../model/params'
import type { SanctuaryDesign } from './design'
import { forwardFor, legsOf, wants, type Sanctuary } from './layout'

export type Need = 'room' | 'steps' | 'priest' | 'round' | 'ministers' | 'table' | 'slab' | 'over' | 'cross' | 'candles' | 'sacrament' | 'lamps' | 'sight'
/** What a fix changes: the sanctuary, and what the church itself holds. */
export interface Finding { id: Need; label: string; state: 'stands' | 'risk' | 'fails'; say: string; fix?: { label: string; patch: Partial<SanctuaryDesign>; church?: Partial<BayDesign> } }

/** Three feet six inches before the altar and one foot at its ends, steps about a foot broad and six inches high: Catholic Encyclopedia, “Altar Steps”. */
export const ASKED = { before: 1.07, beside: 0.3, tread: 0.3, rise: 0.15 }
/** Our own measures, not from a book: to walk past with a censer, and how many times over a slab should bear its load. */
const PASS = 0.8, MARGIN = 5
/** The least a slab must bear in bending before it may be sold as building stone, in MPa: ASTM C503 for marble and C568 for limestone. */
const BENDS = { marble: 6.9, dark: 6.9, limestone: 3.45 }, HEAVY = { marble: 2700, dark: 2700, limestone: 2300 }
const M = (v: number) => `${v.toFixed(2)} m`, and = (v: string[]) => (v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} and ${v[v.length - 1]}`)

/** What the stone of the altar weighs, and how many times over its table would bear its own weight with two people leaning on the middle of it. */
export function stoneOf(s: SanctuaryDesign) {
  const rho = HEAVY[s.stone], table = s.wide * s.deep * s.slab * rho, body = s.form === 'columns' ? legsOf(s).length * 2 * Math.PI * 0.075 ** 2 * (s.high - s.slab) * 2300 : (s.wide - 0.24) * (s.deep - 0.2) * (s.high - s.slab) * 2300
  if (s.form !== 'columns') return { table, all: table + body, margin: Infinity }
  const legs = legsOf(s), span = legs[1] - legs[0], load = s.deep * s.slab * rho * 9.81, bend = (load * span ** 2) / 8 + (1600 * span) / 4
  return { table, all: table + body, margin: BENDS[s.stone] / ((6 * bend) / (s.deep * s.slab ** 2) / 1e6) }
}

/** What the Mass asks of the place, and the stone of its makers, with the way to mend whatever falls short. */
export function checkSanctuary(s: SanctuaryDesign, q: Sanctuary, d: BayDesign): Finding[] {
  const out: Finding[] = [], add = (id: Need, label: string, ok: boolean | 'risk', say: string, other: string, fix?: Finding['fix']) => out.push({ id, label, state: ok === true ? 'stands' : ok === 'risk' ? 'risk' : 'fails', say: ok === true ? say : other, ...(ok === true || !fix ? {} : { fix }) })
  const p = q.place, hit = q.things.filter(t => t.meets.length), n = p.n
  // ---- Room for all of it
  const worst = hit.find(t => t.id === 'steps') ?? hit[0], off: Partial<SanctuaryDesign> = worst ? ({ shrine: { relics: 'sealed' }, tower: { sacrament: 'hung' }, credence: { credence: 'no' }, piscina: { piscina: 'no' }, ambo: { ambo: 'none' }, ambo2: { ambo: 'one' }, people: { people: 'no' }, people2: { people: 'no' } } as Partial<Record<string, Partial<SanctuaryDesign>>>)[worst.id] ?? {} : {}
  const east = forwardFor(s, q), need = wants(s)
  add('room', 'Room for everything', hit.length ? false : q.floor < 0 ? false : true, 'Nothing stands in the way of anything else.', worst ? `${worst.name} ${worst.id === 'steps' ? 'run' : 'runs'} into ${and(worst.meets)}.` : `The steps reach ${M(-q.floor)} past the end of the choir.`, q.floor < wants(s) && east < s.forward && (!worst || /^(steps|ambo|rail)/.test(worst.id)) ? { label: 'Move the altar east', patch: { forward: east } } : worst && Object.keys(off).length ? { label: 'Leave it out', patch: off } : worst?.meets.some(m => m.includes('ambo')) ? { label: 'Leave out the ambo', patch: { ambo: 'none' } } : worst?.id === 'steps' && worst.meets.some(m => /wall|pier/.test(m)) ? { label: 'Move the altar west', patch: { forward: s.forward + 1 } } : undefined)
  // ---- The steps
  add('steps', 'Steps', n < 1 ? 'risk' : n % 2 === 0 ? 'risk' : s.tread < 0.28 || s.rise > 0.19 ? 'risk' : true, `${n === 1 ? 'One step' : `${n} steps`}, an uneven number as the custom is.`, n < 1 ? 'The altar stands on the floor. At least one step has been usual since the fourth century.' : n % 2 === 0 ? `${n} is an even number. The custom is three, five or seven, counting the top one.` : 'They are steep for a priest who carries the vessels and cannot see his feet.', n < 1 || n % 2 === 0 ? { label: `Make it ${n + 1}`, patch: {}, church: { altarSteps: n + 1 } } : { label: 'Ease them', patch: { tread: Math.max(s.tread, ASKED.tread), rise: Math.min(s.rise, ASKED.rise) } })
  add('priest', 'Where the priest stands', s.before < 0.8 ? false : s.before < ASKED.before - 1e-6 || s.beside < ASKED.beside - 1e-6 ? 'risk' : true, `${M(s.before)} deep before the altar, enough to kneel on.`, s.before < ASKED.before - 1e-6 ? `${M(s.before)} is too short to kneel on. ${M(ASKED.before)} is asked.` : `Only ${M(s.beside)} beside the altar, where ${M(ASKED.beside)} is asked.`, { label: 'Make room', patch: { before: Math.max(s.before, 1.1), beside: Math.max(s.beside, ASKED.beside) } })
  const way = Math.min(s.back, 9), round = Math.max(q.round, 0)
  add('round', 'The way round it', way < 0.45 && round < PASS ? false : way < 0.6 && round < PASS ? 'risk' : round < PASS && way < PASS ? 'risk' : true, 'It stands free, so that it can be blessed and censed from every side.', 'It is too near what stands behind it to be walked round, as a high altar must be when it is consecrated.', { label: 'Widen the back', patch: { back: 0.9, forward: Math.min(9, s.forward + 0.5) } })
  add('ministers', 'Floor before the steps', q.floor >= need - 1e-6 ? true : 'risk', `${M(q.floor)} to the end of the choir.`, `${M(Math.max(0, q.floor))} is short for the ministers to stand in a line and turn. ${M(need)} or more is kinder.`, east < s.forward ? { label: 'Move the altar east', patch: { forward: east } } : undefined)
  // ---- The table
  add('table', 'Height of the table', s.high >= 0.93 && s.high <= 1.08 ? true : 'risk', `${M(s.high)}, for a man who stands at it.`, s.high < 0.93 ? 'Low for someone who stands and bows over it.' : 'High for someone who must raise his hands over the vessels.', { label: 'Make it 1.00 m', patch: { high: 1 } })
  const st = stoneOf(s)
  if (s.form === 'columns') add('slab', 'Strength of the table', st.margin >= MARGIN ? true : st.margin >= 2 ? 'risk' : false, `The slab would bear ${st.margin > 50 ? 'more than 50' : st.margin.toFixed(0)} times what it carries.`, `The slab would bear only ${st.margin.toFixed(1)} times what it carries. Stone breaks without warning, so ${MARGIN} times is wanted.`, s.slab < 0.2 ? { label: 'Thicken it to 20 cm', patch: { slab: 0.2 } } : { label: 'Add a column', patch: { columns: Math.min(7, s.columns + 1) } })
  // ---- Over it and on it
  if (s.over === 'ciborium') { const clear = p.half - 0.26 - 0.16 - s.wide / 2, low = s.overHigh < 3.6; add('over', 'The canopy', clear < 0.3 || low ? 'risk' : true, 'It covers the altar and the step where the priest stands.', low ? 'Its arches are low for a cross and candles.' : 'Its pillars stand against the ends of the altar.', low ? { label: 'Raise it', patch: { overHigh: 5 } } : { label: 'Move them out', patch: { beside: 0.9 } }) }
  else if (s.over === 'curtains' && s.behind !== 'none' && s.backHigh + s.high > s.overHigh) add('over', 'The curtains', 'risk', '', 'What rises behind the altar stands over the rods of the curtains.', { label: 'Raise the columns', patch: { overHigh: Math.ceil((s.backHigh + s.high + 0.2) * 10) / 10 } })
  const candles = Math.round(d.altarCandles), top = s.crossHigh + (s.cross === 'rod' ? 1.6 : 0.15)
  add('cross', 'The cross', s.cross !== 'altar' ? true : top < 0.55 || (s.behind !== 'none' && s.backHigh > 1.6 && s.crossHigh < 0.5) ? 'risk' : true, s.cross === 'hung' ? 'It hangs over the altar, in sight of all.' : s.cross === 'rod' ? 'It rises on a rod behind the altar, as at Chartres.' : 'It stands in the middle, between the candles.', 'It is small to be seen from the nave.', { label: 'Make it taller', patch: { crossHigh: 0.9 } })
  add('candles', 'Candles', candles < 2 ? 'risk' : candles % 2 && s.sacrament !== 'tabernacle' ? 'risk' : candles > 2 && s.lights === 'altar' && s.wide < 1.3 + candles * 0.16 ? 'risk' : true, `${candles}, half on either side of the cross.`, candles < 2 ? 'Two at the least are lit for Mass.' : candles % 2 ? `${candles} cannot be shared between the two sides of the cross.` : 'They crowd the table.', candles < 2 || candles % 2 ? { label: `Make it ${Math.max(2, candles + (candles % 2))}`, patch: {}, church: { altarCandles: Math.max(2, candles + (candles % 2)) } } : { label: 'Stand them on the floor', patch: { lights: 'floor' } })
  const kept = s.sacrament, chapel = kept === 'chapel' && d.chapelDepth <= 0.05
  add('sacrament', 'The Blessed Sacrament', chapel ? 'risk' : kept === 'hung' && s.behind === 'winged' && s.backHigh > 2 ? 'risk' : true, kept === 'hung' ? 'It hangs over the altar in a pyx, in the one place all eyes go to.' : kept === 'tabernacle' ? 'It is kept in the middle of the altar, behind a locked door.' : kept === 'tower' ? 'It is kept in a tower of its own, on the north side.' : 'It is kept in the chapel on the axis, behind the altar, where people can pray in quiet.', chapel ? 'This church has no chapel behind the apse to keep it in.' : 'The altarpiece stands where the pyx hangs.', chapel ? { label: 'Hang it over the altar', patch: { sacrament: 'hung' } } : { label: 'Keep it in a tower', patch: { sacrament: 'tower' } })
  add('lamps', 'The lamp', s.lamps % 2 ? true : 'risk', s.lamps === 1 ? 'One burns day and night before the Sacrament.' : `${s.lamps} burn, an uneven number as the custom is.`, `${s.lamps} is an even number, and the custom is an uneven one.`, { label: `Hang ${s.lamps + 1}`, patch: { lamps: Math.min(7, s.lamps + 1) } })
  // ---- What the people see
  const shut = d.choirScreen === 'screen'
  add('sight', 'What the people see', shut && s.people === 'no' ? 'risk' : true, s.lent === 'yes' ? 'The veil hides the altar until the end of Lent, as it was meant to.' : shut ? 'They have an altar of their own before the screen.' : `The table stands ${M(q.up + q.table)} over the floor of the nave.`, 'The stone screen hides the altar from the nave, and there is none on the people’s side.', { label: 'Give them an altar', patch: { people: 'yes' } })
  return out
}
/** Anything out of its period is said quietly, and never stands in the way. Each note leans on a source in sources.md. */
export function later(s: SanctuaryDesign): string[] {
  return [
    s.sacrament === 'tabernacle' && 'Tabernacles fixed on the altar spread from the sixteenth century.', s.sacrament === 'tower' && 'Towers for the Sacrament are of the late Middle Ages. The one at Nuremberg is 18.7 m high.', s.behind === 'winged' && 'Altarpieces of wood with wings belong to the fourteenth century and after.',
    s.over === 'ciborium' && 'In France the canopy on pillars went out of use by the middle of the thirteenth century. Rome kept it.', s.rail === 'stone' && 'The rail where people kneel for Communion came from Italy in the sixteenth century.', s.ambo !== 'none' && 'Ambos were greatest in the twelfth century, and pulpits took their place in the fourteenth. Today’s Missal asks for one again.',
  ].filter((x): x is string => !!x)
}
