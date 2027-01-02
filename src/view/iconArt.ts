import { Bench, type IconContext, type Pot } from './iconBench'
import { clouds, earth, halo, hand, head, person, seated, sprig, wing, type Dress, type Face } from './iconFigures'
import { ANGEL, JESUS, MARY, crucified } from './iconPeople'
import * as T from './iconThings'
import { STORY } from './iconStory'

export type { IconContext } from './iconBench'
export type Art = (g: Bench) => void

const BLUE = ['ruby', 'blue'] as [Pot, Pot], RED = ['blue', 'ruby'] as [Pot, Pot]

/** An Apostle under his arch, carrying the thing he is known by. */
const apostle = (ground: Pot, robe: Pot, mantle: Pot, face: Face, gesture: Dress['gesture'], hold: Art): Art => g => {
  g.ground(ground, ground === 'ruby' ? RED : BLUE); T.arch(g, 56, -44, 66, ground === 'ruby' ? 'sky' : 'rose'); earth(g, 66, 'green', ground === 'ruby' ? 'blue' : 'ruby')
  person(g, 0, -2, 0.92, { robe, mantle, face, gesture, hold: () => hold(g) })
}
/** The instruments of the Passion are borne by angels, as at the Last Judgement. */
const bearer = (ground: Pot, wings: [Pot, Pot], mantle: Pot, hold: Art): Art => g => { g.ground(ground, ground === 'ruby' ? RED : BLUE); clouds(g, -66); earth(g, 66, 'olive', ground === 'ruby' ? 'blue' : 'ruby'); person(g, -8, 0, 0.92, { ...ANGEL, mantle, wings, gesture: 'raise', hold: () => hold(g) }) }

const key = (g: Bench, x: number, y: number, turn: number, pot: Pot) => g.at(x, y, () => { g.bar(0, 12, 0, -34, 4.4, pot, 2); g.cut('M2 -34 L14 -34 L14 -29 L9 -29 L9 -25 L14 -25 L14 -20 L2 -20 Z', pot, 1.9); g.disc(0, 18, 8, pot, 2); g.disc(0, 18, 3, 'deep', 1.6) }, turn)
const axe = (g: Bench) => { g.bar(26, 56, 26, -58, 5, 'amber'); g.cut('M22 -54 L34 -54 C40 -56 46 -62 50 -66 C55 -54 55 -40 50 -28 C44 -34 40 -38 34 -39 L22 -39 Z', 'steel'); g.brush('M47 -60 C50 -50 50 -42 47 -33', 1.2) }
const spear = (g: Bench, x: number, y0: number, y1: number) => { g.bar(x, y0, x, y1 + 14, 3.6, 'gold', 2); g.cut(`M${x} ${y1 - 6} L${x + 6} ${y1 + 8} L${x} ${y1 + 16} L${x - 6} ${y1 + 8} Z`, 'steel', 1.8); g.brush(`M${x} ${y1 - 1} L${x} ${y1 + 13}`, 1) }
export const thornCrown = (g: Bench, x: number, y: number, r: number) => {
  for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, t = a + (k % 2 ? 0.2 : -0.2); g.cut(`M${x + Math.cos(a - 0.12) * r} ${y + Math.sin(a - 0.12) * r} L${x + Math.cos(t) * r * 1.6} ${y + Math.sin(t) * r * 1.6} L${x + Math.cos(a + 0.12) * r} ${y + Math.sin(a + 0.12) * r} Z`, 'gold', 1.3) }
  for (const [q, pot] of [[0, 'green'], [Math.PI / 6, 'olive']] as const) for (let k = 0; k < 6; k++) { const a = q + (k / 6) * Math.PI * 2, b = a + Math.PI / 3 + 0.1, m = (a + b) / 2, P = (n: number, l: number) => `${(x + Math.cos(n) * l).toFixed(1)} ${(y + Math.sin(n) * l).toFixed(1)}`; g.cut(`M${P(a, r * 0.8)} Q${P(m, r * 1.45)} ${P(b, r * 0.8)} L${P(b, r * 0.98)} Q${P(m, r * 1.75)} ${P(a, r * 0.98)} Z`, pot, 1.5) }
}
const evangelist = (ground: Pot, beast: Art, w: [number, number, number], tail: Art): Art => g => { g.ground(ground, ground === 'ruby' ? RED : BLUE); sprig(g, -58, 48, -0.5, 0.95, 'green', ground === 'ruby' ? 'sky' : 'ruby'); tail(g); beast(g); g.at(w[0], w[1], () => wing(g, 'white', ground === 'ruby' ? 'sky' : 'ruby'), 0.35, w[2]) }

