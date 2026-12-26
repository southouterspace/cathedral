import type { Bench, Pot } from './iconBench'
import { fur, halo } from './iconFigures'

/** Beasts, buildings, trees and gear for the medallions. Beasts face right. */
const legs = (g: Bench, xs: number[], top: number, bottom: number, pot: Pot, hoof: Pot, w = 5) => { for (const [i, x] of xs.entries()) { const k = i % 2 ? 3 : -2; g.cut(`M${x - w} ${top} L${x + w} ${top} C${x + w - 2} ${top + 10} ${x + 2 + k} ${bottom - 14} ${x + 3 + k} ${bottom - 5} L${x - 3 + k} ${bottom - 5} C${x - 4 + k} ${bottom - 14} ${x - w} ${top + 10} ${x - w} ${top} Z`, pot, 1.8); g.cut(`M${x - 3.6 + k} ${bottom - 5} L${x + 3.6 + k} ${bottom - 5} L${x + 6 + k} ${bottom} L${x - 4 + k} ${bottom} Z`, hoof, 1.5) } }

export function lamb(g: Bench, x: number, y: number, s: number, o: { cross?: boolean; banner?: boolean } = {}, flip = false) {
  g.at(x, y, () => {
    if (o.banner) { g.bar(2, 40, 2, -58, 3.6, 'gold', 2); g.bar(-7, -50, 11, -50, 3.6, 'gold', 2); g.cut('M0 -44 C-14 -48 -26 -38 -42 -43 L-36 -34 L-44 -26 C-28 -20 -14 -30 0 -26 Z', 'white', 2); g.cut('M-19 -44 L-14 -43.6 L-14 -25.6 L-19 -26 Z', 'ruby', 0.8); g.cut('M-34 -37 L-2 -38 L-2 -33 L-34 -32 Z', 'ruby', 0.8) }
    legs(g, [-24, -15, 14, 23], 14, 45, 'white', 'brown', 4.6)
    g.cut('M-33 -4 C-40 0 -42 14 -36 20 C-33 14 -31 8 -30 2 Z', 'white', 1.8)
    g.cut('M-34 -2 C-32 -17 -8 -17 6 -15 C18 -15 30 -12 31 2 C32 16 24 22 8 21 C-8 23 -34 24 -34 -2 Z', 'white', 2.4); fur(g, -28, -9, 22, 15, 7.4, 1.05)
    if (o.cross) halo(g, 33, -24, 18, 'ruby', true)
    g.cut('M16 -12 C18 -26 22 -34 32 -35 L46 -27 C51 -24 50 -19 45 -18 C39 -17 36 -16 34 -13 C34 -6 32 0 28 4 Z', 'white', 2.2); fur(g, 21, -14, 26, 0, 6, 1)
    g.cut('M28 -33 C20 -37 13 -33 12 -26 C18 -24 25 -26 29 -29 Z', 'white', 1.6); g.brush('M14 -28 Q20 -31 26 -31 M32 -27.6 Q35.6 -30.4 39 -27.4 M33 -26.6 Q36 -25 38.6 -26.6 M44 -21 Q42 -22 40 -20.6 M46.6 -24 L48 -23', 1.1); g.dot(35.8, -27.6, 1.3)
  }, 0, flip ? -s : s, s)
}
export function lion(g: Bench, x: number, y: number, s: number, pot: Pot = 'gold', mane: Pot = 'amber', flip = false) {
  g.at(x, y, () => {
    g.cut('M-38 2 C-56 0 -60 -18 -50 -30 C-46 -36 -52 -42 -58 -40 C-60 -48 -48 -52 -42 -44 C-36 -34 -48 -24 -46 -14 C-44 -6 -38 -6 -34 -6 Z', pot, 2); g.cut('M-58 -40 C-66 -44 -64 -56 -56 -58 C-54 -52 -48 -50 -46 -48 Z', mane, 1.8)
    for (const [q, k] of [[-30, 0], [18, 6]]) g.cut(`M${q - 8} 6 L${q + 9} 6 C${q + 7} 18 ${q + 2 + k} 26 ${q + 4 + k} 38 L${q + 13 + k} 40 C${q + 15 + k} 45 ${q + 12 + k} 46 ${q + 8 + k} 46 L${q - 4 + k} 45 C${q - 5 + k} 30 ${q - 6} 20 ${q - 8} 6 Z`, pot, 2)
    g.cut('M-42 0 C-42 -16 -22 -17 -6 -14 C10 -18 30 -16 32 0 C32 12 24 16 10 13 C-6 10 -18 18 -30 16 C-38 14 -42 10 -42 0 Z', pot, 2.4)
    for (const [q, k] of [[-20, -4], [28, 14]]) { g.cut(`M${q - 8} 2 L${q + 8} 2 C${q + 9} 16 ${q + 3 + k * 0.5} 26 ${q + 3 + k} 38 L${q + 12 + k} 40 C${q + 14 + k} 45 ${q + 11 + k} 46 ${q + 7 + k} 46 L${q - 5 + k} 45 C${q - 5 + k * 0.5} 30 ${q - 9} 18 ${q - 8} 2 Z`, pot, 2); g.brush(`M${q + 3 + k} 45 L${q + 3 + k} 41 M${q + 7 + k} 45.6 L${q + 7 + k} 41.6`, 0.9) }
    g.brush('M-34 -8 Q-28 0 -30 12 M-14 -10 Q-8 0 -12 10 M-6 -10 Q-1 0 -4 9 M2 -10 Q6 0 4 10', 1.3)
    g.cut('M14 -10 C8 -24 14 -42 28 -47 C40 -50 50 -44 52 -36 C46 -30 50 -14 42 -2 C36 8 20 6 14 -10 Z', mane, 2.4); g.brush('M18 -12 C16 -24 20 -34 27 -39 M23 -5 C20 -16 23 -26 29 -33 M29 0 C26 -10 27 -20 32 -26 M35 -1 C32 -8 32 -14 36 -20 M22 -36 Q26 -42 34 -44 M40 -3 Q38 -9 39 -14', 1.4)
    g.cut('M28 -36 C30 -45 44 -48 52 -40 C56 -34 61 -31 60 -26 C59 -22 55 -22 51 -20 C48 -15 38 -15 33 -20 C28 -24 27 -30 28 -36 Z', pot, 2.2); g.cut('M30 -38 C24 -42 26 -49 32 -48 C36 -46 36 -42 35 -40 Z', pot, 1.6)
    g.brush('M38 -36 Q43 -40 48 -36 M39 -33.6 Q43 -31.6 47 -34 M48 -37 C51 -34 54 -31 58 -30 M58 -27 Q51 -27 46 -21 M50 -27 L45 -28 M52 -24.6 L48 -24', 1.25); g.dot(43.4, -35.4, 1.6)
  }, 0, flip ? -s : s, s)
}
/** Ox, or with long ears an ass. */
export function ox(g: Bench, x: number, y: number, s: number, pot: Pot = 'brown', ass = false, flip = false) {
  g.at(x, y, () => {
    g.cut('M-38 -8 C-46 -2 -46 16 -44 26 L-48 34 L-40 33 C-38 20 -38 8 -34 0 Z', pot, 1.8)
    legs(g, [-30, -19, 12, 23], 12, 46, pot, 'deep', 6)
    g.cut('M-38 -8 C-34 -18 -10 -16 6 -15 C20 -20 32 -16 34 0 C32 14 22 20 6 18 C-10 21 -26 20 -34 14 C-39 6 -40 0 -38 -8 Z', pot, 2.4); g.brush('M-26 -10 Q-20 2 -26 14 M-6 -10 Q-1 2 -5 14 M2 -10 Q7 2 3 14 M12 -8 Q16 2 13 13', 1.4)
    g.cut('M16 -14 C20 -26 26 -36 38 -40 L46 -26 C38 -20 40 -8 30 8 C22 8 16 0 16 -14 Z', pot, 2.2); g.fold('M22 -12 Q26 -22 33 -29 M25 -2 Q30 -12 35 -20', 1.3)
    if (ass) { g.cut('M34 -38 C28 -50 30 -58 34 -62 C39 -56 40 -48 40 -40 Z', pot, 1.7); g.cut('M40 -40 C40 -50 45 -58 50 -60 C52 -52 50 -44 46 -38 Z', pot, 1.7) }
    else { g.cut('M40 -40 C36 -52 42 -60 50 -62 C46 -54 48 -48 50 -42 Z', 'white', 1.6); g.cut('M35 -37 C28 -46 20 -44 16 -40 C20 -32 28 -32 35 -34 Z', pot, 1.6) }
    g.cut('M34 -38 C40 -46 52 -42 55 -34 C57 -26 63 -20 63 -14 C61 -8 54 -8 50 -11 C46 -18 36 -22 34 -38 Z', pot, 2.2); g.brush('M42 -36 Q46 -39 50 -35 M42.6 -33.4 Q46 -31.4 49.6 -33.6 M52 -10 Q56 -13 61 -12', 1.2); g.dot(46.4, -34.8, 1.6); g.dot(58.6, -17, 1.2)
  }, 0, flip ? -s : s, s)
}
export function eagle(g: Bench, x: number, y: number, s: number, pot: Pot = 'gold', quill: Pot = 'brown', flip = false) {
  g.at(x, y, () => {
    for (const q of [-1, 1]) g.at(0, -6, () => {
      g.cut('M6 -10 C16 -34 34 -46 54 -44 C58 -34 56 -24 52 -14 C38 -14 20 -6 8 8 Z', pot, 2.2); g.cut('M8 8 C20 -6 38 -14 52 -14 C54 4 50 22 42 38 L36 28 L31 40 L25 28 L18 36 L15 22 Z', quill, 2.2)
      g.brush('M16 -14 Q20 -10 25 -14 M24 -22 Q28 -18 33 -22 M34 -30 Q38 -26 43 -30 M30 -14 Q34 -10 40 -14 M44 -22 Q47 -18 52 -22 M16 0 Q20 3 25 -3', 1.2); g.brush('M20 4 C22 14 21 22 19 31 M28 -2 C31 10 31 20 31 32 M36 -6 C40 6 40 18 37 28 M45 -9 C48 4 47 18 43 30', 1.4)
    }, 0, q, 1)
    g.cut('M-9 28 L-16 58 L-7 54 L0 61 L7 54 L16 58 L9 28 Z', quill, 2.2); g.brush('M-6 32 L-10 52 M0 32 L0 56 M6 32 L10 52', 1.2)
    g.cut('M-2 -26 C14 -24 18 4 9 32 L-9 32 C-19 6 -16 -18 -2 -26 Z', pot, 2.2); fur(g, -10, -14, 6, 26, 6.6, 1.2)
    g.cut('M-9 -18 C-14 -36 -8 -52 6 -53 C14 -53 19 -48 20 -43 C27 -42 30 -36 27 -30 C24 -35 19 -36 14 -35 C10 -28 13 -22 13 -16 Z', pot, 2.2); g.brush('M20 -43 C17 -40 15 -38 14 -35 M4 -46 Q8 -49 12 -45 M-6 -36 Q-2 -32 2 -35 M-7 -28 Q-2 -24 3 -27 M-5 -21 Q0 -17 6 -20', 1.2); g.dot(8.6, -45, 1.7)
  }, 0, flip ? -s : s, s)
}
export function dove(g: Bench, x: number, y: number, s: number, turn = 0, flip = false) {
  g.at(x, y, () => {
    g.cut('M-16 2 L-40 -2 L-36 4 L-42 9 L-34 12 L-14 8 Z', 'white', 1.9); g.cut('M-4 -4 C-14 -18 -26 -30 -20 -46 C-6 -42 8 -26 9 -6 Z', 'white', 2)
    g.cut('M-18 4 C-10 -8 6 -12 16 -10 C19 -18 30 -20 34 -12 C36 -8 34 -5 32 -3 C28 8 16 18 0 16 C-10 15 -16 10 -18 4 Z', 'white', 2.1); g.cut('M34 -12 L43 -8 L33 -6 Z', 'ruby', 1.4)
    g.cut('M8 2 C0 -12 -22 -26 -38 -24 C-36 -10 -20 8 -2 12 Z', 'white', 2); g.brush('M-34 -21 C-22 -16 -10 -8 0 4 M-32 -14 C-22 -10 -14 -4 -6 6 M-27 -7 C-20 -4 -16 0 -12 5 M-19 -40 C-14 -30 -6 -20 0 -10 M-13 -38 C-8 -30 0 -20 4 -10 M-36 1 L-20 5 M-37 9 L-20 8', 1.1); g.dot(27, -12, 1.5)
  }, turn, flip ? -s : s, s)
}


