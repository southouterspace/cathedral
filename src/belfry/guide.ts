import { analyseBelfry, type BelfryAnalysis, type BelfryCheck } from './analyse'
import { BELFRY_DEFAULT, type BelfryDesign, type Tower } from './design'
import { castRing } from './ring'
import { stagesOf, type StageChoice } from './stage'

export type StepId = 'tower' | 'openings' | 'top' | 'bells' | 'each' | 'hanging' | 'frame' | 'louvres'
export type GroupId = 'stone' | 'ring' | 'oak'
export const GROUPS: { id: GroupId; name: string; steps: StepId[] }[] = [
  { id: 'stone', name: 'Stone', steps: ['tower', 'openings', 'top'] }, { id: 'ring', name: 'Bells', steps: ['bells', 'each', 'hanging'] }, { id: 'oak', name: 'Oak', steps: ['frame', 'louvres'] },
]
export type ChoiceKey = 'place' | 'tuning' | 'rib' | 'hanging' | 'axis' | 'frame' | 'bracing' | 'covering' | 'shape' | 'loops' | 'badge' | 'joints' | 'edge' | StageChoice
export interface Option { value: string; name: string; /** What it is and what it does, in a line. */ text: string; /** Set when the choice belongs to another time or place. */ apart?: string }
export interface Choice { key: ChoiceKey; label: string; why: string; options: Option[] }