const OWN = {
  'chi-rho': g => {
    g.ground('blue', BLUE)
    for (const [a, p] of [[0, 'ruby'], [90, 'gold'], [180, 'ruby'], [270, 'gold']] as const) g.at(0, 0, () => sprig(g, 0, -26, 0, 1.15, 'green', p), (a + (a % 180 ? 0 : 90)) * Math.PI / 180)
    for (const q of [-1, 1]) { g.bar(-46 * q, -52, 46 * q, 52, 13, 'white'); g.pearls(`M${-43 * q} -48.6 L${43 * q} 48.6`, 5) }
    g.cut('M-7 -72 L4 -72 C34 -72 36 -26 5 -26 L6 -37 C20 -37 19 -61 5 -61 L7 74 L-7 74 Z', 'gold'); g.pearls('M0 -64 L0 68', 4.6); g.brush('M10 -67 C28 -64 28 -34 10 -31', 1.3); g.disc(0, 0, 10, 'ruby'); T.star(g, 0, 0, 6, 6, 'white')
  },
  'alpha-omega': g => {
    g.ground('ruby', RED); for (const [x, y, a] of [[-46, -46, -0.8], [46, -46, 0.8], [0, 74, 0]]) sprig(g, x * 0.45, y < 0 ? y * 0.5 : y, a, 0.9, 'green', 'sky')
    T.cross(g, 0, -24, 128, 50, 11, 'gold'); g.pearls('M0 -60 L0 62', 4); g.pearls('M-46 -24 L46 -24', 4); for (const [x, y] of [[0, -66], [-54, -24], [54, -24]]) g.disc(x, y, 8, 'blue')
    g.brush('M-38 -18 L-38 0 M38 -18 L38 0', 1.6); g.cut('M-57 46 L-42 2 L-34 2 L-19 46 L-27 46 L-31 35 L-45 35 L-49 46 Z M-43 27 L-38 13 L-33 27 Z', 'white'); g.cut('M-42 27 L-38 14 L-34 27 Z', 'blue', 1.8); g.pearls('M-39 7 L-52 43', 2.6); g.brush('M-44 0 L-32 0', 2)
    g.cut('M19 46 L19 39 L28 39 C12 24 20 2 38 2 C56 2 64 24 48 39 L57 39 L57 46 L41 46 L41 37 C51 26 48 11 38 11 C28 11 25 26 35 37 L35 46 Z', 'white'); g.brush('M24 22 C24 12 31 6 38 6 C46 6 52 13 52 21', 1.2)
  },
  lamb: g => { g.ground('blue', BLUE); earth(g, 50); sprig(g, -56, 50, -0.35, 1.1, 'green', 'ruby'); sprig(g, 58, 50, 0.3, 0.95, 'green', 'ruby'); T.lamb(g, -5, 0, 1.13, { cross: true, banner: true }); T.chalice(g, 38, 38, 0.62); g.brush('M22 2 Q34 14 38 24', 2.2) },
  pelican: g => {
    g.ground('ruby', RED); T.tree(g, 0, 84, 0.7, 'green'); sprig(g, -30, 66, -1.1, 0.9, 'green', 'sky'); sprig(g, 30, 66, 1.1, 0.9, 'green', 'sky')
    g.cut('M-46 30 C-60 34 -70 44 -74 54 C-60 52 -48 48 -40 42 Z', 'white', 2.2); g.brush('M-48 36 Q-60 42 -68 50 M-44 40 L-56 48', 1.2)
    g.cut('M-48 28 C-40 -2 -12 -20 8 -16 C24 -12 28 8 20 26 C10 42 -30 46 -48 28 Z', 'white', 2.5); g.brush('M8 -6 Q12 -2 16 -7 M6 4 Q11 8 16 3 M4 14 Q9 18 14 13', 1.3)
    g.cut('M4 -8 C-2 -34 8 -62 32 -64 C50 -64 58 -48 52 -38 C44 -44 34 -48 28 -40 C20 -28 26 -12 20 2 Z', 'white', 2.4); g.brush('M12 -14 C10 -34 18 -52 32 -56 M17 -8 C16 -28 22 -44 34 -50', 1.2)
    g.cut('M52 -38 C56 -22 42 -6 18 8 C24 -8 34 -24 42 -42 Z', 'gold', 2); g.brush('M49 -34 C46 -20 36 -6 22 4', 1.2); g.dot(43, -53, 2); g.brush('M38 -54 Q43 -59 48 -53', 1.2)
    g.at(-12, -6, () => wing(g, 'white', 'sky'), 0.75, 1.05); for (const [x, y] of [[20, 12], [14, 20], [25, 21]]) g.cut(`M${x} ${y - 5} C${x - 4} ${y + 2} ${x - 3} ${y + 6} ${x} ${y + 6} C${x + 3} ${y + 6} ${x + 4} ${y + 2} ${x} ${y - 5} Z`, 'ruby', 1.2)
    for (const [x, t] of [[2, -0.2], [24, 0.05], [44, -0.35]]) g.at(x, 48, () => { g.cut('M-9 6 C-10 -10 -7 -20 0 -20 C7 -20 9 -10 9 6 Z', 'white', 1.9); g.cut('M-4 -17 L-1 -29 L4 -18 Z', 'gold', 1.5); g.dot(3, -13, 1.4); g.brush('M-5 -6 Q-3 -3 -1 -6 M1 -4 Q3 -1 5 -4', 1) }, t)
    g.cut('M-26 48 L62 48 C58 62 44 68 18 68 C-6 68 -20 62 -26 48 Z', 'amber', 2.5); g.brush('M-20 52 L4 64 M-8 50 L20 65 M8 51 L-10 63 M24 51 L6 65 M40 51 L20 66 M22 51 L44 62 M56 51 L38 64', 1.5)
  },
  'lion-judah': g => { g.ground('blue', BLUE); earth(g, 50, 'green'); sprig(g, -60, 50, -0.4, 1, 'green', 'white'); sprig(g, 6, 50, 0.15, 0.7, 'green', 'ruby'); T.lion(g, 0, -4, 1.17); g.cut('M29 -52 L25 -73 L34 -65 L41 -77 L47 -65 L57 -71 L54 -50 C46 -56 37 -56 29 -52 Z', 'ruby', 2); g.brush('M32 -57 Q42 -61 53 -56', 1.2) },
  vine: g => {
    g.ground('blue', BLUE)
    const stem = (d: string, w: number) => { g.cut(d, 'amber', 2); void w }
    stem('M-5 82 C-3 56 -20 44 -14 20 C-8 0 8 -8 4 -30 C2 -44 -6 -50 -4 -66 L4 -66 C2 -52 12 -44 13 -30 C16 -4 0 6 -4 22 C-8 42 8 56 6 82 Z', 6)
    for (const q of [-1, 1]) for (const [y, r] of [[34, 27], [-22, 24]]) { g.at(q * 36, y, () => { g.cut(`M${-r - 4} 10 C${-r} ${-r * 0.9} ${r * 0.8} ${-r} ${r} 0 C${r} ${r * 0.8} ${-r * 0.3} ${r * 0.9} ${-r * 0.4} 4 L${-r * 0.22} 3 C${-r * 0.2} ${r * 0.6} ${r * 0.75} ${r * 0.6} ${r * 0.78} 0 C${r * 0.6} ${-r * 0.7} ${-r * 0.7} ${-r * 0.7} ${-r + 1} 12 Z`, 'green', 1.9) }, 0, q, 1) }
    for (const [x, y, a] of [[-44, 60, -2.2], [44, 60, 2.2], [-60, 12, -1.1], [60, 12, 1.1], [-38, -52, -0.7], [38, -52, 0.7], [0, -58, 0], [-62, -28, -1.5], [62, -28, 1.5]]) g.at(x, y, () => { g.cut('M0 8 C-6 10 -13 6 -13 0 L-19 -5 L-12 -9 L-12 -18 L-5 -15 L0 -24 L5 -15 L12 -18 L12 -9 L19 -5 L13 0 C13 6 6 10 0 8 Z', 'olive', 1.9); g.brush('M0 6 L0 -17 M0 -2 L-11 -11 M0 -2 L11 -11 M0 2 L-13 -4 M0 2 L13 -4', 1.1) }, a)
    for (const [x, y] of [[-33, 28], [33, 28], [-34, -27], [34, -27]]) for (const [dx, dy] of [[0, 19], [-4.5, 12], [4.5, 12], [-8.5, 4.5], [0, 4.5], [8.5, 4.5], [-4.5, -3], [4.5, -3]]) { g.disc(x + dx, y + dy, 4.9, 'murrey', 1.4) }
  },
  chalice: g => { g.ground('ruby', RED); T.arch(g, 54, -34, 66, 'sky'); earth(g, 66, 'green', 'blue'); T.altar(g, 0, 28, 38, 38, 'blue'); T.rays(g, 0, -28, 0, Math.PI * 1.875, 18, 32, 16); T.chalice(g, 0, 0, 0.98, true); for (const q of [-1, 1]) { g.bar(q * 29, 23, q * 29, 2, 4, 'gold', 1.8); g.bar(q * 29 - 6, 21, q * 29 + 6, 21, 4, 'gold', 1.6); g.bar(q * 29, 2, q * 29, -13, 3.4, 'white', 1.5); g.cut(`M${q * 29} -25 C${q * 29 + 5} -18 ${q * 29 + 3} -13 ${q * 29} -13 C${q * 29 - 3} -13 ${q * 29 - 5} -18 ${q * 29} -25 Z`, 'gold', 1.4) } },
  dove: g => { g.ground('blue', BLUE); clouds(g, -58); T.rays(g, 0, 2, Math.PI * 0.18, Math.PI * 0.82, 18, 76, 7); halo(g, 0, 16, 22, 'ruby', false); g.at(0, 8, () => { g.cut('M-7 -26 L-17 -52 L-6 -47 L0 -56 L6 -47 L17 -52 L7 -26 Z', 'white', 2.1); g.brush('M-4 -30 L-11 -47 M0 -30 L0 -50 M4 -30 L11 -47', 1.1); for (const q of [-1, 1]) g.at(0, 0, () => { g.cut('M6 -14 C16 -32 34 -40 58 -36 C54 -28 50 -24 44 -20 C34 -16 18 -10 9 2 Z', 'white', 2.2); g.cut('M9 2 C18 -10 34 -16 44 -20 C42 -8 34 4 24 12 C18 14 12 12 8 10 Z', 'white', 2.1); g.brush('M20 -22 Q24 -18 29 -22 M32 -28 Q36 -24 42 -28 M18 -12 Q22 -9 26 -13 M16 4 C22 -4 30 -10 38 -14 M20 9 C26 2 32 -4 38 -7', 1.2) }, 0, q, 1); g.cut('M0 -30 C13 -24 14 -4 9 8 C12 18 6 26 0 27 C-6 26 -12 18 -9 8 C-14 -4 -13 -24 0 -30 Z', 'white', 2.3); g.brush('M-5 -18 Q-2 -14 1 -18 M1 -10 Q4 -6 7 -10 M-7 -8 Q-4 -4 -1 -8 M-3 0 Q0 4 4 0', 1.2); g.cut('M-3.4 25 L3.4 25 L0 35 Z', 'gold', 1.5); g.dot(-4.4, 17, 1.6); g.dot(4.4, 17, 1.6) }) },
  'hand-of-god': g => { g.ground('blue', BLUE); T.rays(g, 0, 4, Math.PI * 0.08, Math.PI * 0.92, 40, 74, 8); halo(g, 0, 10, 40, 'ruby', false); for (const a of [0, Math.PI / 2, Math.PI]) g.at(0, 10, () => g.cut('M-7 0 L7 0 L11 39 L-11 39 Z', 'gold', 2), a - Math.PI / 2); g.cut('M-20 -70 L20 -70 L18 -32 C6 -28 -6 -28 -18 -32 Z', 'green', 2.4); g.fold('M-10 -66 C-8 -52 -10 -42 -12 -33 M0 -66 C2 -52 0 -42 0 -31 M10 -66 C10 -52 12 -42 12 -33', 1.8); g.pearls('M-17 -35 Q0 -28 17 -35', 4.4); hand(g, 0, -26, Math.PI, 3, true); clouds(g, -54) },
  'seven-lamps': g => { g.ground('deep', ['ruby', 'gold']); T.arch(g, 58, -48, 72, 'ruby'); for (let k = -3; k <= 3; k++) { const x = k * 15.4, y = Math.abs(k) * 7 - 26; g.brush(`M${x} ${y - 42} L${x - 6} ${y} M${x} ${y - 42} L${x + 6} ${y} M${x} -66 L${x} ${y - 40}`, 1.7); g.cut(`M${x} ${y - 22} C${x + 6} ${y - 11} ${x + 5} ${y - 2} ${x} ${y - 1} C${x - 5} ${y - 2} ${x - 6} ${y - 11} ${x} ${y - 22} Z`, k % 2 ? 'gold' : 'ruby', 1.7); g.cut(`M${x - 7} ${y} L${x + 7} ${y} C${x + 7} ${y + 10} ${x + 3} ${y + 15} ${x} ${y + 17} C${x - 3} ${y + 15} ${x - 7} ${y + 10} ${x - 7} ${y} Z`, 'gold', 1.9); g.brush(`M${x - 5} ${y + 4} L${x + 5} ${y + 4}`, 1) } T.altar(g, 0, 36, 38, 34, 'ruby') },
  matthew: evangelist('ruby', g => { g.at(-14, -14, () => wing(g, 'white', 'sky'), 0.1, 1.05); g.at(15, -14, () => wing(g, 'white', 'sky'), -0.1, -1.05); person(g, 0, 20, 1.02, { robe: 'white', mantle: 'green', face: { hair: 'amber', halo: 'gold' }, gesture: 'breast', hold: () => T.scroll(g, 36, -8, 26, 0.35) }) }, [0, 200, 0.01], () => {}),
  mark: evangelist('blue', g => { halo(g, 44, -34, 26, 'ruby'); T.lion(g, 0, 0, 1.08) }, [-4, -4, 1.02], g => T.scroll(g, 2, 60, 46, -0.05)),
  luke: evangelist('ruby', g => { halo(g, 44, -30, 26, 'gold'); T.ox(g, 0, 4, 1.05) }, [-2, -2, 1.02], g => T.scroll(g, 2, 62, 46, 0.04)),
  john: g => { g.ground('blue', BLUE); sprig(g, -62, 40, -0.5, 0.8, 'green', 'ruby'); sprig(g, 62, 40, 0.5, 0.8, 'green', 'ruby'); halo(g, 5, -47, 25, 'ruby'); T.eagle(g, 0, -4, 1.16); T.scroll(g, 0, 62, 48, 0.03); g.brush('M-10 52 L-13 60 M-7 53 L-7 61 M8 53 L7 61 M11 52 L14 60', 2.4) },
  keys: apostle('blue', 'green', 'gold', { hair: 'white', beard: 'short' }, 'bless', g => { key(g, 31, -28, 0.25, 'white'); key(g, 23, -28, -0.12, 'gold') }),
  ark: g => {
    g.ground('blue', BLUE); g.cut('M-40 -2 L-40 -28 L40 -28 L40 -2 Z', 'gold', 2.4); g.cut('M-48 -26 L-32 -48 L32 -48 L48 -26 Z', 'ruby', 2.4); g.brush('M-38 -36 L38 -36 M-30 -46 L-34 -28 M-16 -46 L-18 -28 M0 -46 L0 -28 M16 -46 L18 -28 M30 -46 L34 -28', 1.4)
    for (const x of [-26, 0, 26]) { g.cut(`M${x - 9} -2 L${x - 9} -16 C${x - 7} -25 ${x + 7} -25 ${x + 9} -16 L${x + 9} -2 Z`, 'deep', 2) } head(g, -27, -8, 0.5, { halo: null, veil: 'white' }); head(g, -1, -10, 0.6, { halo: null, hair: 'white', beard: 'long' }); T.ox(g, 22, -4, 0.3)
    g.cut('M-72 -14 C-62 2 -50 6 0 6 C50 6 62 2 72 -14 C74 14 58 36 34 38 L-34 38 C-58 36 -74 14 -72 -14 Z', 'amber', 2.6); g.brush('M-68 2 C-46 14 46 14 68 2 M-62 14 C-42 24 42 24 62 14 M-52 25 C-36 32 36 32 52 25 M-36 10 L-34 20 M-10 12 L-10 22 M18 12 L18 22 M42 10 L40 19', 1.5)
    T.water(g, 32); T.dove(g, 14, -60, 0.6, 0.1, true); sprig(g, -10, -58, -1.4, 0.42, 'green', 'green')
  },
  visitation: g => { g.ground('ruby', RED); T.arch(g, 58, -44, 62, 'sky'); earth(g, 62, 'green', 'blue'); person(g, -20, 1, 0.82, { ...MARY, reach: 'out' }); person(g, 22, 1, 0.82, { robe: 'white', mantle: 'green', face: { veil: 'gold', halo: 'sky' }, reach: 'down', gesture: 'breast' }, true) },
  maria: g => { g.ground('ruby', RED); T.arch(g, 58, -44, 64, 'sky'); earth(g, 64, 'green', 'blue'); g.at(0, 0, () => person(g, 0, 3, 0.86, { ...MARY, robe: 'white', face: { ...MARY.face, crown: true }, gesture: 'raise', reach: 'up' })); T.star(g, -34, -46, 7, 6, 'white'); T.star(g, 32, -56, 7, 6, 'white') },
  magi: g => {
    g.ground('blue', BLUE); earth(g, 62); T.star(g, 44, -52, 17, 8, 'gold'); T.rays(g, 44, -52, 1.2, 2.2, 18, 34, 3)
    const king = (x: number, robe: Pot, mantle: Pot, face: Face, o: Partial<Dress>) => person(g, x, 4, 0.78, { robe, mantle, face: { halo: null, crown: true, ...face }, ...o })
    king(-44, 'gold', 'green', { hair: 'brown' }, { gesture: 'raise' }); king(-8, 'white', 'ruby', { hair: 'amber', beard: 'short' }, { reach: 'up' }); king(32, 'green', 'rose', { hair: 'white', beard: 'long' }, { gesture: 'breast', hold: () => T.chalice(g, 26, -28, 0.6) })
  },
  lily: g => { g.ground('ruby', RED); earth(g, 64, 'green', 'blue'); for (const [x, t, s] of [[-54, -0.3, 1.3], [56, 0.25, 1.05]]) sprig(g, x, 64, t, s, 'green', 'white'); person(g, 0, 1, 0.9, { ...MARY, face: { ...MARY.face, crown: true }, gesture: 'breast', hold: () => { g.bar(26, 34, 26, -18, 2.6, 'green', 1.6); sprig(g, 26, -16, 0.05, 1.2, 'green', 'white') } }) },
  garden: g => {
    g.ground('sky', RED); T.tree(g, -44, 44, 0.86, 'green', 'ruby'); T.tree(g, 44, 44, 0.86, 'olive', 'gold'); person(g, 0, -4, 0.86, { robe: 'white', mantle: 'ruby', face: { veil: 'white', halo: 'gold' }, gesture: 'breast', hold: () => sprig(g, 26, -10, 0, 0.8, 'green', 'white') })
    for (let i = 0; i < 6; i++) { const x = -78 + i * 26; g.cut(`M${x} 80 L${x} 36 L${x + 8} 36 L${x + 8} 43 L${x + 17} 43 L${x + 17} 36 L${x + 26} 36 L${x + 26} 80 Z`, i % 2 ? 'white' : 'rose', 2.3) } g.brush('M-74 52 L-20 52 M20 52 L74 52 M-70 62 L-20 62 M20 62 L70 62 M-64 43 L-64 52 M-44 43 L-44 52 M44 43 L44 52 M64 43 L64 52 M-54 52 L-54 62 M-32 52 L-32 62 M32 52 L32 62 M54 52 L54 62', 1.2); g.cut('M-15 82 L-15 52 C-10 38 10 38 15 52 L15 82 Z', 'gold', 2.4); g.cut('M-9 82 L-9 55 C-6 46 6 46 9 55 L9 82 Z', 'amber', 2); g.brush('M0 49 L0 80 M-7 60 L7 60 M-7 70 L7 70', 1.4)
  },
  'twelve-stars': g => { g.ground('blue', ['ruby', 'gold']); T.rays(g, 0, 8, 0, Math.PI * 1.9, 26, 54, 20, 'gold'); person(g, 0, 7, 0.76, { ...MARY, robe: 'gold', mantle: 'ruby', face: { veil: 'white', halo: 'gold' }, gesture: 'breast', reach: 'out' }); g.cut('M-34 54 C-24 74 24 74 34 54 C18 64 -18 64 -34 54 Z', 'white', 2.2); for (let k = 0; k < 12; k++) { const a = Math.PI + (k / 11) * Math.PI; T.star(g, Math.cos(a) * 58, -16 + Math.sin(a) * 52, 7, 6, 'white') } },
  thorns: bearer('blue', ['gold', 'ruby'], 'green', g => thornCrown(g, 38, -26, 17)),
  scourges: bearer('ruby', ['white', 'gold'], 'blue', g => { g.bar(42, 62, 42, -52, 12, 'white'); g.cut('M33 -52 L51 -52 L54 -62 L30 -62 Z', 'gold', 2); g.brush('M38 -46 L38 54 M46 -46 L46 54', 1); g.bar(12, 8, 32, -26, 4.4, 'amber'); for (const [x, y] of [[62, -40], [58, -52], [66, -26]]) { g.brush(`M32 -26 Q${x - 18} ${y - 6} ${x} ${y}`, 3.2); g.disc(x, y, 3.6, 'gold', 1.4) } g.brush('M34 6 L50 14 M34 12 L50 20', 2.6) }),
  nails: bearer('blue', ['sky', 'white'], 'ruby', g => { for (const [x, t] of [[27, -0.12], [38, 0.22], [49, 0.56]]) g.at(x, -22 + (x - 27) * 0.4, () => { g.cut('M-3.4 -26 L3.4 -26 L2 14 L0 24 L-2 14 Z', 'steel', 1.8); g.cut('M-8 -34 L8 -34 L6 -26 L-6 -26 Z', 'steel', 1.8); g.brush('M0 -24 L0 14', 0.9) }, t) }),
  'lance-sponge': bearer('ruby', ['gold', 'white'], 'blue', g => { T.cross(g, 44, -26, 88, 20, 8, 'green'); spear(g, 26, 58, -68); g.at(36, -4, () => { g.bar(0, 48, 0, -46, 3.4, 'amber', 1.8); g.oval(0, -52, 8, 9, 'gold', 1.8); g.dot(-3, -54, 1.2); g.dot(3, -51, 1.2); g.dot(0, -48, 1.1) }, 0.3) }),
  andrew: apostle('blue', 'green', 'murrey', { hair: 'white', beard: 'long' }, 'book', g => { g.bar(8, -48, 50, 20, 6, 'gold'); g.bar(50, -48, 8, 20, 6, 'gold') }),
  'james-great': apostle('ruby', 'white', 'green', { beard: 'long' }, 'book', g => { g.bar(26, 66, 26, -60, 4.4, 'amber'); g.disc(26, -62, 5, 'gold', 1.9); g.cut('M12 14 L38 12 L40 34 L12 36 Z', 'brown', 2.1); g.cut('M20 31 L30 31 C38 26 38 18 33 16 C30 12 20 12 17 16 C12 18 12 26 20 31 Z', 'white', 1.8); g.brush('M25 30 L25 15 M23 30 L18 18 M27 30 L32 18 M22 30 L15 23 M28 30 L35 23', 1) }),
  'john-apostle': apostle('blue', 'white', 'ruby', { hair: 'amber' }, 'bless', g => { T.chalice(g, 26, -26, 0.94); g.cut('M20 -38 C14 -46 20 -54 28 -52 C34 -51 32 -58 26 -58 C22 -58 18 -62 22 -66 C30 -68 40 -62 38 -52 C36 -44 27 -47 26 -43 L27 -38 Z', 'green', 1.9); g.dot(26, -62.6, 1.1) }),
  philip: apostle('ruby', 'gold', 'blue', { beard: 'short' }, 'bless', g => { T.cross(g, 26, -48, 100, 12, 5, 'gold'); for (const [x, y] of [[14, 6], [27, 5], [40, 7], [20, 14], [34, 15]]) T.loaf(g, x, y, 7) }),
  bartholomew: apostle('blue', 'rose', 'white', { beard: 'long' }, 'book', g => { g.cut('M20 -20 L20 -50 C21 -60 28 -66 34 -68 C37 -50 36 -34 32 -20 Z', 'steel'); g.brush('M31 -58 C32 -44 31 -34 29 -24', 1.2); g.bar(18, -18, 35, -18, 5, 'gold'); g.bar(26, -14, 26, 6, 7, 'ruby') }),
  thomas: apostle('ruby', 'green', 'white', { hair: 'amber' }, 'book', g => { spear(g, 26, 64, -68); g.cut('M34 -40 L40 -40 L40 -6 L64 -6 L64 0 L34 0 Z', 'gold', 2); g.brush('M36 -34 L39 -34 M36 -26 L39 -26 M36 -18 L39 -18 M46 -2 L46 -5 M54 -2 L54 -5', 1) }),
  'matthew-apostle': apostle('blue', 'gold', 'rose', { hair: 'white', beard: 'short' }, 'book', g => { g.brush('M24 -12 L20 4 M30 -12 L36 4', 2.6); g.cut('M18 2 L38 2 C42 8 48 14 46 24 C42 32 14 32 11 24 C10 14 14 8 18 2 Z', 'brown', 2.2); g.bar(17, 4, 39, 4, 5, 'ruby', 1.8); for (const [x, y] of [[22, 19], [35, 19], [28, 26]]) g.disc(x, y, 3.8, 'gold', 1.3) }),
  'james-less': apostle('ruby', 'white', 'sky', { beard: 'short' }, 'book', g => { g.cut('M22.6 50 L29.4 50 L29 -18 C38 -28 38 -50 32 -60 C28 -65 24 -65 20 -60 C14 -50 14 -28 23 -18 Z', 'amber', 2.3); g.brush('M20 -30 C18 -42 20 -52 23 -57 M32 -30 C34 -42 32 -52 29 -57 M26 -24 L26 -54', 1.2) }),
  simon: apostle('blue', 'olive', 'ruby', { bald: true, hair: 'white', beard: 'long' }, 'book', g => { let d = 'M20 46 L20 -58 L32 -58'; for (let k = 0; k < 13; k++) d += ` L${39} ${-54 + k * 7.6} L${32} ${-50.4 + k * 7.6}`; g.cut(d + ' L32 46 Z', 'steel', 2.2); g.brush('M25 -52 L25 40', 1.1); g.bar(17, -62, 40, -62, 6, 'amber'); g.bar(17, 49, 40, 49, 6, 'amber') }),
  jude: apostle('ruby', 'gold', 'green', { hair: 'brown', beard: 'long' }, 'book', g => { g.bar(26, 66, 26, -46, 4.4, 'amber'); g.cut('M22 -46 L26 -72 L30 -46 Z', 'steel', 2); g.cut('M29 -44 L38 -44 C44 -50 50 -50 54 -48 C49 -38 49 -28 55 -18 C48 -18 42 -20 38 -26 L29 -26 Z', 'steel', 2); g.cut('M23 -42 L8 -36 L23 -28 Z', 'steel', 2) }),
  matthias: apostle('blue', 'white', 'gold', { hair: 'white', beard: 'short' }, 'book', axe),
  paul: apostle('ruby', 'green', 'sky', { bald: true, beard: 'long' }, 'book', g => { g.at(26, -13, () => { g.cut('M-3.6 8 L-3 62 L0 72 L3 62 L3.6 8 Z', 'steel', 2); g.brush('M0 12 L0 62', 1.1); g.bar(-13, 7, 13, 7, 4.6, 'gold', 1.9); g.disc(0, -11, 4.6, 'gold', 1.7) }) }),
  majesty: g => {
    g.ground('ruby', RED); g.cut('M0 -82 C58 -46 58 46 0 82 C-58 46 -58 -46 0 -82 Z', 'white', 2.8); g.cut('M0 -75 C50 -42 50 42 0 75 C-50 42 -50 -42 0 -75 Z', 'blue', 2.4); g.pearls('M0 -78 C54 -44 54 44 0 78 C-54 44 -54 -44 0 -78', 4)
    T.star(g, -32, 26, 5, 6, 'white'); T.star(g, 33, 26, 5, 6, 'white'); seated(g, 0, 5, 0.8, { ...JESUS, left: 'bless', right: () => { g.cut('M16 -30 L34 -30 L34 -6 L16 -6 Z', 'ruby', 2); g.brush('M19 -27 L31 -27 L31 -9 L19 -9 L19 -27 M25 -25 L25 -11 M20 -18 L30 -18', 1.1) } })
    g.at(-58, -34, () => T.eagle(g, 0, 0, 0.3)); person(g, 58, -30, 0.32, { ...ANGEL, feet: 'none', kneel: true }, true); T.lion(g, -56, 38, 0.36, 'gold', 'amber'); T.ox(g, 57, 38, 0.36, 'brown', false, true)
  },
  crucifixion: g => {
    g.ground('blue', BLUE); earth(g, 64); g.disc(-46, -48, 9, 'ruby'); g.brush('M-49 -50 L-47 -49 M-44 -50 L-42 -49 M-49 -44 Q-46 -46 -43 -44', 1.2); g.cut('M50 -58 C40 -56 40 -40 50 -38 C44 -44 44 -52 50 -58 Z', 'white', 2)
    crucified(g, 0, 0, 1); person(g, -45, 14, 0.66, { ...MARY, gesture: 'breast' }); person(g, 45, 14, 0.66, { robe: 'green', mantle: 'ruby', face: { hair: 'amber', halo: 'gold' }, gesture: 'book' }, true)
  },
  'virgin-child': g => {
    g.ground('ruby', RED); for (const q of [-1, 1]) { g.bar(q * 50, 66, q * 50, -30, 6, q < 0 ? 'white' : 'sky'); g.cut(`M${q * 50 - 7} -30 L${q * 50 + 7} -30 L${q * 50} -48 Z`, 'gold', 2) }
    seated(g, 0, 5, 0.92, { robe: 'white', mantle: 'sky', face: { veil: 'white', halo: 'blue', crown: true } })
    g.at(3, 8, () => { g.cut('M-9 -10 C-14 4 -14 16 -12 26 L-8 32 L8 32 L13 24 C14 12 12 0 9 -10 Z', 'gold', 2.1); g.fold('M-6 28 C-6 14 -4 4 -1 -4 M2 29 C3 16 3 6 4 -4 M8 26 C9 14 8 4 7 -4', 1.3); g.cut('M-8 31 L-2 31 L-4 40 L-11 41 Z', 'flesh', 1.4); g.cut('M2 31 L8 31 L11 40 L4 41 Z', 'flesh', 1.4); g.cut('M-8 -8 C-15 -4 -19 -2 -21 -4 L-19 3 C-13 5 -9 3 -7 1 Z', 'gold', 1.6); hand(g, -20, -2, -0.9, 0.62, true); head(g, 0, -19, 0.68, { hair: 'amber', halo: 'gold', cross: true }) })
    hand(g, -17, 30, 1.25, 0.85); hand(g, 21, 27, -1.25, 0.85)
  },
  annunciation: g => { g.ground('blue', BLUE); T.arch(g, 58, -44, 62); earth(g, 62); T.rays(g, -4, -66, 0.75, 1.15, 14, 46, 3); T.dove(g, -8, -58, 0.42, 0.75); person(g, -29, 1, 0.82, { ...ANGEL, mantle: 'ruby', wings: ['white', 'gold'], gesture: 'bless' }); T.scroll(g, 6, -2, 19, -0.5); sprig(g, 5, 62, 0, 1.05, 'green', 'white'); person(g, 34, 1, 0.82, { ...MARY, robe: 'white', mantle: 'rose', gesture: 'raise' }, true) },
  jesse: g => {
    g.ground('blue', BLUE); g.cut('M-62 50 L62 50 L68 66 L-68 66 Z', 'gold', 2.3); g.pearls('M-60 58 L60 58', 4)
    g.cut('M-4 46 C-6 20 -4 0 -4 -20 L4 -20 C4 0 6 20 4 46 Z', 'green', 2.2)
    for (const q of [-1, 1]) g.at(0, 0, () => { g.cut('M3 30 C26 34 48 22 50 2 C52 -18 34 -28 22 -18 C14 -10 20 4 30 0 C24 -2 24 -12 32 -12 C42 -12 44 0 38 10 C30 22 16 22 3 20 Z', 'green', 2.1); sprig(g, 50, 6, 0.9, 0.72, 'green', 'ruby'); sprig(g, 46, -14, 0.5, 0.72, 'green', 'white'); sprig(g, 30, 22, 2.3, 0.55, 'green', 'gold') }, 0, q, 1)
    seated(g, 0, -14, 0.7, { robe: 'white', mantle: 'ruby', left: 'bless', throne: 'green', face: { beard: 'short', halo: 'gold', cross: true } }); for (const [x, y] of [[-20, -64], [20, -64]]) T.dove(g, x, y, 0.3, 0.3, x > 0)
    jesse(g)
  },
  michael: g => {
    g.ground('ruby', RED); earth(g, 68, 'green', 'blue')
    g.cut('M-72 34 C-60 26 -46 30 -40 42 C-30 58 0 44 18 48 C40 52 48 38 40 30 C34 24 28 34 34 36 C24 40 22 22 38 20 C58 20 64 44 48 56 C30 68 10 58 -8 62 C-30 68 -48 62 -54 48 L-68 52 L-60 44 L-76 42 Z', 'green', 2.5); g.brush('M-64 34 Q-60 30 -56 34 M-70 42 L-60 41 M-30 56 Q-26 50 -20 54 M-14 56 Q-8 50 -4 54 M4 54 Q10 49 16 52 M22 54 Q28 50 34 52', 1.6); g.dot(-60, 35.6, 1.7); g.cut('M-50 32 L-48 20 L-42 34 Z', 'green', 1.8); g.at(6, 50, () => { g.cut('M0 0 C-6 -12 2 -24 12 -26 C12 -16 14 -8 10 2 Z', 'olive', 1.9) })
    person(g, 6, -8, 0.88, { robe: 'white', mantle: 'blue', wings: ['gold', 'white'], face: { hair: 'amber', halo: 'gold' }, hold: () => { g.cut('M20 -36 L46 -36 C46 -14 40 0 33 6 C26 0 20 -14 20 -36 Z', 'gold', 2.3); g.cut('M30.6 -34 L35.4 -34 L35.4 0 L33 3 L30.6 0 Z', 'ruby', 1.2); g.cut('M22 -26 L44 -26 L44 -21 L22 -21 Z', 'ruby', 1.2) } })
    g.bar(-6, -56, -60, 40, 4, 'gold', 2.2); g.at(-22, -28, () => { hand(g, 4, 6, -0.6, 0.9) })
  },
  'censing-angel': g => { g.ground('blue', BLUE); clouds(g, -64); earth(g, 66); T.altar(g, 50, 32, 22, 36, 'ruby'); person(g, -18, 0, 0.92, { ...ANGEL, mantle: 'rose', wings: ['ruby', 'gold'], gesture: 'raise', reach: 'out' }); g.brush('M22 -20 L28 6 M22 -20 L36 5 M22 -20 L32 4', 1.5); g.at(32, 12, () => { g.cut('M-9 0 C-8 -10 8 -10 9 0 Z', 'gold', 1.8); g.cut('M-9 0 L9 0 C8 10 -8 10 -9 0 Z', 'gold', 1.8); g.dot(-3, -3); g.dot(3, -3); g.brush('M-6 4 L6 4', 1) }); for (const [x, y, s] of [[40, -8, 1], [48, -26, 1.2], [42, -46, 1.3]]) g.at(x, y, () => g.cut('M-3 12 C-12 6 -8 -4 0 -4 C-4 -12 8 -14 8 -6 C14 0 8 10 2 8 Z', 'white', 1.8), 0, s * 0.8) },
} satisfies Record<string, Art>

