import { analyseBelfry, type BelfryAnalysis, type BelfryCheck } from './analyse'
import { BELFRY_DEFAULT, type BelfryDesign, type Tower } from './design'
import { castRing } from './ring'

export type StepId = 'bells' | 'hanging' | 'frame' | 'louvres'
export type ChoiceKey = 'place' | 'tuning' | 'rib' | 'hanging' | 'axis' | 'frame' | 'bracing' | 'covering'
export interface Option { value: string; name: string; /** What it is and what it does, in a line. */ text: string; /** Set when the choice belongs to another time or place. */ apart?: string }
export interface Choice { key: ChoiceKey; label: string; why: string; options: Option[] }

export const STEPS: { id: StepId; name: string; intro: string }[] = [
  { id: 'bells', name: 'Bells', intro: 'Start from what the church needs to say. Then choose how deep the greatest bell speaks, because its size decides the frame, the tower and the note.' },
  { id: 'hanging', name: 'Hanging', intro: 'A bell that swings is louder and more alive, and it pulls sideways on the tower with every stroke. A bell that hangs still pulls on nothing.' },
  { id: 'frame', name: 'Frame', intro: 'The bells hang in a house of oak inside the tower. Its work is to take the swing into itself, so that the stone never feels a blow.' },
  { id: 'louvres', name: 'Louvres', intro: 'Sloping boards fill the openings. They keep rain off the oak and throw the sound down to the town.' },
]

export const CHOICES: Record<ChoiceKey, Choice> = {
  place: { key: 'place', label: 'Which tower', why: 'Sharing the bells spreads their weight and pull.', options: [
    { value: 'both', name: 'Both towers', text: 'The greatest hang south and the rest north, as at Notre-Dame in Paris.' },
    { value: 'south', name: 'South tower', text: 'All together, so one tower takes all the pull.' },
    { value: 'north', name: 'North tower', text: 'All together, so one tower takes all the pull.' },
  ] },
  tuning: { key: 'tuning', label: 'Tuned to', why: 'The greatest bell gives the first note, and the others rise from it.', options: [
    { value: 'chant', name: 'The Te Deum', text: 'The three greatest sound the opening notes of the great hymn of thanks.' },
    { value: 'scale', name: 'A major scale', text: 'Step by step, as the bells of Notre-Dame are tuned today.', apart: 'Medieval bells were not tuned this exactly.' },
    { value: 'chord', name: 'A bright chord', text: 'Wide steps that ring as one chord, glad and open.', apart: 'A modern founder’s choice.' },
    { value: 'own', name: 'Bell by bell', text: 'Set the width of each bell yourself.' },
  ] },
  rib: { key: 'rib', label: 'Cast', why: 'Thicker bronze sounds higher and fuller for its width, and weighs more.', options: [
    { value: 'light', name: 'Light', text: 'Least bronze, and the lowest note for its width.' },
    { value: 'medium', name: 'Medium', text: 'Between the two.' },
    { value: 'heavy', name: 'Heavy', text: 'As thick as the bells of Notre-Dame.' },
  ] },
  hanging: { key: 'hanging', label: 'How they hang', why: 'This decides the pull on the tower more than anything else does.', options: [
    { value: 'swing', name: 'Swinging free', text: 'The voice opens and closes as the mouth turns. It pulls hard on frame and tower.' },
    { value: 'balanced', name: 'Swinging, balanced', text: 'A heavy yoke above the axle balances the bell. It turns slowly and hardly pulls.', apart: 'The Spanish way.' },
    { value: 'still', name: 'Hanging still', text: 'Struck by a hammer, which Durandus describes about 1290. Steady, and gentle on the tower.' },
    { value: 'full', name: 'Full circle', text: 'Each bell turns mouth up and over, so ringers can change the order.', apart: 'English, from the 1600s.' },
  ] },
  axis: { key: 'axis', label: 'They swing', why: 'All one way, their pulls add up. Crossed, the tower takes half each way.', options: [
    { value: 'east-west', name: 'Along the church', text: 'Towards the nave and back. Mouths turn to the square and the choir.' },
    { value: 'north-south', name: 'Across the church', text: 'Towards the other tower and back.' },
    { value: 'crossed', name: 'Half each way', text: 'Every second bell swings across the others.' },
  ] },
  frame: { key: 'frame', label: 'The frame', why: 'Wood gives and recovers. Stone and mortar crack.', options: [
    { value: 'free', name: 'Standing free', text: 'On a ledge, touching no wall. The Gothic way, once bells grew heavy.' },
    { value: 'walls', name: 'Built into the walls', text: 'Saves timber and room, but every swing knocks on the masonry.' },
  ] },
  bracing: { key: 'bracing', label: 'Braced with', why: 'Swinging works the joints loose. Bracing decides how fast.', options: [
    { value: 'posts', name: 'Post and braces', text: 'One post under the bell and two sloping braces. The way of the 1200s and 1300s.' },
    { value: 'crosses', name: 'St Andrew’s crosses', text: 'Timbers halved over each other. Far stiffer.', apart: 'From the late 1400s.' },
  ] },
  covering: { key: 'covering', label: 'Boards of', why: 'Both throw the sound alike.', options: [
    { value: 'lead', name: 'Oak under lead', text: 'Lasts longest.' },
    { value: 'oak', name: 'Bare oak', text: 'Lighter, and silver with age.' },
  ] },
}

