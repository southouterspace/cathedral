import type { BayDesign } from '../model/params'
import type { Plan } from '../model/plan'
import type { Reading } from '../view/procession'
import { labyrinthAt } from './place'
import { draw } from './shape'
import { unbroken } from './way'

/** Psalm 50 in the Douay-Rheims numbering, from its third verse, where the prayer begins. */
export const MISERERE = [
  'Have mercy on me, O God, according to thy great mercy. And according to the multitude of thy tender mercies blot out my iniquity.',
  'Wash me yet more from my iniquity, and cleanse me from my sin.',
  'For I know my iniquity, and my sin is always before me.',
  'To thee only have I sinned, and have done evil before thee: that thou mayst be justified in thy words and mayst overcome when thou art judged.',
  'For behold I was conceived in iniquities; and in sins did my mother conceive me.',
  'For behold thou hast loved truth: the uncertain and hidden things of thy wisdom thou hast made manifest to me.',
  'Thou shalt sprinkle me with hyssop, and I shall be cleansed: thou shalt wash me, and I shall be made whiter than snow.',
  'To my hearing thou shalt give joy and gladness: and the bones that have been humbled shall rejoice.',
  'Turn away thy face from my sins, and blot out all my iniquities.',
  'Create a clean heart in me, O God: and renew a right spirit within my bowels.',
  'Cast me not away from thy face; and take not thy holy spirit from me.',
  'Restore unto me the joy of thy salvation, and strengthen me with a perfect spirit.',
  'I will teach the unjust thy ways: and the wicked shall be converted to thee.',
  'Deliver me from blood, O God, thou God of my salvation: and my tongue shall extol thy justice.',
  'O Lord, thou wilt open my lips: and my mouth shall declare thy praise.',
  'For if thou hadst desired sacrifice, I would indeed have given it: with burnt offerings thou wilt not be delighted.',
  'A sacrifice to God is an afflicted spirit: a contrite and humbled heart, O God, thou wilt not despise.',
  'Deal favourably, O Lord, in thy good will with Sion; that the walls of Jerusalem may be built up.',
  'Then shalt thou accept the sacrifice of justice, oblations and whole burnt offerings: then shall they lay calves upon thy altar.',
]
const FIRST: Reading = { over: 'The labyrinth', title: 'One way, and no choice', text: 'It turns back again and again, but it never forks. The words that follow are the Miserere. A drawing of the labyrinth of Chartres from about 1640 writes them along the way. They were never cut in the stones. Hold Shift to go faster.', source: 'J. Saward, Chartres FAQs, labyrinthos.net' }
const verse = (i: number): Reading => ({ over: 'Psalm 50, the Miserere', title: `Verse ${i + 3}`, text: '', quote: MISERERE[i], source: `Psalm 50:${i + 3}, Douay-Rheims` })
const LAST: Reading = { over: 'The middle', title: 'Turned towards the altar', text: 'At Auxerre the dean and canons danced on the labyrinth on Easter Monday and sang this sequence. Readers of Ovid in the Middle Ages saw in Theseus, who went into the labyrinth and came out alive, a figure of Christ.', quote: 'Mors et vita duello conflixere mirando: dux vitae mortuus, regnat vivus.', source: 'Victimae paschali laudes; M. Eisenberg, Performing the Passion, Trans 13, 2009', then: { title: 'In English', text: 'Death and life have fought in a wondrous duel. The Prince of life, who died, reigns alive.', source: 'Our translation' } }

/** Metres each second: the pace of someone who prays. And how long one stands in the middle. */
export const PACE = 0.9, HURRY = 3.5, STAY = 22
export interface Walk { way: [x: number, z: number][]; at: number[]; long: number; reads: { at: number; read: Reading }[] }
/** The way through the labyrinth of this church, or null if there is none to walk. */
export function walkOf(d: BayDesign, l: Plan): Walk | null {
  const lab = labyrinthAt(d, l); if (!lab.r || !unbroken(lab.maze)) return null
  const way = draw(lab.maze, lab.r).walked.map(([x, y]): [number, number] => [x, lab.z + y]), at = [0]
  for (let i = 1; i < way.length; i++) at.push(at[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]))
  const long = at[at.length - 1], start = Math.min(12, long * 0.06), each = (long - start) / MISERERE.length
  return { way, at, long, reads: [{ at: 0, read: FIRST }, ...MISERERE.map((_, i) => ({ at: start + i * each, read: verse(i) })), { at: long, read: LAST }] }
}
const along = (w: Walk, d: number): [number, number] => {
  let lo = 0, hi = w.at.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (w.at[m] <= d) lo = m; else hi = m }
  const t = Math.min(1, Math.max(0, (d - w.at[lo]) / (w.at[hi] - w.at[lo] || 1))), a = w.way[lo], b = w.way[hi]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}
/** Where the walker is after so many metres, and where they look: at the floor a little way on, and from the middle to the altar. */
export function paceAt(w: Walk, d: number) {
  const [x, z] = along(w, d), there = d >= w.long, a = along(w, Math.max(0, d - 0.25)), b = along(w, Math.min(w.long, d + 0.55)), read = w.reads.findLastIndex(r => r.at <= d + 1e-6)
  return { x, z, yaw: there ? 0 : Math.atan2(a[0] - b[0], a[1] - b[1]), pitch: there ? 0.1 : -0.5, read: Math.max(0, read) }
}