export const STEPS: { id: StepId; name: string; intro: string }[] = [
  { id: 'tower', name: 'Tower', intro: 'The stone house of the bells. Its height carries their voice, and the thickness of its walls holds their swing.' },
  { id: 'openings', name: 'Openings', intro: 'Every face opens to let the sound out. Here are the arches, the stone bars within them and the mouldings round them.' },
  { id: 'top', name: 'Top', intro: 'A spire, a roof or a flat top. Each has its own weight, and each meets the storm in its own way.' },
  { id: 'bells', name: 'Ring', intro: 'Start from what the church needs to say. Then choose how deep the greatest bell speaks, because its size decides the frame, the tower and the note.' },
  { id: 'each', name: 'Each bell', intro: 'Give every bell its name, its words, its shape and its place. What you leave alone follows the rest of the ring.' },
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
  shape: { key: 'shape', label: 'Shape', why: 'The shape of a bell dates it. It also decides how clear its note is.', options: [
    { value: 'gothic', name: 'Gothic', text: 'A wide mouth and a slim waist. One clear note, and the rule by the 1400s.' },
    { value: 'sugarloaf', name: 'Sugarloaf', text: 'Tall and narrow, of the 1100s and 1200s. Its note is heard only roughly.' },
    { value: 'beehive', name: 'Beehive', text: 'Round-shouldered, and older still, up to the 1100s. It clangs more than it sings.' },
  ] },
  loops: { key: 'loops', label: 'Hung by', why: 'The crown of the bell, cast in one piece with it.', options: [
    { value: 'six', name: 'Six loops', text: 'The full crown of a great bell.' },
    { value: 'four', name: 'Four loops', text: 'Enough for a small one.' },
    { value: 'none', name: 'A flat head', text: 'Bolted straight to the yoke.', apart: 'A modern founder’s way.' },
  ] },
  badge: { key: 'badge', label: 'Sign on the waist', why: 'Raised in the bronze on four sides.', options: [
    { value: 'cross', name: 'A cross', text: 'The sign of the Lord.' }, { value: 'lily', name: 'A lily', text: 'For Our Lady.' }, { value: 'star', name: 'A star', text: 'Star of the sea, a title of Our Lady.' }, { value: 'none', name: 'None', text: 'Smooth bronze.' },
  ] },
  joints: { key: 'joints', label: 'Joints', why: 'Swinging pulls each brace in and out of its joint.', options: [
    { value: 'pegged', name: 'Oak pegs', text: 'Wood alone, which a carpenter can tighten and renew.' },
    { value: 'strapped', name: 'Iron straps', text: 'Bolted over the joints. They take twice the pull, by our estimate.' },
  ] },
  edge: { key: 'edge', label: 'Edge of the boards', why: 'Seen from the street as a fine pattern in the dark of each opening.', options: [
    { value: 'plain', name: 'Straight', text: 'The simplest.' }, { value: 'teeth', name: 'Saw teeth', text: 'Cut along the lower edge. Viollet-le-Duc says many were.' }, { value: 'scallops', name: 'Scallops', text: 'Rounded, like a shingle.' }, { value: 'pierced', name: 'Pierced', text: 'Small four-lobed holes, which also let out a little sound.' },
  ] },
  top: { key: 'top', label: 'On top', why: 'Choosing one also gives it a height that suits it.', options: [
    { value: 'stone', name: 'Spire of stone', text: 'A thin shell with eight sides, held down by its own weight.' },
    { value: 'openwork', name: 'Spire of tracery', text: 'Pierced from foot to tip, so it is lighter and the wind goes through.' },
    { value: 'lead', name: 'Spire of oak and lead', text: 'A forest of timber under lead. Chartres had one until lightning burnt it in 1506.' },
    { value: 'pyramid', name: 'Low pyramid', text: 'Four slopes of oak and lead.' },
    { value: 'saddle', name: 'Saddleback', text: 'Two slopes between gables of stone.' },
    { value: 'flat', name: 'Flat', text: 'A walk open to the sky, as at Notre-Dame in Paris.' },
  ] },
  arris: { key: 'arris', label: 'Edges', why: 'What the eye follows up to the cross.', options: [
    { value: 'crockets', name: 'Crockets', text: 'Curled leaves of stone, one over the other.' }, { value: 'roll', name: 'A roll', text: 'One smooth moulding.' }, { value: 'plain', name: 'Plain', text: 'Two faces meet.' },
  ] },
  finial: { key: 'finial', label: 'At the very top', why: 'Gold, to be seen from the fields.', options: [
    { value: 'cross', name: 'A cross', text: '' }, { value: 'cock', name: 'A cock', text: 'Turns to face the wind.' }, { value: 'both', name: 'A cock on a cross', text: '' }, { value: 'none', name: 'Nothing', text: '' },
  ] },
  corners: { key: 'corners', label: 'Corners', why: 'They soften the step from a square tower to what stands on it.', options: [
    { value: 'pinnacles', name: 'Pinnacles', text: 'Their weight also steadies the buttresses.' }, { value: 'turrets', name: 'Open turrets', text: 'Slim shafts in two storeys, as at Laon and Reims.' }, { value: 'none', name: 'None', text: 'A plain square.' },
  ] },
  parapet: { key: 'parapet', label: 'Parapet', why: 'The wall at the edge of the walk.', options: [
    { value: 'pierced', name: 'Small arches', text: '' }, { value: 'quatrefoils', name: 'Quatrefoils', text: '' }, { value: 'battlements', name: 'Battlements', text: '' }, { value: 'plain', name: 'Plain', text: '' }, { value: 'none', name: 'A low kerb', text: '' },
  ] },
  gargoyles: { key: 'gargoyles', label: 'Gargoyles', why: 'They spit the rain clear of the walls.', options: [{ value: 'yes', name: 'Beasts', text: 'Two on every face.' }, { value: 'no', name: 'None', text: '' }] },
  hood: { key: 'hood', label: 'Over the arch', why: 'It sheds the rain and gives each opening its crown.', options: [
    { value: 'label', name: 'A drip moulding', text: 'One line that follows the arch.' }, { value: 'gable', name: 'A gable', text: 'Steep, with crockets, from the 1200s.' }, { value: 'ogee', name: 'An ogee', text: 'Two curves that turn up into a flower.', apart: 'From the 1300s and after.' }, { value: 'none', name: 'Nothing', text: 'The mouldings alone.' },
  ] },
  cusps: { key: 'cusps', label: 'Heads of the lights', why: 'Small points of stone that leave three lobes.', options: [{ value: 'yes', name: 'Three lobes', text: '' }, { value: 'no', name: 'Plain', text: '' }] },
  shafts: { key: 'shafts', label: 'Sides of the openings', why: 'What the mouldings of the arch come down on.', options: [{ value: 'yes', name: 'Shafts with capitals', text: '' }, { value: 'no', name: 'Mouldings to the sill', text: '' }] },
  covering: { key: 'covering', label: 'Boards of', why: 'All throw the sound alike.', options: [
    { value: 'lead', name: 'Oak under lead', text: 'Lasts longest.' },
    { value: 'oak', name: 'Bare oak', text: 'Lighter, and silver with age.' },
    { value: 'slate', name: 'Oak under slate', text: 'Dark and lasting. Viollet-le-Duc names both lead and slate.' },
  ] },
}

