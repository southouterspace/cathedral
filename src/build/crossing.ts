import { archY, m, vaultY } from '../model/params'
import { flecheOf } from '../dome/dome'
import { ways } from '../heights/plan'
import { spike, type Yard } from './front'
import type { Vec3 } from './mesh'
import { atticBase, capital, shaft, vaultCell } from './pieces'
import { carvedOf, stemOf, sweepRib } from '../masonry/stones'

/** Where the four arms meet: great piers, four arches, a square vault, the roofs crossing, and a flèche of oak and lead. A dome takes the place of all that stands over the arches. */
export function crossing({ d, l, p, coarse }: Yard) {
  const g = l.g, R = (g.D / 2) * d.crossingPier, xo = g.a + g.tw / 2, wall = p.get('wall', 'wall')
  const pier = p.get('crossing', 'dressed'), carved = p.get('crossing', carvedOf(d, 'dressed')), r = Math.min(0.26, R * 0.28), n = 12, capH = Math.min(1.5, R * 1.1) * d.capitalSize
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const x = sx * g.a, z = sz * g.a
    if (coarse) { pier.lathe([[R * 1.15, 0], [R * 1.15, g.spring]], x, z, 8); wall.box([x - R * 0.8, g.spring, z - R * 0.8], [x + R * 0.8, g.wallTop, z + R * 0.8]); continue }
    pier.lathe([[R * 1.75, 0], [R * 1.75, 0.4], [R * 1.6, 0.5]], x, z, 8); pier.lathe(atticBase(R, 0.5, 0.6 * d.baseSize), x, z, 32)
    pier.lathe([[R, 0.5 + 0.6 * d.baseSize], [R, g.spring - capH]], x, z, 32); capital(carved, R, g.spring - capH, capH, x, z, 32, Math.round(d.leafCount), d)
    // Shafts run unbroken from the floor to the vault, which is what makes a crossing seem to rise.
    for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2, q = R + r * 0.4; shaft(carved, r * (i % 3 === 1 ? 1.25 : 0.85), 0.5, g.spring, x + Math.cos(a) * q, z + Math.sin(a) * q, { cap: (capH * 0.75) / d.capitalSize, seg: 12, rings: [g.arcadeTop, g.triTop], leaves: 6, carving: d, body: stemOf(p, 'crossing', d) }) }
    pier.box([x - R * 1.35, g.spring, z - R * 1.35], [x + R * 1.35, g.spring + 0.3, z + R * 1.35]); wall.box([x - R * 0.8, g.spring + 0.3, z - R * 0.8], [x + R * 0.8, g.wallTop, z + R * 0.8])
  }
  const half = g.va, seg = 26, rib = g.rib, R0 = rib * 1.5, domed = d.dome === 'yes'
  const arch = (hx: number, hz: number, diag: number, cx = 0, cz = 0): Vec3[] => Array.from({ length: seg * 2 + 1 }, (_, i) => { const t = Math.sin(((i - seg) / seg) * (Math.PI / 2)); return [cx + hx * t, g.spring + archY(diag, g.vaultRise, t * diag), cz + hz * t] })
  if (!coarse) for (const s of [1, -1]) {
    // Two orders to each great arch. Under a dome they lie against the broad stone that the arch then shows.
    const wide = domed ? g.a : half
    for (const [w, h] of [[0.75, 0.55], [0.42, 1.05]]) {
      sweepRib(p, 'crossing', d, arch(wide, 0, wide, 0, s * g.a), [0, 0, -1], w, rib * h * 1.3); sweepRib(p, 'crossing', d, arch(0, wide, wide, s * g.a, 0), [1, 0, 0], w, rib * h * 1.3)
    }
    // The crossed ribs stop against the ring at the crown.
    if (!domed) for (const k of [1, -1]) sweepRib(p, 'vault', d, Array.from({ length: seg + 1 }, (_, i) => { const far = Math.sin((i / seg) * (Math.PI / 2)) * (1 - R0 / (half * Math.SQRT2)) + R0 / (half * Math.SQRT2), t = k * far; return [half * t, g.spring + archY(half * Math.SQRT2, g.vaultRise, far * half * Math.SQRT2), s * half * t] as Vec3 }), [s, 0, -1], rib * 0.46, rib * 0.9)
  }
  if (domed) return
  const web = p.get('vault', 'web'), Y = (x: number, z: number) => g.spring + vaultY(g.a, g.a, g.vaultRise, x, z)
  const open = !!d.heights && !coarse && !!ways(d, l).attic
  vaultCell(web, web, g.a, g.a, 0, Y, g.web, coarse, undefined, open ? (rib * 1.05) / g.a : 0, d.masonry?.webs)
  if (!coarse) {
    // An open ring at the crown, through which the bells were once hauled and roses let fall at Pentecost.
    const b = p.get('vault', 'dressed'), y = g.H - rib * 0.5
    b.lathe(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [R0 + Math.cos(a) * rib * 0.55, y + Math.sin(a) * rib * 0.55] as [number, number] }), 0, 0, 28)
    if (!open) p.get('vault', 'gold').lathe([[0, g.H - 0.06], [R0, g.H - 0.05]], 0, 0, 24)
  }
  // ---- Roofs
  const lead = p.get('roof', 'lead'), ry = g.wallTop + 0.15, top = ry + g.roofRise, e = xo + 0.05
  if (!d.heights) for (const k of [1, -1]) {
    lead.quad(...(k > 0 ? [[e, ry, g.a], [e, ry, -g.a], [0, top, -g.a], [0, top, g.a]] : [[-e, ry, -g.a], [-e, ry, g.a], [0, top, g.a], [0, top, -g.a]]) as [Vec3, Vec3, Vec3, Vec3])
    lead.quad(...(k > 0 ? [[-g.a, ry, e], [g.a, ry, e], [g.a, top, 0], [-g.a, top, 0]] : [[g.a, ry, -e], [-g.a, ry, -e], [-g.a, top, 0], [g.a, top, 0]]) as [Vec3, Vec3, Vec3, Vec3])
  }
  const f = m(flecheOf(d))
  if (f > 2) {
    const b = p.get('spire', 'lead'), y0 = top - 1.6, q = Math.min(2.1, g.a * 0.26), body = f * 0.2, open = f * 0.2
    b.lathe([[q * 1.15, y0 - 2], [q * 1.15, y0 + body * 0.75], [q * 1.3, y0 + body * 0.8], [q * 1.3, y0 + body], [q, y0 + body + 0.1]], 0, 0, 8)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, x = Math.cos(a) * q * 0.94, z = Math.sin(a) * q * 0.94
      b.lathe([[q * 0.11, y0 + body], [q * 0.11, y0 + body + open]], x, z, 6)
      if (!coarse) { b.lathe([[q * 0.17, y0 + body + open], [0.02, y0 + body + open * 1.9]], x * 1.12, z * 1.12, 6); const j = ((i + 1) / 8) * Math.PI * 2, X = Math.cos(j) * q * 0.94, Z = Math.sin(j) * q * 0.94, pts: Vec3[] = Array.from({ length: 9 }, (_, k) => { const t = k / 8, yy = y0 + body + open * 0.62 + archY(1, 1.7, (t - 0.5) * 2) * open * 0.2; return [x + (X - x) * t, yy, z + (Z - z) * t] }); b.sweep(pts, [Math.cos((a + j) / 2), 0, Math.sin((a + j) / 2)], [[-0.09, 0.06], [-0.09, -0.08], [0.09, -0.08], [0.09, 0.06]]) }
    }
    b.lathe([[0, y0 + body + open], [q * 1.15, y0 + body + open], [q * 1.15, y0 + body + open + 0.35], [q * 0.92, y0 + body + open + 0.45]], 0, 0, 8)
    spike(b, 0, 0, y0 + body + open + 0.45, y0 + f, q * 0.9, coarse ? 0 : d.crockets * 0.8)
    const gold = p.get('spire', 'gold'), t = y0 + f; gold.lathe([[0, t], [0.3, t + 0.3], [0, t + 0.6]], 0, 0, 12); gold.box([-0.05, t + 0.5, -0.05], [0.05, t + 3.4, 0.05]); gold.box([-0.05, t + 2.3, -0.7], [0.05, t + 2.42, 0.7])
  }
}
