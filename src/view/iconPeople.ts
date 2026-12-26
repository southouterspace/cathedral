import type { Bench, Pot } from './iconBench'
import { crowd, halo, hand, head, person, type Dress, type Face } from './iconFigures'
import { cross } from './iconThings'

/** Dress stays the same from picture to picture, so that a person met in one window is known again in the next. */
export const JESUS = { robe: 'green', mantle: 'murrey', face: { beard: 'short', halo: 'gold', cross: true } } satisfies Dress
export const RISEN = { robe: 'white', mantle: 'ruby', face: { beard: 'short', halo: 'gold', cross: true } } satisfies Dress
export const MARY = { robe: 'rose', mantle: 'sky', face: { veil: 'white', halo: 'gold' } } satisfies Dress
export const ANGEL = { robe: 'white', mantle: 'green', face: { hair: 'amber', halo: 'gold' }, wings: ['gold', 'sky'] } satisfies Dress
export const MOSES = { robe: 'white', mantle: 'gold', face: { hair: 'white', beard: 'long', halo: 'sky' } } satisfies Dress
export const ABRAHAM = { robe: 'green', mantle: 'rose', face: { hair: 'white', beard: 'long', halo: 'gold' } } satisfies Dress
export const PETER = { robe: 'green', mantle: 'gold', face: { hair: 'white', beard: 'short', halo: 'sky' } } satisfies Dress
export const JOSEPH = { robe: 'olive', mantle: 'amber', face: { hair: 'white', beard: 'short', halo: 'sky' } } satisfies Dress
export const BAPTIST = { robe: 'brown', mantle: 'green', face: { beard: 'long', halo: 'gold' } } satisfies Dress

export const YOUNG: Face = { hair: 'amber', halo: null }, MAN: Face = { beard: 'short', halo: null }, OLD: Face = { hair: 'white', beard: 'long', halo: null }, WOMAN: Face = { veil: 'white', halo: null }, KING: Face = { beard: 'short', halo: null, crown: true }
export const saints = (...n: Face[]): Face[] => n.map((f, i) => ({ ...f, halo: (['sky', 'gold', 'ruby', 'green'] as Pot[])[i % 4] }))

/** Standing, or kneeling, with the ground at `e`. */
export const stand = (g: Bench, x: number, s: number, o: Dress, flip = false, e = 63) => person(g, x, e - 74 * s, s, o, flip)
export const kneel = (g: Bench, x: number, s: number, o: Dress, flip = false, e = 63) => person(g, x, e - 44 * s, s, { ...o, kneel: true }, flip)
export const folk = (g: Bench, x: number, s: number, faces: Face[], robes: Pot[], flip = false, e = 63, w = 17) => crowd(g, x, e - 68 * s, s, faces, robes, flip, w)

/** What a man wears on his head tells his trade: a soldier's helmet, a priest's cap. Call it after the figure, with the same numbers. */
export function hat(g: Bench, x: number, y: number, s: number, kind: 'helm' | 'cap', flip = false) {
  g.at(x, y, () => {
    if (kind === 'helm') { g.cut('M-14 -58 C-16 -84 -2 -90 2 -92 C12 -86 15 -74 12.6 -60 C4 -66 -6 -65 -14 -58 Z', 'steel', 2.1); g.cut('M-15 -60 C-6 -68 5 -68 13.6 -62 L13 -57 C5 -62 -6 -62 -14 -54 Z', 'gold', 1.4); g.brush('M1 -89 L1 -68 M-9 -80 Q-10 -72 -10 -66', 1.1) }
    else { g.cut('M-13 -60 C-16 -72 -10 -78 -6 -80 L1 -94 L8 -80 C13 -77 15 -70 12.6 -61 C4 -67 -6 -67 -13 -60 Z', 'white', 2.1); g.cut('M-14 -61 C-6 -69 5 -69 13.6 -63 L13 -58 C5 -63 -6 -63 -13 -55 Z', 'gold', 1.4); g.brush('M1 -90 L1 -68 M-7 -78 Q-3 -73 -4 -67 M8 -78 Q5 -73 6 -67', 1.1) }
  }, 0, flip ? -s : s, s)
}
export const soldier = (g: Bench, x: number, s: number, mantle: Pot, o: Partial<Dress> = {}, flip = false, e = 63) => { stand(g, x, s, { robe: 'steel', mantle, face: MAN, ...o }, flip, e); hat(g, x, e - 74 * s, s, 'helm', flip) }
export const priest = (g: Bench, x: number, s: number, robe: Pot, mantle: Pot, o: Partial<Dress> = {}, flip = false, e = 63) => { stand(g, x, s, { robe, mantle, face: OLD, ...o }, flip, e); hat(g, x, e - 74 * s, s, 'cap', flip) }

/** Christ on the cross, which is green because it is living wood. Without his halo it is one of the two crucified with him. */
export function crucified(g: Bench, x: number, y: number, s: number, thief = false) {
  g.at(x, y, () => {
    cross(g, 0, -42, 112, 48, 9, thief ? 'amber' : 'green'); if (!thief) halo(g, -2, -52, 17, 'gold', true)
    g.cut('M-11 -34 C-24 -34 -34 -42 -46 -46 L-48 -40 C-38 -32 -26 -22 -14 -20 Z', 'flesh', 1.9); g.cut('M11 -34 C24 -34 34 -42 46 -46 L48 -40 C38 -32 26 -22 14 -20 Z', 'flesh', 1.9); hand(g, -46, -43, -1.2, 0.62); hand(g, 46, -43, 1.2, 0.62)
    g.cut('M-13 -36 C-16 -24 -12 -12 -9 -2 C-9 4 -11 8 -10 12 L13 12 C14 6 12 0 10 -4 C14 -14 16 -26 12 -36 C6 -40 -6 -40 -13 -36 Z', 'flesh', 2.1); g.brush('M-9 -26 Q-4 -21 0 -25 Q5 -21 9 -26 M0 -24 L1 6 M-7 -16 Q-3 -13 0 -16 M2 -16 Q6 -13 9 -16 M-6 -9 Q-3 -7 0 -9 M2 -9 Q5 -7 8 -9', 1.1)
    g.cut('M-9 26 C-8 38 -5 46 -5 56 L-6 66 L6 67 L7 54 C8 44 12 36 12 26 Z', 'flesh', 1.9); g.brush('M1 28 C0 40 1 48 0 62 M-5 40 L-2 41 M4 40 L8 39', 1.1); g.cut('M-12 8 C-4 13 8 12 15 7 C18 18 16 28 17 36 L9 31 L4 36 C-2 32 -8 32 -13 34 C-12 24 -14 16 -12 8 Z', 'white', 2); g.fold('M-8 14 C-6 20 -8 26 -9 30 M0 14 C2 20 0 26 -1 30 M8 13 C10 20 8 26 6 31 M14 12 C16 20 14 28 14 31', 1.2)
    head(g, -3, -52, 0.82, { halo: null, hair: thief ? 'amber' : 'brown', beard: 'short', down: !thief })
    if (thief) g.brush('M-34 -46 L-30 -30 M-38 -46 L-34 -30 M34 -46 L30 -30 M38 -46 L34 -30 M-8 58 L9 62 M-8 62 L9 58', 1.8)
    else { for (const [a, b] of [[-49, -46], [49, -46], [1, 61]]) g.disc(a, b, 2, 'steel', 1); g.cut('M-8 -14 C-10 -10 -9 -4 -7 0 C-4 -4 -4 -10 -8 -14 Z', 'ruby', 1) }
  }, 0, s)
}
