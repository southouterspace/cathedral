import type { Niche } from '../build/front'
import type { BayDesign } from './params'
import { FINISHES, type StatueFinish } from './finishes'
import { corpusOf } from './crucified'
import { barely, masterOf, ONLY, suits } from './masters'
import { STATUE_HEIGHT, STATUES } from './statues'

/** A saint in a place: which niche, who stands there, and what they are made of. */
export interface Standing { id: string; where: string; niche: Niche; who: string; finish: StatueFinish; own: boolean }

/** Apostles beside the west doors, as at Amiens; the prophets on the north side, where the Old Testament is told; apostles to the south, as at Chartres. */
const ORDER: Record<string, string[]> = {
  'west front': ['peter', 'paul', 'andrew', 'james', 'john', 'thomas', 'bartholomew', 'matthew', 'philip', 'james-less', 'simon', 'jude', 'baptist', 'isaiah', 'moses', 'david', 'stephen', 'nicholas', 'catherine', 'francis'],
  'north front': ['moses', 'isaiah', 'david', 'baptist', 'peter', 'paul', 'james', 'john'],
  'south front': ['peter', 'paul', 'andrew', 'john', 'james', 'thomas', 'philip', 'matthew', 'bartholomew', 'simon', 'jude', 'james-less'],
}
const FRONT: Record<string, string> = { 'west front': 'West front', 'north front': 'North porch', 'south front': 'South porch' }
/** Our Lady has the chapel on the axis, and others follow outwards. */
const CHAPELS = ['our-lady', 'stephen', 'nicholas', 'catherine', 'francis', 'baptist', 'peter', 'paul', 'james', 'john', 'andrew', 'thomas', 'philip', 'bartholomew', 'matthew', 'simon', 'jude', 'james-less']
/** On the side walls of the chapels: beside Our Lady the prophet who foretold her and the king she came from, then apostles two by two. */
const PAIRS = [['isaiah', 'david'], ['peter', 'paul'], ['john', 'james'], ['andrew', 'thomas'], ['philip', 'bartholomew'], ['matthew', 'simon'], ['jude', 'james-less']]
export const CARVED: Niche['role'][] = ['jamb', 'trumeau', 'majesty', 'mary', 'john', 'altar', 'saint', 'great', 'relief', 'bust', 'corpus']

/** The user's own choices, written as `place=saint.finish` and joined by semicolons, either half of which may be left out. */
export function readSaints(s: string) {
  const out = new Map<string, { who?: string; finish?: StatueFinish }>()
  for (const one of s.slice(0, 20000).split(';')) {
    const [id, what = ''] = one.split('='), [who, finish] = what.split('.')
    if (!id || !/^[\w ,/-]{1,60}$/.test(id)) continue
    const w = who === 'none' || masterOf(who ?? '') || corpusOf(who ?? '') || STATUES.some(x => x.id === who) ? who : undefined, f = FINISHES.find(x => x === finish)
    if (w || f) out.set(id, { who: w, finish: f })
  }
  return out
}
export const writeSaints = (m: ReturnType<typeof readSaints>) => [...m].filter(([, c]) => c.who || c.finish).map(([id, c]) => `${id}=${c.who ?? ''}${c.finish ? `.${c.finish}` : ''}`).join(';')

/** How large a figure is made in a place. At a great place a scan is true to size; in a niche it is made to fit, in height, width and depth. */
export function scaleOf(s: Pick<Standing, 'who' | 'niche'>) {
  const m = masterOf(s.who), n = s.niche, c = corpusOf(s.who); if (c) return n.height / c.high; if (!m) return n.height / STATUE_HEIGHT
  const [w, h, t] = m.size, [W, T] = n.room ?? [n.height * 0.5, n.height * 0.5]
  return Math.min(n.room ? 1 : Infinity, n.role === 'great' ? 1 : n.height / h, W / w, T / t)
}
/** Where it stands. A relief lies against its frame, in the middle of it, whatever its depth. */
export function footOf(s: Pick<Standing, 'who' | 'niche'>) {
  const m = masterOf(s.who), n = s.niche; if (n.role !== 'relief' || !m) return { x: n.x, y: n.y, z: n.z }
  const k = scaleOf(s), out = (m.size[2] * k) / 2
  return { x: n.x + Math.cos(n.turn) * out, y: n.y + (n.height - m.size[1] * k) / 2, z: n.z - Math.sin(n.turn) * out }
}