/** Rings to start from, by what they can do. Durandus gives the reasons, and the numbers beyond two are ours. */
export const ROLES: { count: number; name: string; text: string }[] = [
  { count: 1, name: 'One bell', text: 'Rings the hours of prayer and tolls for the dying.' },
  { count: 2, name: 'Two bells', text: 'Enough for Mass and Vespers, as Durandus has it for common days before Easter.' },
  { count: 4, name: 'Four bells', text: 'Sundays and holy days can sound fuller than common days.' },
  { count: 8, name: 'Eight bells', text: 'For a great church. Most had far fewer.' },
]

const rank = { stands: 2, risk: 1, fails: 0 }
/** How good a belfry is, for choosing between two: first what fails, then what is at risk, then the least margin. */
export function merit(a: BelfryAnalysis) { return Math.min(...a.checks.map(c => rank[c.status])) * 100 - a.checks.filter(c => c.status !== 'stands').length * 10 + Math.min(3, a.safety) }

/** The greatest bell that this tower takes well, with everything else as it is. */
export function largestFor(d: BelfryDesign, towers: Tower[], from = 2.6, least = 0.5) {
  for (let w = from; w >= least - 1e-6; w -= 0.05) { const largest = Math.round(w * 100) / 100, a = analyseBelfry({ ...d, largest, swing: swingFor(largest) }, towers); if (a.checks.length && a.checks.every(c => c.part === 'rain' || c.safety >= 1.6)) return largest }
  return null
}
/** The widest spacing of the louvres that still keeps driven rain out, to the nearest 5 cm. */
export function gapFor(d: BelfryDesign, towers: Tower[]) {
  for (let gap = 0.9; gap > 0.1; gap -= 0.05) { const g = Math.round(gap * 20) / 20, c = analyseBelfry({ ...d, gap: g }, towers).checks.find(c => c.part === 'rain'); if (!c || c.safety >= 1.6) return g }
  return 0.1
}
/** What a bell of this size usually swings, rounded for a slider. */
export const swingFor = (diameter: number) => Math.round(65.7 - 17.5 * Math.log(diameter))

/**
 * A sound belfry to start from, in the manner of the period: a free oak frame with posts and braces, and bells that swing.
 * It keeps the number and tuning already chosen, and takes the greatest bell the towers carry well.
 */
export function recommend(d: BelfryDesign, towers: Tower[]): BelfryDesign {
  const own = d.tuning === 'own'
  const base: BelfryDesign = { ...BELFRY_DEFAULT, count: d.count, tuning: own ? 'chant' : d.tuning, own: [], rib: d.rib, covering: d.covering }
  base.gap = gapFor(base, towers)
  let best: BelfryDesign | null = null, score = -Infinity
  for (const p of [{}, { axis: 'crossed' }, { bracing: 'crosses', timber: 0.36 }, { hanging: 'balanced' }, { hanging: 'still' }] as Partial<BelfryDesign>[]) {
    const largest = largestFor({ ...base, ...p }, towers); if (largest === null) continue
    const c = { ...base, ...p, largest, swing: swingFor(largest) }, s = merit(analyseBelfry(c, towers))
    if (largest >= 0.9) return c
    if (s > score) { score = s; best = c }
  }
  return best ?? { ...base, count: 1, largest: 0.5, hanging: 'still' }
}

