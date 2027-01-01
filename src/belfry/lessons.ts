import type { Check } from '../structure/analyse'
import { analyseBelfry, type BelfryCheck } from './analyse'
import type { Carry } from './carry'
import type { Tower } from './design'
import { gapFor, largestFor, mend, recommend, ROLES, swingFor, type Told } from './guide'
import type { How } from './listen'
import { castRing } from './ring'
import { steady, type Whole } from './whole'

/** A belfry with its towers, its checks and how far it is heard. */
export interface Known { towers: Tower[]; checks: Told[]; carry: Carry }
export type Know = (w: Whole) => Known
export interface Step { say: string; whole: Whole }

export type LessonId = 'praise' | 'bronze' | 'depth' | 'stroke' | 'height' | 'chamber' | 'louvres' | 'harmony' | 'strength'
/** One thing to understand: a title, one line, and the rest for whoever wants it. `quote` is checked against its source. */
export interface Lesson {
  id: LessonId; title: string; line: string; body: string
  quote?: { text: string; source: string }
  /** What this belfry does now, in a few words. */
  now: (w: Whole, k: Known) => string
  /** Two hearings to set side by side. `far` is where the listener stands, in metres. */
  hear?: { label: string; far: number; how: How; change?: (w: Whole) => Partial<Whole> }[]
}