const jesse = (g: Bench) => g.at(6, 46, () => {
  g.cut('M-62 -2 C-66 -16 -56 -22 -44 -16 L-34 -4 L-38 8 L-60 10 Z', 'white', 2.2); g.cut('M56 -6 L70 -10 C74 -6 74 0 70 3 L56 5 Z', 'flesh', 1.6)
  g.cut('M-30 -14 C-10 -20 20 -16 60 -9 L58 8 C30 11 -10 11 -34 8 Z', 'rose', 2.4); g.cut('M-28 -14 C-10 -22 16 -16 26 -12 C34 -2 28 6 20 8 C0 8 -20 2 -28 -14 Z', 'olive', 2.4); g.fold('M-20 -13 C-8 -4 8 2 22 2 M-6 -16 C4 -8 16 -5 26 -5 M32 -10 Q44 -4 56 -3 M32 2 Q44 5 56 4', 1.6); head(g, -44, -8, 0.82, { hair: 'white', beard: 'long', halo: null })
})

/** The ark and the star were painted before the story needed them, and it calls them by other names. */
export const ART = { ...OWN, ...STORY, 'noe-ark': OWN.ark, 'star-of-jacob': OWN.magi }
export type IconId = keyof typeof ART
export const ICON_IDS = Object.keys(ART) as IconId[]

/** Paints one medallion, centred on 0,0 in radius r. Leaves the context as it found it. */
export function paintIcon(ctx: IconContext, id: IconId, r: number, came = 1) {
  ctx.save(); ctx.scale(r / 100, r / 100)
  const g = new Bench(ctx, id, came)
  ART[id](g); g.finish()
  ctx.restore()
}