const bigger = (v: number, by: number, step = 0.01) => Math.round((v + by) / step) * step
/** Remedies worth trying for each trouble, mildest first. */
function remedies(d: BelfryDesign, part: BelfryCheck['part']): { say: string; patch: Partial<BelfryDesign> }[] {
  const out: { say: string; patch: Partial<BelfryDesign> }[] = [], can = (ok: boolean, say: string, patch: Partial<BelfryDesign>) => { if (ok) out.push({ say, patch }) }
  const swings = d.hanging === 'swing' || d.hanging === 'full', size = () => { for (const f of [0.97, 0.94, 0.9, 0.85, 0.8, 0.7, 0.6, 0.5, 0.4]) { const largest = Math.round(d.largest * f * 100) / 100; can(true, d.tuning === 'own' ? 'Make every bell smaller' : `Make the greatest bell ${largest.toFixed(2)} m wide`, d.tuning === 'own' ? { own: castRing(d).map(b => Math.round(b.diameter * f * 100) / 100) } : { largest }) } }
  if (part === 'rain') { for (const gap of [0.6, 0.5, 0.4, 0.3]) can(d.gap < 0.02 || gap < d.gap, `Set the louvres ${Math.round(gap * 100)} cm apart`, d.gap < 0.02 ? { gap, slope: Math.max(d.slope, 40) } : { gap }) }
  if (part === 'knock') { for (const c of [0.1, 0.2, 0.3]) can(true, `Leave ${Math.round((d.clearance + c) * 100)} cm to the walls`, { clearance: bigger(d.clearance, c) }); can(d.bracing === 'posts', 'Brace the frame with crosses', { bracing: 'crosses' }) }
  if (part === 'wall') can(true, 'Stand the frame free of the walls', { frame: 'free', clearance: Math.max(0.3, d.clearance) })
  if (part === 'frame') { for (const t of [0.04, 0.08, 0.14, 0.2]) can(true, `Use timbers ${Math.round((d.timber + t) * 100)} cm thick`, { timber: bigger(d.timber, t) }); can(d.bracing === 'posts', 'Brace the frame with crosses', { bracing: 'crosses' }) }
  if (part === 'fit' || part === 'sway' || part === 'tower' || part === 'frame') {
    can(d.seat > 0.02, 'Set the frame on the lowest ledge', { seat: 0 })
    can(d.place !== 'both' && d.count > 1, 'Share the bells between both towers', { place: 'both' })
    if (part === 'fit') can(d.clearance > 0.35, 'Leave 30 cm to the walls', { clearance: 0.3 })
    if (swings) { can(d.axis !== 'crossed' && d.count > 1 && part !== 'fit', 'Let half the bells swing across the others', { axis: 'crossed' }); for (const f of [0.92, 0.85, 0.75, 0.65]) can(d.hanging === 'swing' && d.swing * f >= 30, `Swing them ${Math.round(d.swing * f)}° instead of ${Math.round(d.swing)}°`, { swing: Math.round(d.swing * f) }) }
    size(); can(swings, 'Balance the bells with heavy yokes', { hanging: 'balanced' }); can(d.hanging !== 'still', 'Let the bells hang still and strike them', { hanging: 'still' }); can(d.count > 1, 'Hang fewer bells', { count: Math.max(1, Math.floor(d.count / 2)) })
  }
  return out
}
/** Up to two remedies that truly cure the trouble without making a new one. Each has been tried on the whole belfry. */
export function mend(d: BelfryDesign, towers: Tower[], check: BelfryCheck, now: BelfryAnalysis): { say: string; patch: Partial<BelfryDesign> }[] {
  const out: { say: string; patch: Partial<BelfryDesign> }[] = [], was = new Map(now.checks.map(c => [c.part, c])), kinds = new Set<string>()
  for (const r of remedies(d, check.part)) {
    const kind = Object.keys(r.patch).join(); if (kinds.has(kind)) continue
    const a = analyseBelfry({ ...d, ...r.patch }, towers), good = a.checks.every(c => (c.part === check.part ? c.status === 'stands' : c.status === 'stands' || rank[c.status] >= rank[was.get(c.part)?.status ?? 'stands']))
    if (good) { kinds.add(kind); out.push(r); if (out.length === 2) break }
  }
  return out
}

/** What a choice would do, against what stands now, in a few words. */
export function difference(now: BelfryAnalysis, then: BelfryAnalysis): { text: string; good: boolean }[] {
  const out: { text: string; good: boolean }[] = [], tonnes = (then.bronze - now.bronze) / 1000
  for (const c of then.checks) { const o = now.checks.find(x => x.part === c.part), a = o ? rank[o.status] : 2, b = rank[c.status]; if (b < a) out.push({ text: `${c.label}: ${c.status === 'fails' ? 'would fail' : 'at risk'}`, good: false }); else if (b > a) out.push({ text: `${c.label}: now sound`, good: true }) }
  for (const o of now.checks) if (o.status !== 'stands' && !then.checks.some(c => c.part === o.part)) out.push({ text: `${o.label}: no longer a worry`, good: true })
  const pull = (x: BelfryAnalysis) => Math.max(0, ...x.loads.flatMap(l => [l.pull.x, l.pull.z])), p = pull(now), q = pull(then)
  if (Math.max(p, q) > 500 && Math.abs(q - p) > 0.1 * Math.max(p, q)) out.push({ text: q < 0.02 * p ? 'Almost no pull on the tower' : p < 0.02 * q ? 'Begins to pull on the tower' : q < p ? `${Math.round((1 - q / p) * 100)}% less pull on the tower` : q / p >= 2 ? `${(q / p).toFixed(1)} times the pull on the tower` : `${Math.round((q / p - 1) * 100)}% more pull on the tower`, good: q < p })
  if (Math.abs(tonnes) >= 0.05) out.push({ text: `${Math.abs(tonnes).toFixed(1)} t ${tonnes > 0 ? 'more' : 'less'} bronze`, good: tonnes < 0 })
  if (Math.abs(then.open - now.open) > 0.03) out.push({ text: then.open > now.open ? 'Lets more sound out' : 'Lets less sound out', good: then.open > now.open })
  return out
}
