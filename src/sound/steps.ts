import { chance, stereo, type Stereo } from './dsp'

export type Floor = 'stone' | 'grass'
/** One footstep: a leather sole on flagstones, heel and then ball of the foot, or a soft tread on grass outside. */
export function step(floor: Floor, rate: number, seed: number): Stereo {
  const out = stereo(0.5, rate), n = out.left.length, c = chance(seed * 617 + (floor === 'stone' ? 0 : 5000)), side = seed % 2 ? 0.1 : -0.1
  const add = (i: number, y: number) => { if (i >= 0 && i < n) { out.left[i] += y * (1 - side); out.right[i] += y * (1 + side) } }
  const ring = (at: number, hz: number, secs: number, level: number) => { const s = Math.floor(at * rate), th = (2 * Math.PI * hz) / rate; for (let i = 0; i < secs * 7 * rate; i++) add(s + i, Math.sin(th * i) * Math.exp(-i / (secs * rate)) * level * Math.min(1, i / (0.0007 * rate))) }
  const rub = (at: number, secs: number, hz: number, level: number, rough = 0) => {
    const s = Math.floor(at * rate), q = Math.exp((-Math.PI * hz * 0.9) / rate), a = 2 * q * Math.cos((2 * Math.PI * hz) / rate), b = -q * q; let y1 = 0, y2 = 0, grain = 1
    for (let i = 0; i < secs * rate; i++) { if (rough && i % 90 === 0) grain = 1 - rough + rough * 2 * c.next() ** 2; const y = c.spread() * (1 - q) + a * y1 + b * y2; y2 = y1; y1 = y; const p = i / (secs * rate); add(s + i, y * level * grain * Math.sin(Math.PI * p ** 0.55) * (1 - p)) }
  }
  if (floor === 'stone') {
    const ball = 0.085 + c.next() * 0.035, v = () => 0.88 + c.next() * 0.24
    ring(0, 92 * v(), 0.016, 0.42); ring(0, 330 * v(), 0.006, 0.16); ring(0.0005, 870 * v(), 0.0035, 0.085); ring(0.0005, 1720 * v(), 0.002, 0.04); rub(0, 0.014, 2300, 0.26)
    ring(ball, 120 * v(), 0.012, 0.15); ring(ball, 520 * v(), 0.004, 0.045); rub(ball - 0.006, 0.07, 2900 * v(), 0.05, 0.6); rub(ball + 0.13, 0.06, 3400 * v(), 0.012, 0.7)
  } else {
    ring(0, 74, 0.02, 0.16); rub(0, 0.13, 1500 * (0.8 + c.next() * 0.4), 0.13, 0.9); rub(0.1, 0.16, 2400 * (0.8 + c.next() * 0.4), 0.09, 0.95)
  }
  return out
}