/** A door is known by the figure over it. */
const across = (n: Niche) => (n.at === 'west front' ? n.x : n.z)
const over = (n: Niche, all: Niche[]) => all.filter(m => m.role === 'majesty' && m.at === n.at).sort((a, b) => Math.abs(across(a) - across(n)) - Math.abs(across(b) - across(n)))[0] ?? n
const doorOf = (n: Niche, all: Niche[]) => { const x = across(over(n, all)); return n.at !== 'west front' ? 'the door' : Math.abs(x) < 0.5 ? 'the great door' : x < 0 ? 'the north door' : 'the south door' }
/** Which side of its door, and how far out. */
function sideOf(n: Niche, all: Niche[]) {
  const door = over(n, all), by = (m: Niche) => across(m) - across(door), row = all.filter(m => m.role === 'jamb' && m.at === n.at && over(m, all) === door && by(m) * by(n) > 0).sort((a, b) => Math.abs(by(a)) - Math.abs(by(b)))
  return `${n.at === 'west front' ? (by(n) < 0 ? 'north' : 'south') : by(n) < 0 ? 'east' : 'west'} side, ${row.indexOf(n) + 1} of ${row.length} from the door`
}

/** Who stands where. */
export function standing(niches: Niche[], d: Pick<BayDesign, 'saints' | 'statueStone' | 'statueInside'>): Standing[] {
  const own = readSaints(d.saints), seen = new Map<string, number>(), out: Standing[] = []
  const chapels = niches.filter(n => n.role === 'altar').sort((a, b) => a.z - b.z || b.x - a.x)
  for (const niche of niches) {
    if (!CARVED.includes(niche.role)) continue
    const at = niche.at ?? '', beside = /^(nave|choir), /.test(at), key = `${at}/${niche.role}`, i = niche.role === 'altar' ? chapels.indexOf(niche) : seen.get(key) ?? 0; seen.set(key, i + 1)
    const outside = at in ORDER, list = ORDER[at] ?? [], id = `${key}/${niche.role === 'altar' && beside ? 0 : i}`, mine = own.get(id)
    const chapel = niche.role === 'altar' ? i : chapels.findIndex(c => c.at === at), home = beside ? `Chapel in the ${at}` : chapel ? `Chapel ${chapel + 1}` : 'Lady chapel'
    // Nobody stands on the wall of the chapel whose altar is already his.
    const patron = CHAPELS[Math.max(0, chapel) % CHAPELS.length], pairs = PAIRS.filter(p => !p.includes(patron)), pair = beside ? pairs[chapel % pairs.length] : PAIRS[Math.max(0, chapel) % PAIRS.length]
    const usual = niche.usual ? niche.usual : niche.role === 'saint' ? pair[i % 2] : niche.role === 'jamb' ? list[i % Math.max(1, list.length)] : niche.role === 'trumeau' ? (at === 'north front' ? 'our-lady' : 'christ') : niche.role === 'majesty' ? (at === 'north front' ? 'our-lady' : ['christ', 'our-lady', 'stephen'][i % 3]) : niche.role === 'altar' ? CHAPELS[i % CHAPELS.length] : `${niche.role}-sorrows`
    const door = outside ? doorOf(niche, niches) : ''
    const where = niche.where ? niche.where : niche.role === 'altar' ? (beside ? `${home}, over the altar` : home) : niche.role === 'saint' ? `${home}, ${niche.wall ?? 'side'} wall` : outside ? `${FRONT[at]}, ${niche.role === 'trumeau' ? 'between the doors' : niche.role === 'majesty' ? `over ${door}` : `${door}, ${sideOf(niche, niches)}`}` : 'Beside the Cross'
    // A relief is never stood in a niche, nor a figure hung on a wall or set on a bust's pillar.
    const asked = mine?.who ?? usual, m = masterOf(asked), fit = niche.role === 'corpus' ? !!corpusOf(asked) : corpusOf(asked) ? false : asked === 'none' || (m ? suits(m, niche.role) : !ONLY.includes(niche.role)), who = fit ? asked : usual, scan = masterOf(who)
    out.push({ id, where, niche, who, finish: scan ? barely(scan, mine?.finish) : mine?.finish ?? niche.finish ?? ((outside ? d.statueStone : d.statueInside) as StatueFinish), own: !!mine })
  }
  // The west front comes first, then the porches, the Cross and the chapels.
  const fronts = ['west front', 'south front', 'north front']
  const rank = ({ niche: n, id }: Standing) => { const f = fronts.indexOf(n.at ?? ''); return f >= 0 ? f * 100 + (n.role === 'trumeau' ? 0 : n.role === 'majesty' ? 1 : 2) : n.role === 'corpus' ? 299 + niches.indexOf(n) * 0.001 : n.usual ? 300 + niches.indexOf(n) * 0.001 : n.role === 'altar' ? 500 + chapels.indexOf(n) : n.role === 'saint' ? 500 + chapels.findIndex(c => c.at === n.at) + 0.3 + Number(id.split('/').pop()) * 0.1 : 400 }
  return out.sort((a, b) => rank(a) - rank(b))
}