/** A tree the way the period drew one: a twisting stem and a few huge leaves. */
export function tree(g: Bench, x: number, y: number, s: number, leaf: Pot = 'green', fruit?: Pot) {
  g.at(x, y, () => {
    g.cut('M-6 0 C-3 -16 -8 -30 -3 -46 L4 -46 C1 -30 6 -16 7 0 Z', 'amber', 2); g.brush('M-2 -4 C0 -18 -3 -30 0 -42 M3 -4 C2 -16 1 -24 1 -34', 1)
    for (const [a, l, b] of [[-1.25, 0.86, -8], [1.25, 0.86, 8], [-0.6, 1, -4], [0.6, 1, 4], [0, 1.12, 0]]) g.at(b, -40, () => { g.cut('M0 4 C-10 0 -18 -8 -15 -16 C-20 -22 -15 -31 -9 -30 C-9 -38 -4 -42 0 -46 C4 -42 9 -38 9 -30 C15 -31 20 -22 15 -16 C18 -8 10 0 0 4 Z', leaf, 2); g.brush('M0 1 L0 -38 M0 -8 Q-8 -10 -11 -17 M0 -8 Q8 -10 11 -17 M0 -20 Q-5 -22 -7 -28 M0 -20 Q5 -22 7 -28', 1.2); if (fruit) g.disc(0, -20, 5, fruit, 1.6) }, a, l)
  }, 0, s)
}
/** An altar with its fair linen. */
export function altar(g: Bench, x: number, y: number, w: number, h: number, front: Pot = 'ruby') {
  g.cut(`M${x - w} ${y} L${x + w} ${y} L${x + w} ${y + h} L${x - w} ${y + h} Z`, front, 2.3); for (let q = -w + 9; q < w - 4; q += 13) g.brush(`M${x + q} ${y + 18} L${x + q + 6} ${y + 25} L${x + q} ${y + 32} L${x + q - 6} ${y + 25} L${x + q} ${y + 18}`, 1.1)
  g.cut(`M${x - w - 4} ${y - 5} L${x + w + 4} ${y - 5} L${x + w + 3} ${y + 12} L${x + w - 7} ${y + 8} L${x + w - 18} ${y + 13} L${x} ${y + 8} L${x - w + 18} ${y + 13} L${x - w + 7} ${y + 8} L${x - w - 3} ${y + 12} Z`, 'white', 2.1); g.pearls(`M${x - w - 2} ${y - 1} L${x + w + 2} ${y - 1}`, 3)
}
export function chalice(g: Bench, x: number, y: number, s: number, host = false) {
  g.at(x, y, () => {
    if (host) { g.disc(0, -28, 11, 'white', 1.8); g.brush('M0 -36 L0 -20 M-8 -28 L8 -28', 1.8) }
    g.cut('M-4 6 L4 6 L5 18 C9 21 14 22 15 26 L-15 26 C-14 22 -9 21 -5 18 Z', 'gold', 1.9); g.oval(0, 11, 7, 4, 'ruby', 1.5); g.cut('M-18 -14 L18 -14 C18 0 10 7 0 7 C-10 7 -18 0 -18 -14 Z', 'gold', 2); g.brush('M-15 -8 Q0 -4 15 -8 M-6 -4 L-4 4 M6 -4 L4 4 M0 -4 L0 5', 1)
  }, 0, s)
}
/** Round arch on two columns, with roofs behind: every indoor scene has one. */
export function arch(g: Bench, half: number, top: number, base: number, roof: Pot = 'rose') {
  for (const q of [-1, 1]) { g.bar(q * half, base, q * half, top + 14, 6.4, q < 0 ? 'white' : 'rose', 2.2); g.cut(`M${q * half - 6} ${top + 14} L${q * half + 6} ${top + 14} L${q * half + 8} ${top + 4} L${q * half - 8} ${top + 4} Z`, 'gold', 1.9); g.cut(`M${q * half - 7} ${base - 6} L${q * half + 7} ${base - 6} L${q * half + 8} ${base} L${q * half - 8} ${base} Z`, 'gold', 1.8); g.cut(`M${q * half - 7} ${top + 4} L${q * half - 7} ${top - 14} L${q * half} ${top - 24} L${q * half + 7} ${top - 14} L${q * half + 7} ${top + 4} Z`, roof, 2); g.brush(`M${q * half} ${top + 1} L${q * half} ${top - 9} M${q * half - 5} ${top - 13} L${q * half + 5} ${top - 13}`, 1.3) }
  const n = 9, pts = (r: number, a: number) => `${(Math.cos(a) * r * (half - 4) / 50).toFixed(1)} ${(top + 6 + Math.sin(a) * r * 0.52).toFixed(1)}`
  for (let i = 0; i < n; i++) { const a = Math.PI + (i / n) * Math.PI, b = Math.PI + ((i + 1) / n) * Math.PI; g.cut(`M${pts(50, a)} L${pts(50, b)} L${pts(40, b)} L${pts(40, a)} Z`, i % 2 ? 'gold' : 'green', 1.8) }
}
/** Towers, a wall and a door: a city. */
export function town(g: Bench, x: number, y: number, s: number) {
  g.at(x, y, () => {
    for (const [q, h, p, r] of [[-17, 52, 'rose', 'blue'], [15, 60, 'gold', 'ruby'], [-1, 72, 'white', 'green']] as const) { g.cut(`M${q - 8} 0 L${q - 8} ${-h} L${q + 8} ${-h} L${q + 8} 0 Z`, p, 2.1); g.cut(`M${q - 11} ${-h} L${q} ${-h - 17} L${q + 11} ${-h} Z`, r, 2); g.brush(`M${q} ${-h + 7} L${q} ${-h + 17} M${q - 7} ${-h + 3} L${q + 7} ${-h + 3}`, 2) }
    g.cut('M-28 0 L-28 -30 L-21 -30 L-21 -36 L-13 -36 L-13 -30 L-5 -30 L-5 -36 L4 -36 L4 -30 L12 -30 L12 -36 L20 -36 L20 -30 L27 -30 L27 0 Z', 'amber', 2.2); g.cut('M-9 0 L-9 -14 C-7 -24 7 -24 9 -14 L9 0 Z', 'deep', 2); g.brush('M-26 -20 L-12 -20 M-26 -10 L-12 -10 M-20 -20 L-20 -10 M12 -20 L26 -20 M12 -10 L26 -10 M19 -20 L19 -10', 1)
  }, 0, s)
}
export function hill(g: Bench, x: number, y: number, w: number, h: number, pot: Pot = 'olive') {
  g.cut(`M${x - w} ${y} C${x - w * 0.9} ${y - h * 0.5} ${x - w * 0.6} ${y - h * 0.5} ${x - w * 0.5} ${y - h * 0.7} C${x - w * 0.3} ${y - h * 1.05} ${x + w * 0.1} ${y - h} ${x + w * 0.2} ${y - h * 0.75} C${x + w * 0.5} ${y - h * 0.8} ${x + w * 0.85} ${y - h * 0.4} ${x + w} ${y} Z`, pot, 2.3)
  g.fold(`M${x - w * 0.8} ${y - 3} Q${x - w * 0.6} ${y - h * 0.4} ${x - w * 0.4} ${y - h * 0.5} M${x - w * 0.35} ${y - 3} Q${x - w * 0.2} ${y - h * 0.6} ${x} ${y - h * 0.8} M${x + w * 0.1} ${y - 3} Q${x + w * 0.2} ${y - h * 0.4} ${x + w * 0.45} ${y - h * 0.6}`, 1.6)
}
export function water(g: Bench, y: number, pot: Pot = 'sky', deep: Pot = 'green') {
  for (let k = 0; k < 4; k++) { const t = y + k * 11, p = k % 2 ? deep : pot; let d = `M-86 ${t}`; for (let x = -86; x < 86; x += 21.5) d += ` Q${x + 5.4} ${t - 5} ${x + 10.7} ${t} Q${x + 16} ${t + 5} ${x + 21.5} ${t}`; g.cut(d + ` L86 ${t + 14} L-86 ${t + 14} Z`, p, 2) }
  let d = ''; for (let k = 0; k < 4; k++) for (let x = -78; x < 78; x += 17) d += `M${x + k * 5} ${y + 7 + k * 11} Q${x + 4 + k * 5} ${y + 3 + k * 11} ${x + 9 + k * 5} ${y + 7 + k * 11}`
  g.brush(d, 1.1)
}
export function fish(g: Bench, x: number, y: number, s: number, turn = 0, pot: Pot = 'rose') {
  g.at(x, y, () => { g.cut('M-24 0 C-14 -11 6 -12 18 -3 L30 -10 L28 0 L31 9 L18 3 C6 12 -14 11 -24 0 Z', pot, 2); fur(g, -8, -6, 12, 5, 5, 0.9); g.brush('M-11 -8 Q-7 0 -11 8 M21 -4 L28 -7 M21 3 L28 6', 1.1); g.disc(-16, -2, 2.6, 'white', 0.8); g.dot(-16, -2, 1.1) }, turn, s)
}
export function rays(g: Bench, x: number, y: number, from: number, to: number, r0: number, r1: number, n: number, pot: Pot = 'gold') {
  for (let i = 0; i < n; i++) { const a = from + (to - from) * (n > 1 ? i / (n - 1) : 0.5), h = 2.2; g.cut(`M${x + Math.cos(a) * r0 - Math.sin(a) * h * 0.5} ${y + Math.sin(a) * r0 + Math.cos(a) * h * 0.5} L${x + Math.cos(a) * r1 - Math.sin(a) * h} ${y + Math.sin(a) * r1 + Math.cos(a) * h} L${x + Math.cos(a) * r1 + Math.sin(a) * h} ${y + Math.sin(a) * r1 - Math.cos(a) * h} L${x + Math.cos(a) * r0 + Math.sin(a) * h * 0.5} ${y + Math.sin(a) * r0 - Math.cos(a) * h * 0.5} Z`, pot, 1.5) }
}
export function star(g: Bench, x: number, y: number, r: number, n = 8, pot: Pot = 'gold') { let d = ''; for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, q = (i % 2 ? 0.46 : 1) * (r < 9 ? r * 1.25 : r); d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}` } g.cut(d + 'Z', pot, Math.min(1.8, r * 0.13)); if (r > 8) g.dot(x, y, r * 0.14) }
export function cross(g: Bench, x: number, y: number, h: number, w: number, t: number, pot: Pot = 'green') { g.bar(x, y - h * 0.3, x, y + h * 0.7, t, pot, 2.4); g.bar(x - w, y, x + w, y, t, pot, 2.4); g.brush(`M${x} ${y - h * 0.26} L${x} ${y + h * 0.66} M${x - w + 3} ${y} L${x + w - 3} ${y}`, 1) }
export function scroll(g: Bench, x: number, y: number, w: number, turn = 0) { g.at(x, y, () => { g.cut(`M${-w} -5 C${-w * 0.4} -11 ${w * 0.4} 1 ${w} -5 L${w} 6 C${w * 0.4} 12 ${-w * 0.4} 0 ${-w} 6 Z`, 'white', 1.9); let d = ''; for (let q = -w + 5; q < w - 4; q += 4.6) d += `M${q} -3 L${q + 0.6} 3.4 M${q + 1.4} 0 L${q + 3} -2`; g.brush(d, 1.1) }, turn) }
export function sword(g: Bench, x: number, y: number, s: number, turn = 0) { g.at(x, y, () => { g.cut('M-3.4 -4 L-2.6 -58 L0 -66 L2.6 -58 L3.4 -4 Z', 'steel', 1.8); g.brush('M0 -8 L0 -56', 1); g.bar(-12, -2, 12, -2, 4.4, 'gold', 1.8); g.bar(0, 1, 0, 12, 4, 'ruby', 1.6); g.disc(0, 15, 4, 'gold', 1.6) }, turn, s) }
export function table(g: Bench, y: number, w: number) {
  g.cut(`M${-w} ${y} L${w} ${y} L${w + 3} ${y + 9} L${-w - 3} ${y + 9} Z`, 'white', 2.2); g.cut(`M${-w - 2} ${y + 9} L${w + 2} ${y + 9} L${w} ${y + 26} L${w * 0.7} ${y + 21} L${w * 0.36} ${y + 27} L0 ${y + 21} L${-w * 0.36} ${y + 27} L${-w * 0.7} ${y + 21} L${-w} ${y + 26} Z`, 'white', 2.2)
  let d = ''; for (let q = -w + 6; q < w; q += 11) d += `M${q} ${y + 11} Q${q + 2} ${y + 17} ${q} ${y + 22}`; g.fold(d, 1.3)
}
export function loaf(g: Bench, x: number, y: number, r = 6) { g.oval(x, y, r, r * 0.72, 'gold', 1.7); g.brush(`M${x - r * 0.6} ${y} L${x + r * 0.6} ${y} M${x} ${y - r * 0.5} L${x} ${y + r * 0.5}`, 1.1) }