/** Rings to start from, by what they can do. Durandus gives the reasons, and the numbers beyond two are ours. */
export const ROLES: { count: number; name: string; text: string }[] = [
  { count: 1, name: 'One bell', text: 'Rings the hours of prayer and tolls for the dying.' },
  { count: 2, name: 'Two bells', text: 'Enough for Mass and Vespers, as Durandus has it for common days before Easter.' },
  { count: 4, name: 'Four bells', text: 'Sundays and holy days can sound fuller than common days.' },
  { count: 8, name: 'Eight bells', text: 'For a great church. Most had far fewer.' },
]

/** A check of the belfry or of the church, by what it is called. */
export interface Told { part: string; label: string; safety: number; status: 'stands' | 'risk' | 'fails'; why: string; fix: string }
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
  const base: BelfryDesign = { ...BELFRY_DEFAULT, count: d.count, tuning: own ? 'chant' : d.tuning, own: [], rib: d.rib, covering: d.covering, ...stagesOf(d), north: d.north, shape: d.shape, tall: d.tall, rules: d.rules, loops: d.loops, badge: d.badge, joints: d.joints, brace: d.brace, post: d.post, headroom: d.headroom, board: d.board, boardThick: d.boardThick, recess: d.recess, edge: d.edge,
    // Names, words and shapes stay with their bells. Places and ways of hanging chosen by hand are let go.
    bells: d.bells.map(({ name, text, shape, rib, tall }) => JSON.parse(JSON.stringify({ name, text, shape, rib, tall })) as BelfryDesign['bells'][number]) }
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
  if (part === 'frame') can(d.joints === 'pegged', 'Strap the joints with iron', { joints: 'strapped' })
  if (part === 'fit' && d.bells.some(b => b.x !== undefined || b.z !== undefined || b.tier !== undefined)) can(true, 'Let the bells find their own places', { bells: d.bells.map(b => { const q = { ...b }; delete q.x; delete q.z; delete q.tier; return q }) })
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
export function difference(now: Pick<BelfryAnalysis, 'bronze' | 'loads' | 'open'> & { checks: Told[] }, then: Pick<BelfryAnalysis, 'bronze' | 'loads' | 'open'> & { checks: Told[] }): { text: string; good: boolean }[] {
  const out: { text: string; good: boolean }[] = [], tonnes = (then.bronze - now.bronze) / 1000
  for (const c of then.checks) { const o = now.checks.find(x => x.part === c.part), a = o ? rank[o.status] : 2, b = rank[c.status]; if (b < a) out.push({ text: `${c.label}: ${c.status === 'fails' ? 'would fail' : 'at risk'}`, good: false }); else if (b > a) out.push({ text: `${c.label}: now sound`, good: true }) }
  for (const o of now.checks) if (o.status !== 'stands' && !then.checks.some(c => c.part === o.part)) out.push({ text: `${o.label}: no longer a worry`, good: true })
  const pull = (x: Pick<BelfryAnalysis, 'loads'>) => Math.max(0, ...x.loads.flatMap(l => [l.pull.x, l.pull.z])), p = pull(now), q = pull(then)
  if (Math.max(p, q) > 500 && Math.abs(q - p) > 0.1 * Math.max(p, q)) out.push({ text: q < 0.02 * p ? 'Almost no pull on the tower' : p < 0.02 * q ? 'Begins to pull on the tower' : q < p ? `${Math.round((1 - q / p) * 100)}% less pull on the tower` : q / p >= 2 ? `${(q / p).toFixed(1)} times the pull on the tower` : `${Math.round((q / p - 1) * 100)}% more pull on the tower`, good: q < p })
  if (Math.abs(tonnes) >= 0.05) out.push({ text: `${Math.abs(tonnes).toFixed(1)} t ${tonnes > 0 ? 'more' : 'less'} bronze`, good: tonnes < 0 })
  if (Math.abs(then.open - now.open) > 0.03) out.push({ text: then.open > now.open ? 'Lets more sound out' : 'Lets less sound out', good: then.open > now.open })
  return out
}
