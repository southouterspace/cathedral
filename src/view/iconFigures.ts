import type { Bench, Pot } from './iconBench'

/** People, beasts and leaves in the manner of the Chartres workshops, facing right; turn them with a scale of -1. */
export interface Face { hair?: Pot; beard?: 'short' | 'long'; bald?: boolean; veil?: Pot; halo?: Pot | null; cross?: boolean; crown?: boolean; down?: boolean }

export function halo(g: Bench, x: number, y: number, r: number, pot: Pot, cross = false) {
  g.disc(x, y, r, pot, 2.6)
  let d = ''; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * r * 0.86).toFixed(1)} ${(y + Math.sin(a) * r * 0.86).toFixed(1)}` }
  if (cross) for (const a of [-1.75, -0.1, 3.05]) { const n = 0.2; g.cut(`M${x} ${y} L${x + Math.cos(a - n) * r} ${y + Math.sin(a - n) * r} L${x + Math.cos(a + n) * r} ${y + Math.sin(a + n) * r} Z`, pot === 'ruby' ? 'white' : 'ruby', 1.6) }
  g.brush(d, 1.1, 0.8)
}

/** A head in three-quarter view, about 34 tall with its hair, centred on the brow. */
export function head(g: Bench, x: number, y: number, s = 1, o: Face = {}) {
  if (o.halo !== null) halo(g, x + 1 * s, y - 1 * s, 19.5 * s, o.halo ?? 'ruby', o.cross)
  g.at(x, y, () => {
    const hair = o.hair ?? 'brown'
    if (o.veil) { g.cut('M-15 24 C-17 8 -17 -18 1 -19.5 C15 -19 14 -6 13 2 C13 12 14 18 13 24 Z', o.veil, 2.2) }
    else g.cut('M-11 13 C-17 0 -14 -19 1 -20 C13 -20 15 -10 12.5 -3 L10 8 L-6 14 Z', hair, 2.2)
    g.cut('M-6 6 L-6 21 L7 21 L6 10 Z', 'flesh', 1.4)
    g.cut('M-8.5 -7 C-8 -15 8 -16.5 10.6 -8 C10 -5.4 9.6 -4 10.9 -1 C11.6 3 10.6 7 9 10.4 C7.4 14.4 3 15.6 0 14.2 C-5 12 -8.4 5 -8.5 -7 Z', 'flesh', 1.5)
    g.wash('M-8 -4 C-7 6 -4 12 1 14 C-1 8 -4 4 -4.6 -2 Z', 0.2); g.wash('M3 -6 C2 -2 3.4 2 5 4 L6.4 3.4 C4.6 0 4 -3 4.4 -6 Z', 0.22)
    if (o.beard) {
      const long = o.beard === 'long'
      g.cut(long ? 'M-8.6 2 C-6 9 -3 9 0 6.6 C3 5 7.6 5.4 10.4 6.6 C12 14 9 25 4 30 C-3 26 -9 15 -8.6 2 Z' : 'M-8.6 2 C-6 8 -3 8.4 0 6.6 C3 5 7.6 5.4 10.4 6.6 C11 12 8 18.5 4 19.5 C-3 18.5 -8 12 -8.6 2 Z', hair, 1.5)
      g.brush(long ? 'M-6 9 Q-3 18 2 25 M-2 11 Q0 20 4 27 M2 12 Q4 19 5 25 M7 11 Q7.6 17 6 22' : 'M-5 9 Q-2 15 2 18 M-1 11 Q1 15 4 18 M7 11 Q7.4 14 6 17', 0.9)
    }
    // Heavy lids and a long nose: the whole expression is in six strokes.
    const e = o.down ? 0.8 : 0
    g.brush('M-6.4 -5.4 Q-2 -9.4 3 -6 M4.8 -6.2 Q8 -8.4 10.3 -5.6', 1.5)
    g.brush(`M3 -6 C3.4 -2 5 1.2 7 3.4 M7 3.4 C6.6 5 4.8 4.9 3.6 4.3`, 1.25)
    g.brush(`M-5.6 ${-2 + e} Q-1.8 ${-5.4 + e} 1.9 ${-2 + e} M5.6 ${-2.5 + e} Q7.8 -5 9.9 -2.5`, 1.35); g.brush(`M-4.6 -1 Q-1.8 0.7 1.2 -1.2 M6 -1.6 Q7.8 -0.2 9.4 -1.7`, 0.8)
    g.dot(-0.9, -2.3 + e, 1.35); g.dot(8.1, -2.6 + e, 1.2)
    g.brush('M1.4 8 Q4.4 7 7.8 8.1', 1.3); g.brush('M3 10 Q4.8 10.9 6.4 10 M2 13 Q4 14 6 13', 0.7)
    if (o.veil) { g.cut('M-15 24 C-18 4 -16 -19 1 -20.4 C15 -20 15 -9 12.6 -4 C9 -12.5 -2 -13.5 -7 -7 C-8.6 2 -6 14 -4 24 Z', o.veil, 2); g.fold('M-13 20 C-14 4 -12 -8 -5 -15 M-9 22 C-11 8 -10 0 -9 -5 M2 -17 Q9 -15 11 -8', 1.1) }
    else if (o.bald) { g.cut('M-12 9 C-16 0 -13 -10 -8.6 -11 C-8 -5 -7 0 -7.6 7 Z', hair, 1.6); g.brush('M-12 -4 Q-11 2 -10 7 M-9 -8 Q-9.6 -2 -8.6 5', 0.9); g.brush('M1 -16 Q4 -12 3 -10 M-2 -16 Q0 -12 0 -10', 0.9) }
    else { g.cut('M-11 13 C-17 0 -15 -19 1 -20.6 C13 -20.4 15.6 -11 12.4 -5 C10 -9 7 -12.4 3 -12.6 C-3 -13 -6.6 -9 -7.4 -3 C-7.4 3 -8 9 -11 13 Z', hair, 1.7); g.brush('M-12 9 C-14 0 -13 -8 -6 -14 M-9.6 8 C-11 0 -10 -7 -3 -13.4 M-10 -10 C-6 -17 2 -18.6 7 -16.6 M2 -14 Q9 -14 11.4 -8', 0.95) }
    if (o.crown) { g.cut('M-13 -13 L-15 -29 L-8.6 -23 L-6 -31 L0.6 -24 L4 -32 L8 -23.6 L15 -28 L13.6 -12 C5 -17 -5 -17 -13 -13 Z', 'gold', 2); g.brush('M-12 -16 C-4 -20 5 -20 13 -15', 1); for (const q of [-8, -1, 6]) g.dot(q, -20, 1.2) }
  }, 0, s)
}

/** A hand with long fingers, wrist at the origin, pointing up. `bless` folds the last two. */
export function hand(g: Bench, x: number, y: number, turn: number, s = 1, bless = false) {
  g.at(x, y, () => {
    g.cut(bless ? 'M-3.6 3 C-5 -3 -6.4 -5 -9 -8 C-9 -11 -6 -10.6 -3.6 -7 L-3.8 -19 C-3 -21 -1 -21 -0.6 -19 L0 -10 L0.8 -20 C1.6 -22 3.6 -21.4 3.6 -19 L3.4 -9 C6 -9.6 7 -6 5 -3 L4 3 Z' : 'M-3.6 3 C-5 -3 -6.4 -5 -9 -8 C-9 -11 -6 -10.6 -3.8 -7.6 L-4 -17 C-3 -19 -1.4 -19 -1 -17 L-0.4 -19.4 C0.4 -21.4 2 -21 2.2 -19 L3 -18.4 C4.4 -19.6 5.4 -18 5.2 -16 L6.6 -13.6 C8 -13.6 7.6 -10 6.6 -7 L4 3 Z', 'flesh', 1.4)
    g.brush(bless ? 'M-0.2 -10 L-0.2 -5 M3 -9 Q1 -6 2 -3 M5 -6 Q3 -4 3.4 -2' : 'M-1 -17 L-0.8 -8 M2.2 -18 L1.8 -8 M5 -15 L3.8 -7 M-4 -7 Q-2 -4 -2 -1', 0.8)
  }, turn, s)
}
export function fist(g: Bench, x: number, y: number, s = 1) { g.at(x, y, () => { g.cut('M-6 -3 C-5 -7 4 -7.4 6 -4.6 C7.4 -1 6.6 4 4 5.6 C0 7 -5 6 -6.4 3 Z', 'flesh', 1.4); g.brush('M-1 -3 Q3 -4 6 -2.4 M-1.4 0 Q3 -1 6.4 0.4 M-1 3 Q3 2 5.6 3.2', 0.85) }, 0, s) }

export interface Dress { robe: Pot; mantle: Pot; face: Face; wings?: [Pot, Pot]; gesture?: 'bless' | 'book' | 'raise' | 'breast'; hold?: () => void; feet?: 'bare' | 'none'; reach?: 'out' | 'up' | 'down'; kneel?: boolean }

export function wing(g: Bench, a: Pot, b: Pot) {
  // Coverts, then three ranks of quills: each its own glass.
  g.cut('M0 0 C-4 -16 -14 -30 -27 -36 C-32 -28 -33 -16 -29 -4 C-20 2 -8 8 0 12 Z', a, 2.2); g.brush('M-6 -6 Q-10 -4 -10 0 M-12 -14 Q-16 -11 -15 -6 M-19 -22 Q-23 -18 -22 -13 M-14 -3 Q-18 -1 -18 3 M-22 -9 Q-26 -7 -25 -2', 1.1)
  g.cut('M0 12 C-10 8 -21 2 -29 -4 C-34 8 -35 24 -32 40 C-22 34 -8 24 0 12 Z', b, 2.2); g.cut('M-32 40 C-22 34 -8 24 0 12 C2 26 -6 48 -22 64 C-27 58 -31 50 -32 40 Z', a, 2.2)
  g.brush('M-7 13 C-14 20 -22 27 -30 31 M-14 8 C-20 14 -26 18 -32 20 M-3 21 C-8 34 -16 46 -26 54 M-10 26 C-16 36 -22 42 -29 46', 1.15)
}

/** A standing figure 150 tall, feet at y 74, holding something upright in the far hand at (26, -13). */
export function person(g: Bench, x: number, y: number, s: number, o: Dress, flip = false) {
  g.at(x, y, () => {
    if (o.wings) { g.at(-10, -28, () => wing(g, o.wings![0], o.wings![1])); g.at(13, -28, () => wing(g, o.wings![0], o.wings![1]), 0.12, -0.8, 0.8) }
    if (o.kneel) {
      g.cut('M-14 8 C-20 20 -34 28 -46 34 C-50 40 -46 44 -40 44 L20 44 C27 40 26 26 18 10 Z', o.robe, 2.4); g.cut('M-46 36 L-58 33 C-60 37 -58 42 -54 43 L-42 43 Z', 'flesh', 1.6)
      g.fold('M-10 14 C-14 26 -26 34 -40 40 M-4 14 C-4 28 -10 36 -20 42 M4 14 C6 26 4 36 -2 42 M12 14 C16 26 16 34 12 41', 1.7)
    } else if (o.feet !== 'none') { g.cut('M-13 62 L-4 62 C-4 67 -6 71 -12 74 L-21 75 C-22 71 -17 68 -13 66 Z', 'flesh', 1.6); g.cut('M4 62 L13 62 C13 67 18 69 23 72 C23 75 17 75.6 11 75 C6 73 4 68 4 62 Z', 'flesh', 1.6); g.brush('M-20 73 L-16 71 M22 73 L18 71', 0.8) }
    // Tunic, in two lengths of glass, pleated from the girdle.
    g.cut('M-13 -38 C-17 -20 -15 -4 -16 14 L16 14 C15 -8 15 -24 12 -38 C6 -42 -6 -42 -13 -38 Z', o.robe, 2.4)
    if (!o.kneel) g.cut('M-16 14 C-17 34 -19 50 -22 63 L-13 67 L-8 62 L-1 67 L5 62 L11 67 L20 62 C18 46 16 30 16 14 Z', o.robe, 2.4)
    if (!o.kneel) g.fold('M-17 63 C-14 46 -11 34 -8 22 M-9 61 C-7 46 -4 36 -1 24 M-1 65 C0 50 2 38 5 22 M7 61 C8 46 9 34 10 20 M15 62 C14 48 13 36 13 24', 1.7);  g.fold('M3 -36 C6 -26 7 -14 6 -4 M9 -34 C11 -24 11 -12 10 -4', 1.3)
    // Mantle: from the near shoulder, across the body, over the far arm.
    g.cut('M-5 -41 C-16 -40 -23 -30 -24 -14 C-25 0 -23 10 -23 20 C-12 18 6 10 19 -3 C19 -8 18 -12 16 -16 C8 -6 -2 -6 -5 -14 C-7 -24 -4 -32 2 -40 Z', o.mantle, 2.6)
    g.cut(o.kneel ? 'M-23 20 C-24 26 -28 32 -34 38 L-26 37 L-22 41 L-12 34 C-4 28 8 18 19 9 L19 -3 C6 10 -12 18 -23 20 Z' : 'M-23 20 C-23 34 -26 46 -28 57 L-21 53 L-18 59 L-13 50 C-9 36 4 22 19 9 L19 -3 C6 10 -12 18 -23 20 Z', o.mantle, 2.4)
    g.cut('M15 0 L27 -7 C29 6 29 18 31 31 L26 27 L25 40 L20 33 L18 46 L13 37 C14 24 13 12 15 0 Z', o.mantle, 2.2)
    g.fold('M-21 -20 C-19 -8 -10 -1 2 -4 M-23 -6 C-18 4 -4 5 10 -5 M-23 6 C-14 11 2 8 16 -4 M-22 14 C-10 14 6 8 18 0 M-22 27 C-10 22 4 14 17 4' + (o.kneel ? '' : 'M-24 38 C-16 28 -4 20 10 11 M-25 49 C-20 38 -14 30 -4 22') + 'M-10 -36 C-14 -30 -14 -22 -11 -15', 1.75)
    g.fold('M18 34 C19 22 19 12 20 2 M23 30 C24 18 23 8 24 -1 M28 25 C27 14 27 6 26 -3', 1.3)
    head(g, 0, -56, 1, o.face)
    g.cut('M-9 -39 C-5 -34 5 -34 9 -39 L11 -36 C6 -30 -7 -30 -11 -36 Z', 'gold', 1.4); g.brush('M-8 -35 L-7 -33 M-3 -34 L-3 -31.6 M3 -34 L3 -31.6 M7 -35 L7 -33', 0.9)
    // Near hand.
    if (o.gesture === 'bless' || o.gesture === 'raise') { g.cut('M-21 -28 C-29 -20 -33 -12 -32 -6 C-28 -1 -22 0 -17 -4 L-14 -16 Z', o.robe, 2); g.cut('M-33 -8 L-37 -24 L-30 -26 L-22 -8 C-24 -2 -31 -2 -33 -8 Z', o.robe, 1.8); g.fold('M-29 -7 Q-24 -14 -18 -20 M-34 -16 L-28 -12', 1.1); hand(g, -33.5, -25, -0.15, 0.95, o.gesture === 'bless') }
    else if (o.gesture === 'breast') { g.cut('M-20 -22 C-24 -12 -22 -4 -16 -2 C-9 -4 -2 -10 3 -16 L-1 -21 C-7 -17 -12 -14 -13 -20 Z', o.robe, 2); g.fold('M-18 -8 Q-10 -10 -2 -17', 1.1); hand(g, 1, -18, 0.9, 0.85) }
    else if (o.gesture === 'book') { g.cut('M-16 -14 L4 -17 L7 9 L-13 12 Z', 'ruby', 2); g.cut('M-13 12 L7 9 L7 12 L-12 15 Z', 'white', 1.4); g.brush('M-13 -11 L2 -13.6 L4.6 6 L-10.6 8.6 L-13 -11 M-10 -8 L2 4 M0 -10 L-8 6', 0.95); g.dot(-4.4, -2.4, 1.8); hand(g, -15, 5, 1.35, 0.75) }
    if (o.reach) {
      const [a, b, turn, d, e] = o.reach === 'up' ? [36, -34, 0.5, 'M9 -37 C20 -36 26 -36 31 -42 L41 -34 C34 -22 24 -17 14 -18 Z', 'M14 -30 Q26 -28 36 -38 M14 -23 Q26 -21 37 -32'] as const : o.reach === 'down' ? [33, -1, 2.4, 'M9 -37 C22 -33 31 -20 37 -6 L27 1 C22 -10 16 -17 8 -22 Z', 'M14 -31 C22 -25 28 -16 32 -5 M12 -25 C18 -20 23 -12 27 -3'] as const : [40, -20, 1.45, 'M9 -37 C20 -36 32 -31 41 -27 L38 -14 C28 -16 18 -18 9 -20 Z', 'M13 -31 C22 -29 30 -26 38 -23 M12 -25 C20 -22 30 -20 37 -18'] as const
      hand(g, a, b, turn, 0.95); g.cut(d, o.robe, 2.2); g.fold(e, 1.1)
    }
    if (o.hold) {
      g.cut('M10 -37 C21 -35 29 -26 31 -15 C31 -8 24 -5 19 -8 C17 -16 13 -22 8 -26 Z', o.robe, 2.2); g.fold('M14 -32 C20 -28 24 -20 24 -10 M12 -27 C17 -23 20 -18 21 -10', 1.1)
      o.hold(); fist(g, 26, -13)
    }
  }, 0, flip ? -s : s, s)
}

/** Hair, wool or fur: short hooked strokes, row on row. */
export function fur(g: Bench, x0: number, y0: number, x1: number, y1: number, gap: number, w = 1) {
  let d = ''; let odd = false
  for (let y = y0; y <= y1; y += gap * 0.8, odd = !odd) for (let x = x0 + (odd ? gap / 2 : 0); x <= x1; x += gap) d += `M${x} ${y} Q${x + gap * 0.3} ${y + gap * 0.5} ${x + gap * 0.7} ${y + gap * 0.1}`
  g.brush(d, w)
}
/** The three-lobed leaf that fills every gap at Chartres, foot at the origin, growing up. */
export function sprig(g: Bench, x: number, y: number, turn: number, s: number, leaf: Pot = 'green', bud: Pot = 'white') {
  g.at(x, y, () => {
    g.cut('M-1.6 0 C-2 -8 -1 -14 -1.4 -20 L1.4 -20 C1.4 -14 1.8 -8 1.8 0 Z', leaf, 1.6)
    g.cut('M-1 -10 C-8 -8 -15 -11 -16 -18 C-13 -23 -8 -20 -8 -17 C-4 -17 -2 -14 -1 -10 Z', leaf, 1.7); g.cut('M1 -10 C8 -8 15 -11 16 -18 C13 -23 8 -20 8 -17 C4 -17 2 -14 1 -10 Z', leaf, 1.7)
    g.cut('M0 -18 C-3 -21 -8 -20 -11 -23 C-14 -28 -9 -31 -6 -28 C-6 -34 -3 -39 0 -40 C3 -39 6 -34 6 -28 C9 -31 14 -28 11 -23 C8 -20 3 -21 0 -18 Z', bud, 1.7); g.brush('M0 -20 L0 -34 M-2 -12 Q-8 -12 -12 -17 M2 -12 Q8 -12 12 -17 M-1 -21 Q-6 -22 -9 -26 M1 -21 Q6 -22 9 -26', 1)
  }, turn, s)
}
/** The strip of earth, usually in two colours, that a scene stands on. */
export function earth(g: Bench, y: number, a: Pot = 'green', b: Pot = 'ruby') {
  g.cut(`M-84 ${y} C-56 ${y - 4} -40 ${y + 3} -24 ${y} L-24 ${y + 9} L-84 ${y + 9} Z`, a, 2); g.cut(`M-24 ${y} C-10 ${y - 3} 14 ${y + 3} 26 ${y} L26 ${y + 9} L-24 ${y + 9} Z`, a, 2); g.cut(`M26 ${y} C44 ${y - 4} 60 ${y + 2} 84 ${y} L84 ${y + 9} L26 ${y + 9} Z`, a, 2)
  g.cut(`M-84 ${y + 9} L-6 ${y + 9} L-6 100 L-84 100 Z`, b, 2); g.cut(`M-6 ${y + 9} L84 ${y + 9} L84 100 L-6 100 Z`, b, 2)
  let d = ''; for (let x = -66; x < 68; x += 7) d += `M${x} ${y + 7} Q${x + 2} ${y + 3} ${x + 4} ${y + 3}`
  g.brush(d, 1)
}
export function clouds(g: Bench, y: number) {
  for (const [q, pot] of [[0, 'white'], [-7, 'sky']] as const) g.cut(`M-60 ${y - 34} L-52 ${y - 14 + q} C-46 ${y - 4 + q} -38 ${y - 6 + q} -34 ${y - 10 + q} C-28 ${y + 4 + q} -16 ${y + 2 + q} -12 ${y - 5 + q} C-6 ${y + 7 + q} 8 ${y + 7 + q} 12 ${y - 5 + q} C18 ${y + 2 + q} 30 ${y + 4 + q} 34 ${y - 10 + q} C40 ${y - 6 + q} 48 ${y - 4 + q} 52 ${y - 14 + q} L60 ${y - 34} Z`, pot, 2)
  g.brush(`M-46 ${y - 14} Q-38 ${y - 12} -33 ${y - 20} M-28 ${y - 8} Q-18 ${y - 6} -12 ${y - 16} M-6 ${y - 5} Q4 ${y - 3} 11 ${y - 15} M18 ${y - 8} Q26 ${y - 8} 32 ${y - 18}`, 1.2)
}

/** A figure throned and facing us, crown to foot about 150. */
export function seated(g: Bench, x: number, y: number, s: number, o: { robe: Pot; mantle: Pot; face: Face; left?: 'bless' | 'none'; right?: () => void; throne?: Pot }) {
  g.at(x, y, () => {
    const t = o.throne ?? 'gold'
    g.cut('M-38 2 L38 2 L40 14 L-40 14 Z', t, 2.2); g.cut('M-36 14 L-24 14 L-24 58 L-38 58 Z', t, 2.2); g.cut('M36 14 L24 14 L24 58 L38 58 Z', t, 2.2); g.cut('M-44 -2 C-50 2 -48 12 -40 12 L-34 2 Z', 'green', 2); g.cut('M44 -2 C50 2 48 12 40 12 L34 2 Z', 'green', 2)
    g.brush('M-31 18 L-31 54 M31 18 L31 54 M-36 8 L36 8', 1); g.cut('M-40 58 L40 58 L44 70 L-44 70 Z', 'rose', 2.2); g.pearls('M-40 64 L40 64', 3.6)
    g.cut('M-14 56 L-3 56 L-5 66 L-15 68 Z', 'flesh', 1.5); g.cut('M14 56 L3 56 L5 66 L15 68 Z', 'flesh', 1.5)
    g.cut('M-14 -38 C-19 -24 -18 -8 -17 4 L17 4 C18 -8 19 -24 14 -38 C6 -42 -6 -42 -14 -38 Z', o.robe, 2.4)
    g.cut('M-26 12 C-28 30 -24 46 -21 58 L-12 62 L-6 57 L0 62 L6 57 L12 62 L21 58 C24 46 28 30 26 12 Z', o.robe, 2.4); g.fold('M-14 58 C-15 46 -14 36 -10 26 M-6 57 C-7 46 -5 36 -3 28 M4 58 C5 46 4 36 2 28 M13 58 C15 46 14 36 9 26', 1.6)
    g.cut('M-14 -38 C-26 -32 -30 -16 -29 0 C-32 10 -34 20 -31 32 C-18 34 -2 26 8 12 C2 6 -8 2 -14 -4 C-18 -14 -14 -28 -6 -40 Z', o.mantle, 2.6); g.cut('M14 -38 C26 -32 30 -16 29 0 C32 10 34 20 31 34 C24 36 14 30 8 12 C12 4 16 -4 16 -14 C16 -26 12 -34 6 -40 Z', o.mantle, 2.6)
    g.fold('M-26 -20 C-26 -8 -20 0 -10 4 M-29 4 C-22 12 -8 12 2 10 M-31 14 C-22 20 -8 18 4 13 M-31 25 C-20 27 -6 22 5 15 M27 -20 C26 -8 22 2 14 10 M30 6 C26 14 20 18 13 18 M31 18 C27 24 22 26 17 25', 1.7); g.fold('M-8 -30 C-9 -18 -8 -8 -4 0 M0 -32 C0 -20 1 -8 2 2 M8 -30 C10 -18 10 -8 8 0', 1.3)
    head(g, 0, -56, 1, o.face); g.cut('M-9 -39 C-5 -34 5 -34 9 -39 L11 -36 C6 -30 -7 -30 -11 -36 Z', 'gold', 1.4)
    if (o.left === 'bless') { g.cut('M-24 -28 C-34 -22 -38 -14 -37 -8 C-32 -2 -24 -2 -18 -8 L-15 -18 Z', o.robe, 2); g.cut('M-38 -10 L-41 -26 L-33 -28 L-26 -8 Z', o.robe, 1.8); g.fold('M-33 -9 Q-27 -16 -20 -20', 1.1); hand(g, -37, -26, -0.1, 1, true) }
    if (o.right) { g.cut('M22 -28 C32 -20 34 -10 31 -4 C26 0 20 -1 17 -6 L15 -18 Z', o.robe, 2); g.fold('M20 -22 Q27 -15 28 -6', 1.1); o.right(); fist(g, 25, -4) }
  }, 0, s)
}
/** The unclothed body, always small in this art and never idle. */
export function nude(g: Bench, x: number, y: number, s: number, o: { face: Face; woman?: boolean; arm?: 'up' | 'leaf' | 'down'; leaf?: boolean }, flip = false) {
  g.at(x, y, () => {
    g.cut('M-10 14 C-13 32 -11 48 -12 64 L-18 73 L-4 74 C-3 54 0 38 1 20 Z', 'flesh', 1.8); g.cut('M12 14 C14 32 9 48 9 63 L22 72 L20 75 L3 74 C2 54 -1 38 0 20 Z', 'flesh', 1.8); g.brush('M-9 40 Q-6 42 -4 40 M4 40 Q7 42 9 40 M-10 24 C-10 34 -9 44 -9 56 M9 24 C9 34 6 46 6 56', 1)
    g.cut('M-13 -38 C-17 -26 -11 -14 -11 -4 C-13 6 -14 12 -11 20 C-4 24 6 24 12 20 C14 12 13 4 10 -4 C10 -14 16 -26 12 -38 C5 -42 -6 -42 -13 -38 Z', 'flesh', 2)
    g.brush(o.woman ? 'M-8 -24 Q-5 -18 -1 -21 M3 -21 Q7 -18 9 -24 M1 -14 L1 2 M-6 6 Q0 10 7 6' : 'M-9 -26 Q-4 -21 0 -25 Q5 -21 9 -26 M0 -24 L0 6 M-7 -14 Q-3 -12 0 -14 M2 -14 Q5 -12 8 -14 M-7 -8 Q-3 -6 0 -8 M2 -8 Q5 -6 7 -8 M-6 8 Q0 12 7 8', 1.05)
    if (o.leaf) { g.cut('M-8 12 C-6 4 6 4 9 12 C10 20 4 26 0 28 C-5 26 -10 20 -8 12 Z', 'green', 1.8); g.brush('M0 6 L0 25 M0 14 L-6 11 M0 14 L7 11', 1) }
    head(g, 0, -56, 1, o.face); if (o.woman && !o.face.veil) { g.cut('M-9 -52 C-17 -46 -20 -30 -17 -14 C-13 -16 -9 -26 -7 -40 Z', o.face.hair ?? 'amber', 1.6); g.brush('M-12 -46 C-16 -36 -16 -26 -15 -19 M-10 -44 C-12 -34 -12 -28 -13 -22', 0.9) }
    g.cut('M-12 -37 C-20 -30 -21 -16 -17 -4 L-6 9 L-1 5 L-10 -8 C-13 -16 -12 -24 -9 -30 Z', 'flesh', 1.8); g.brush('M-17 -18 Q-15 -10 -9 -2', 0.9)
    if (o.arm === 'up') { g.cut('M10 -37 C20 -36 27 -32 32 -42 L38 -38 C35 -25 26 -20 12 -24 Z', 'flesh', 1.8); hand(g, 35, -40, 0.35, 0.85) } else { g.cut('M11 -37 C19 -30 20 -16 16 -4 L6 11 L1 7 L9 -8 C12 -16 11 -24 8 -30 Z', 'flesh', 1.8); g.brush('M16 -18 Q14 -10 8 -1', 0.9) }
  }, 0, flip ? -s : s, s)
}
/** Someone stretched out along the ground, head to the left at (-46, -14). */
export function lying(g: Bench, x: number, y: number, s: number, o: { robe: Pot; mantle: Pot; face: Face; pillow?: Pot }, flip = false) {
  g.at(x, y, () => {
    if (o.pillow) { g.cut('M-72 -4 C-74 -16 -64 -20 -52 -16 L-36 -6 L-38 4 L-68 6 Z', o.pillow, 2.2); g.brush('M-68 -8 L-46 2 M-62 -14 L-42 -4', 1) }
    g.cut('M54 -8 L70 -14 C74 -10 74 -4 70 0 L54 4 Z', 'flesh', 1.6)
    g.cut('M-38 -20 C-20 -24 0 -22 14 -20 C30 -24 46 -16 60 -12 L58 7 C30 10 -10 10 -38 6 Z', o.robe, 2.4)
    g.cut('M-34 -20 C-14 -28 8 -24 22 -20 C34 -10 32 0 24 8 C4 8 -10 4 -20 -4 C-28 -10 -34 -14 -34 -20 Z', o.mantle, 2.4); g.fold('M-26 -20 C-14 -10 4 -4 22 -2 M-14 -23 C-4 -14 10 -10 26 -10 M0 -23 C8 -18 18 -16 25 -17 M34 -16 Q44 -8 56 -6 M34 -4 Q44 2 56 1 M-32 -8 Q-20 2 -4 7', 1.6)
    head(g, -50, -14, 0.95, o.face)
    g.cut('M-34 -14 C-26 -6 -30 2 -42 4 L-46 -2 C-40 -4 -40 -8 -40 -12 Z', o.robe, 1.8)
  }, 0, flip ? -s : s, s)
}
/** A knot of bystanders: heads one behind another over a wall of shoulders. */
export function crowd(g: Bench, x: number, y: number, s: number, faces: Face[], robes: Pot[], flip = false, w = 17) {
  g.at(x, y, () => {
    const n = faces.length, front = Math.ceil(n / 2)
    for (let i = front; i < n; i++) head(g, (i - front + 0.5) * w, -72, 0.86, faces[i])
    for (let i = 0; i < front; i++) {
      const q = i * w, r = robes[i % robes.length]
      g.cut(`M${q - 12} -34 C${q - 20} -10 ${q - 17} 30 ${q - 19} 66 L${q - 8} 69 L${q} 65 L${q + 9} 69 L${q + 17} 65 C${q + 16} 30 ${q + 18} -10 ${q + 11} -34 Z`, r, 2.3)
      g.fold(`M${q - 12} 62 C${q - 10} 34 ${q - 10} 6 ${q - 5} -20 M${q - 2} 63 C${q} 36 ${q - 2} 10 ${q + 2} -16 M${q + 9} 64 C${q + 9} 36 ${q + 10} 10 ${q + 8} -18 M${q - 15} 8 Q${q} 14 ${q + 14} -2 M${q - 16} 22 Q${q} 26 ${q + 14} 10`, 1.5)
    }
    for (let i = 0; i < front; i++) head(g, i * w, -52 + (i % 2) * 2, 0.92, faces[i])
  }, 0, flip ? -s : s, s)
}