const km = (m: number) => (m < 950 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toFixed(m < 9500 ? 1 : 0)} km`)
const tonnes = (kg: number) => `${(kg / 1000).toFixed(1)} t`
const sum = (w: Whole) => castRing(w).reduce((s, b) => s + b.mass, 0)
export { km }

export const LESSONS: Lesson[] = [
  { id: 'praise', title: 'Praise first, then call', line: 'A bell sings to God, and the people hear it and come.',
    body: 'An old inscription has the bell say so itself: Laudo Deum verum, plebem voco. I praise the true God, I call the people. So the aim is a noble voice that carries, not noise. It should be gentle in the square and clear in the fields.',
    quote: { text: 'Praise him on high sounding cymbals: praise him on cymbals of joy', source: 'Psalm 150:5, Douay-Rheims' },
    now: (_, k) => `Heard over the day’s work to ${km(k.carry.calls)}, and on a still evening to ${km(k.carry.reaches)}`,
    hear: [{ label: 'In the square', far: 50, how: 'peal' }, { label: 'In the fields', far: 2000, how: 'peal' }] },
  { id: 'bronze', title: 'Weight gives it a voice', line: 'Twice the bronze makes twice the sound.',
    body: 'Sound thins as it spreads. To be as loud twice as far away, it must start four times as strong. So one great bell does more than many small ones, and width counts most of all: twice as wide is about eight times the weight.',
    quote: { text: 'The hardness of the metal signifieth fortitude in the mind of the preacher', source: 'Durandus, Rationale I.4.5' },
    now: w => `${tonnes(sum(w))} of bronze, the greatest ${castRing(w)[0].diameter.toFixed(2)} m wide`,
    hear: [{ label: 'The smallest', far: 500, how: 'one', change: w => ({ count: 1, tuning: 'own', own: [castRing(w).at(-1)!.diameter], bells: [] }) }, { label: 'The greatest', far: 500, how: 'one' }] },
  { id: 'depth', title: 'Deep notes travel farthest', line: 'Air wears away high notes and lets low ones pass.',
    body: 'Over two kilometres the air takes about 2 decibels from a note near middle C and about 20 from one three octaves higher. That is why a far bell sounds dark and mild. A deep bell keeps more of itself on the way.',
    now: w => `Deepest note ${castRing(w)[0].note}`,
    hear: [{ label: 'Close by', far: 50, how: 'one' }, { label: '2 km away', far: 2000, how: 'one' }] },
  { id: 'stroke', title: 'Let it swing', line: 'A swinging bell is struck harder, and its mouth throws the sound out.',
    body: 'The swing flings the clapper, and the voice opens and closes as the mouth turns. A hammer on a still bell is softer and steadier. The price of swinging is a sideways pull, which oak and stone must bear.',
    quote: { text: 'bells do signify preachers, who ought after the likeness of a bell to exhort the faithful unto faith', source: 'Durandus, Rationale I.4.4' },
    now: w => (w.hanging === 'still' ? 'Hanging still, struck by hammers' : w.hanging === 'full' ? 'Turning full circle' : `Swinging ${Math.round(w.swing)}° to each side`),
    hear: [{ label: 'Hanging still', far: 50, how: 'one', change: () => ({ hanging: 'still' }) }, { label: 'Swinging', far: 50, how: 'peal' }] },
  { id: 'height', title: 'Lift it above the roofs', line: 'By day, height carries the sound where more bronze cannot.',
    body: 'Sun-warmed ground bends sound upward, so beyond a certain distance it passes over people’s heads. The higher the bells, the farther off that begins. On a still evening the air bends it back down, and the bells are heard for miles.',
    quote: { text: 'Their sound hath gone forth into all the earth: and their words unto the ends of the world', source: 'Psalm 18:5, Douay-Rheims' },
    now: (_, k) => `The sound leaves ${Math.round(k.carry.high)} m above the ground` },
  { id: 'chamber', title: 'Bare stone, open windows', line: 'Stone gives the sound back until it finds a way out.',
    body: 'A bare stone wall swallows only about three parts in a hundred of what strikes it. The sound goes round the chamber, the bells blend, and it leaves by the openings. Tall openings help most when they are small. Past that, more opening adds little and costs the tower its strength.',
    now: (_, k) => `${Math.round(k.carry.escapes * 100)}% of the sound gets out` },
  { id: 'louvres', title: 'Aim it with the boards', line: 'Flatter boards send the sound to the fields, steeper ones to the square.',
    body: 'A good belfry is heard well far off and softened close by. Boards also keep the rain off the oak, so the flatter they lie, the closer together they must be.',
    now: (w, k) => `${w.gap < 0.02 ? 'No boards' : `Boards at ${Math.round(w.slope)}°`}, ${Math.round(k.carry.near)} dB in the square` },
  { id: 'harmony', title: 'Many bells, one praise', line: 'Tune the ring so that it sings together.',
    body: 'More bells hardly carry farther. They give joy, and they let people tell a feast from a common day. Tuned to the opening of the Te Deum, the three greatest sound the first notes of the great hymn of thanks.',
    quote: { text: 'on festivals which pertain to grace, the bells do sound more pressingly and are rung for a longer time', source: 'Durandus, Rationale I.4.12' },
    now: w => (w.count === 1 ? 'One bell' : castRing(w).map(b => b.note).join(', ')),
    hear: [{ label: 'One by one', far: 50, how: 'each' }, { label: 'All together', far: 50, how: 'peal' }] },
  { id: 'strength', title: 'Build it to last', line: 'Every stroke pulls on the tower, so the oak takes it first.',
    body: 'The frame stands free of the walls and gives a little. Thick walls, stout braces and bells that swing across each other keep the stone still. What carries the sound must outlive the founders.',
    now: (_, k) => { const c = k.checks.reduce((a, c) => (c.safety < a.safety ? c : a), k.checks[0]); return c.status === 'stands' ? 'Everything holds' : c.label + (c.status === 'fails' ? ' would fail' : ' is at risk') } },
]

const rank = { stands: 2, risk: 1, fails: 0 }
const noWorse = (now: Told[], then: Told[]) => then.every(c => rank[c.status] >= rank[now.find(o => o.part === c.part)?.status ?? 'stands'])
const round = (v: number, s: number) => Number((Math.round(v / s) * s).toFixed(3))
/** The ring made wider or narrower throughout. */
const scaled = (w: Whole, f: number): Partial<Whole> => (w.tuning === 'own' ? { own: castRing(w).map(b => round(b.diameter * f, 0.01)) } : { largest: round(w.largest * f, 0.01) })

/** One change for each lesson that helps this belfry, is not worse in any check, and has been tried. Null when there is none. */
export function better(id: LessonId, w: Whole, know: Know): Step | null {
  const now = know(w), tries: { say: string; p: Partial<Whole> }[] = [], t = (say: string, p: Partial<Whole>) => tries.push({ say, p }), top = castRing(w)[0].diameter
  if (id === 'strength') {
    const bad = now.checks.filter(c => c.status !== 'stands').sort((a, b) => a.safety - b.safety)[0]; if (!bad) return null
    const r = bad.part.startsWith('church ') ? steady(w, bad.part.slice(7), x => know(x).checks.filter(c => c.part.startsWith('church ')).map(c => ({ ...c, part: c.part.slice(7) })) as Check[]) : mend(w, now.towers, bad as BelfryCheck, analyseBelfry(w, now.towers))
    return r[0] ? { say: r[0].say, whole: { ...w, ...r[0].patch } } : null
  }
  if (id === 'bronze') for (const f of [1.3, 1.2, 1.12, 1.06]) t(`Make the greatest bell ${(top * f).toFixed(2)} m wide`, scaled(w, f))
  if (id === 'depth' && w.count > 1 && w.tuning !== 'own') { const n = Math.max(1, Math.round(w.count / 2)), d = largestFor({ ...w, count: n }, now.towers); if (d && d > top * 1.03) t(`Hang ${n === 1 ? 'one great bell' : `${n} greater bells`} instead of ${w.count}`, { count: n, largest: d, swing: swingFor(d) }) }
  if (id === 'stroke') { if (w.hanging !== 'swing' && w.hanging !== 'full') t('Let the bells swing free', { hanging: 'swing' }); else if (w.hanging === 'swing') for (const a of [20, 14, 8, 5]) if (w.swing + a <= 85) t(`Swing them ${Math.round(w.swing + a)}° to each side`, { swing: Math.round(w.swing + a) }) }
  if (id === 'height') for (const f of [1.3, 1.2, 1.12, 1.06]) t(`Raise the towers to ${round(w.height * f, 0.5)} m`, { height: round(w.height * f, 0.5) })
  if (id === 'chamber') { if (w.openTall < 0.84) t('Make the openings taller', { openTall: 0.86, north: { ...w.north, openTall: 0.86 } }); if (w.openWide < 0.7) t('Make the openings wider', { openWide: 0.74, north: { ...w.north, openWide: 0.74 } }); if (w.bars > 0.13) t('Make the stone bars slimmer', { bars: 0.12, north: { ...w.north, bars: 0.12 } }) }
  if (id === 'louvres') for (const s of [30, 35, 40, 45]) if (w.gap >= 0.02 && s < w.slope - 2) { const q = { ...w, slope: s }; t(`Lay the boards at ${s}°`, { slope: s, gap: Math.min(w.gap, gapFor(q, now.towers)) }) }
  if (id === 'harmony' && w.count > 2 && w.tuning !== 'chant') t('Tune them to the Te Deum', { tuning: 'chant', largest: top, own: [] })
  for (const x of tries) {
    const whole = { ...w, ...x.p }, k = know(whole); if (!noWorse(now.checks, k.checks)) continue
    if (id === 'harmony' || k.carry.calls * k.carry.reaches > now.carry.calls * now.carry.reaches * 1.01) return { say: x.say, whole }
  }
  return null
}

/** Plain questions that end in a belfry. */
export interface Answers { hear: 'parish' | 'town' | 'country'; ring: '1' | '2' | '4' | '8'; voice: 'chant' | 'scale' | 'chord'; move: 'swing' | 'still'; stone: 'keep' | 'change' }
export const ANSWERS: Answers = { hear: 'country', ring: '4', voice: 'chant', move: 'swing', stone: 'keep' }
export const QUESTIONS: { key: keyof Answers; ask: string; options: { value: string; name: string; line: string }[] }[] = [
  { key: 'hear', ask: 'Who should hear it?', options: [{ value: 'parish', name: 'The parish', line: 'The streets around the church' }, { value: 'town', name: 'The town and its fields', line: 'Everyone at work within a walk' }, { value: 'country', name: 'The whole country round', line: 'As far as this church can bear' }] },
  { key: 'ring', ask: 'What will it ring for?', options: ROLES.map((r, i) => ({ value: String(r.count), name: ['Prayer and the dying', 'Mass and Vespers too', 'Sundays and feasts too', 'The greatest feasts'][i], line: r.name })) },
  { key: 'voice', ask: 'What should it sing?', options: [{ value: 'chant', name: 'The Te Deum', line: 'Solemn, from the hymn of thanks' }, { value: 'scale', name: 'A scale', line: 'Step by step, as in Paris today' }, { value: 'chord', name: 'A bright chord', line: 'Open and glad' }] },
  { key: 'move', ask: 'How should it move?', options: [{ value: 'swing', name: 'Swinging', line: 'Alive and loud. Pulls on the tower' }, { value: 'still', name: 'Hanging still', line: 'Steady and softer. Spares the tower' }] },
  { key: 'stone', ask: 'May the towers change?', options: [{ value: 'keep', name: 'Keep them', line: 'Only the bells, oak and boards' }, { value: 'change', name: 'Raise and open them', line: 'As far as they stay sound' }] },
]
const WIDEST = { parish: 1.1, town: 1.7, country: 2.7 }

/** The belfry that the answers ask for. Every one it returns has been weighed, and nothing in it is worse than before. */
export function answer(a: Answers, w: Whole, know: Know): Whole {
  const was = know(w).checks, fit = (body: Whole): Whole => {
    const count = Number(a.ring), towers = know(body).towers, slope = a.hear === 'parish' ? 50 : 35
    let d = { ...body, ...recommend({ ...body, count, tuning: a.voice, own: [] }, towers), slope } as Whole
    d = { ...d, gap: gapFor(d, towers) }; if (a.move === 'still') d = { ...d, hanging: 'still' }
    const most = Math.min(WIDEST[a.hear], largestFor(d, towers, 2.7) ?? 0.5)
    return { ...d, largest: round(most, 0.01), swing: swingFor(most) }
  }
  const settle = (q: Whole) => { for (let f = 1; f > 0.35; f -= 0.05) { const x = f === 1 ? q : { ...q, largest: round(q.largest * f, 0.01) }; if (know(x).checks.every(c => c.status === 'stands')) return x } return noWorse(was, know(q).checks) ? q : null }
  let best = settle(fit(w)) ?? fit(w)
  if (a.stone === 'change') for (const up of a.hear === 'parish' ? [1] : a.hear === 'town' ? [1, 1.12] : [1, 1.12, 1.25, 1.4]) for (const thick of [0, 0.3]) {
    const q = settle(fit({ ...w, height: round(w.height * up, 0.5), wall: round(w.wall + thick, 0.05), openTall: Math.max(w.openTall, 0.84), openWide: Math.max(w.openWide, 0.68), north: { ...w.north, openTall: Math.max(w.north.openTall ?? w.openTall, 0.84), openWide: Math.max(w.north.openWide ?? w.openWide, 0.68) } }))
    if (!q) continue; const x = know(q).carry, y = know(best).carry; if (x.calls * x.reaches > y.calls * y.reaches * 1.02) best = q
  }
  return best
}
