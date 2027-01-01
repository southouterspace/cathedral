import * as THREE from 'three'
import type { Crown, Opening, Stage } from '../belfry/stage'
import { parapet, pinnacle, spike, walled } from './front'
import type { MeshBuilder, P2, Vec3 } from './mesh'
import { lift, shaft, type Carving, type Pieces } from './pieces'
import { archPoints, ccw, foil, opening, planTracery, rollProfile } from './shapes'

const move = (x: number, y: number, z: number, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z)
const square = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
const TAN = Math.tan(Math.PI / 8), COS = Math.cos(Math.PI / 8)

/** How far behind the face of the wall the stone bars stand, and where louvres may begin behind them. */
export const netAt = (wall: number) => Math.min(0.35, wall * 0.4)
export const hasNet = (s: Stage) => s.lights > 1 || s.cusps === 'yes'
export const holesOf = (rows: Opening[], seg = 12): P2[][] => rows.flatMap(o => o.at.map(c => opening(o.width / 2, o.sill, o.spring, o.rise, seg, c)))

/** The head of a light with two small points on either side, which leave three lobes between them. */
function cusped(c: number, w: number, sill: number, spring: number, rise: number): P2[] {
  const seg = 12, arch = archPoints(w, rise, spring, seg, c), my = spring + rise * 0.25
  const bent = arch.map(([x, y], i): P2 => { const u = Math.abs(i - seg) / seg, k = 0.34 * Math.max(0, 1 - Math.abs(u - 0.52) / 0.3) ** 1.7; return [x + (c - x) * k, y + (my - y) * k] })
  return ccw([[c + w, sill], ...bent.reverse(), [c - w, sill]])
}

/** Leafy hooks up a straight edge in the plane of a wall, from a to b. */
function hooks(b: MeshBuilder, x: number, a: P2, c: P2, size: number, often: number) {
  const n = Math.floor((Math.hypot(c[0] - a[0], c[1] - a[1]) / (size * 3.6)) * often)
  for (let i = 1; i < n; i++) { const t = i / n, z = a[0] + (c[0] - a[0]) * t, y = a[1] + (c[1] - a[1]) * t; b.lathe([[0, y - size], [size, y - size * 0.3], [size * 1.15, y + size * 0.5], [0, y + size * 1.3]], x, z, 6) }
}
const flower = (b: MeshBuilder, x: number, y: number, z: number, k: number) => b.lathe([[0.09 * k, y], [0.07 * k, y + 0.4 * k], [0.26 * k, y + 0.55 * k], [0.28 * k, y + 0.75 * k], [0.07 * k, y + 0.9 * k], [0.05 * k, y + 1.1 * k], [0, y + 1.2 * k]], x, z, 8)

/** Bars, mouldings, shafts and hoods for the openings in one face of a tower, whose outside stands at x = half. */
export function dressOpenings(p: Pieces, s: Stage, rows: Opening[], half: number, wall: number, y0: number, y1: number, carving: Carving, crockets: number) {
  // So high up one row of leaves does for a capital, and spares the eye thousands of edges it could never see.
  const plain = { ...carving, leafRows: Math.min(1, carving.leafRows) }, cut = p.get('tower', 'dressed'), each = (y1 - y0) / rows.length
  rows.forEach((o, r) => {
    const a = o.width / 2, pitch = o.at.length > 1 ? o.at[1] - o.at[0] : Infinity, gap = Math.max(0.06, Math.min(pitch / 2 - a, half - a - 0.1)), n = Math.round(s.rolls), step = Math.min(0.16, gap / Math.max(1, n + 0.3)), edge = a + step * n
    for (const c of o.at) {
      if (hasNet(s)) {
        const t = planTracery(a, o.sill, o.spring, o.rise / a, s.lights, s.foils, s.bars), x = half - netAt(wall), d = 0.1 + s.bars * 0.2
        // Lancets and circles are listed as they were found, so each circle is known by its own place.
        const eye = (h: P2[]) => t.roses.some(q => h.every(k => Math.hypot(k[0] - q.x, k[1] - q.y) < q.r + 0.01))
        const all = s.cusps === 'yes' ? [...t.lancets.map(l => cusped(l.c, l.half, o.sill + s.bars, l.spring, l.rise)), ...t.holes.filter(eye)] : t.holes
        cut.slab(walled(opening(a + 0.03, o.sill - 0.02, o.spring, o.rise + 0.03, 14, c), all.map(h => h.map(([z, y]) => [z + c, y] as P2))), x - d, x + d, 0.03, 1)
        for (const q of t.rims) cut.sweep(lift(q.path.map(([z, y]) => [z + c, y] as P2), x + d), [1, 0, 0], rollProfile(Math.min(0.06, s.bars * 0.32), 5), q.closed)
      }
      for (let i = 0; i < n; i++) {
        const q = a + step * (i + 0.5), up = o.rise + step * (i + 0.5), rr = step * 0.58, x = half + 0.02 - i * 0.01
        const arch = archPoints(q, up, o.spring, 12, c)
        if (s.shafts === 'yes') for (const k of [1, -1]) shaft(cut, rr * 0.8, o.sill, o.spring + 0.05, x + rr * 0.3, c + k * q, { base: rr * 2, cap: rr * 4, seg: 7, leaves: 4, carving: plain })
        cut.sweep(lift(s.shafts === 'yes' ? arch : [[c - q, o.sill], ...arch, [c + q, o.sill]], x), [1, 0, 0], rollProfile(rr, 6))
      }
      // A sloping sill throws the rain clear.
      cut.quad([half + 0.16, o.sill - 0.14, c + edge], [half + 0.16, o.sill - 0.14, c - edge], [half - netAt(wall), o.sill + 0.06, c - edge], [half - netAt(wall), o.sill + 0.06, c + edge]); cut.box([half - 0.05, o.sill - 0.3, c - edge], [half + 0.16, o.sill - 0.14, c + edge])
      const crown = o.spring + o.rise + step * n, most = r < rows.length - 1 ? rows[r + 1].sill - 0.45 : y1 + 1.5, W = Math.min(edge + 0.16, pitch / 2)
      if (s.hood === 'label') {
        const q = edge + 0.07, arc = lift(archPoints(q, o.rise + step * n + 0.07, o.spring, 12, c), half)
        cut.sweep(arc, [1, 0, 0], [[-0.02, -0.06], [0.16, -0.02], [0.2, 0.06], [0.08, 0.13], [-0.02, 0.13]])
        for (const k of [1, -1]) cut.lathe([[0, o.spring - 0.16], [0.09, o.spring - 0.08], [0.11, o.spring + 0.02], [0, o.spring + 0.08]], half + 0.09, c + k * q, 7)
      } else if (s.hood === 'gable') {
        const want = Math.max(crown + 0.25, Math.min(most, crown + W * 1.1 * s.hoodTall)), thick = 0.24
        // The sides of the gable may not cut into the arch, so it is set higher or made steeper until they clear it.
        let foot = 0, peak = want, arch: P2[] = [], ok = false
        for (let k = 0; k < 24 && !ok; k++) { foot = o.spring + o.rise * (0.1 + 0.2 * (k % 4)); peak = Math.min(Math.max(most, want), want + Math.floor(k / 4) * 0.4); arch = archPoints(edge, o.rise + step * n, o.spring, 14, c).filter(q => q[1] > foot + 0.01); ok = arch.every(([z, y]) => Math.abs(z - c) <= W * (1 - (y - foot) / (peak - foot)) + 1e-6) }
        const mouth = arch[0] ? c - arch[0][0] : 0
        const low = ok ? foot : crown - 0.02, eye = Math.min(W * 0.28, (peak - crown) * 0.24)
        const outline: P2[] = ok ? [[c - W, foot], [c - Math.max(mouth, Math.min(W - 0.01, mouth + 0.01)), foot], ...arch, [c + Math.max(mouth, Math.min(W - 0.01, mouth + 0.01)), foot], [c + W, foot], [c, peak]] : [[c - W, low], [c + W, low], [c, peak]]
        cut.slab(walled(outline, peak - crown > 1 ? [foil(c, crown + eye * 1.25, eye, 3, 5)] : []), half - 0.02, half + thick, 0, 1)
        for (const k of [1, -1]) { cut.sweep([[half + thick, low, c + k * W], [half + thick, peak + 0.05, c]], [1, 0, 0], [[-0.24, -0.02], [-0.24, 0.08], [-0.05, 0.16], [0.08, 0.08], [0.08, -0.02]].map(([u, v]) => [u, v * k] as P2)); hooks(cut, half + 0.1, [c + k * W, low + 0.1], [c, peak + 0.1], Math.min(0.13, W * 0.09), crockets) }
        flower(cut, half + 0.1, peak, c, Math.min(1, W * 0.5))
      } else if (s.hood === 'ogee') {
        const q = edge + 0.08, rise = o.rise + step * n + 0.08, peak = Math.max(crown + 0.3, Math.min(most, crown + q * 1.1 * s.hoodTall)), arch = archPoints(q, rise, o.spring, 14, c), leave = 9
        for (const k of [1, -1]) {
          const side = (k < 0 ? arch : [...arch].reverse()).slice(0, leave), [z, y] = side[leave - 1], [pz, py] = side[leave - 2], d = Math.hypot(z - pz, y - py), reach = Math.hypot(c - z, peak - y) * 0.55
          // From the haunch the line bends back and runs up into the finial.
          const c1: P2 = [z + ((z - pz) / d) * reach, y + ((y - py) / d) * reach], turn = Array.from({ length: 8 }, (_, i): P2 => { const t = (i + 1) / 8, u = 1 - t; return [u * u * z + 2 * u * t * (c1[0] * 0.35 + c * 0.65) + t * t * c, u * u * y + 2 * u * t * Math.min(peak - 0.05, c1[1]) + t * t * peak] })
          const line = [...side, ...turn]; cut.sweep(lift(line, half + 0.02), [1, 0, 0], rollProfile(0.11, 6))
          for (let i = 3; i < line.length - 1; i += 2) { const g = Math.min(0.12, q * 0.1), [hz, hy] = line[i]; cut.lathe([[0, hy - g], [g, hy], [0, hy + g * 1.4]], half + 0.08, hz + k * g * 0.7, 6) }
        }
        flower(cut, half + 0.08, peak - 0.05, c, Math.min(1, q * 0.55))
      }
    }
    if (r) cut.sweep([[half, y0 + each * r, half], [half, y0 + each * r, -half]], [0, 1, 0], [[-0.12, 0], [-0.05, 0.13], [0.07, 0.16], [0.16, 0]])
  })
}

/** The wall at the edge of the walk, from z0 to z1. */
export function railing(b: MeshBuilder, s: Stage, x0: number, x1: number, z0: number, z1: number, y: number) {
  const high = s.parapetHigh, long = z1 - z0; if (long < 0.1) return
  if (s.parapet === 'none') return b.box([x0, y, z0], [x1, y + 0.14, z1])
  if (s.parapet === 'pierced') return parapet(b, x0, x1, z0, z1, y, high)
  if (s.parapet === 'plain') { b.box([x0, y, z0], [x1, y + high, z1]); return b.box([x0 - 0.05, y + high, z0], [x1 + 0.09, y + high + 0.1, z1]) }
  if (s.parapet === 'quatrefoils') {
    const n = Math.max(1, Math.round(long / (high * 0.96))), w = long / n, r = Math.min(w, high) * 0.42
    for (let i = 0; i < n; i++) b.slab(walled(square(z0 + w * i, y, z0 + w * (i + 1), y + high), [foil(z0 + w * (i + 0.5), y + high / 2, r, 4, 5)]), x0, x1, 0, 1)
    return b.box([x0 - 0.05, y + high, z0], [x1 + 0.09, y + high + 0.1, z1])
  }
  const low = high * 0.55, n = Math.max(1, Math.round(long / 1.5)), w = long / (n + (n - 1) * 0.6)
  b.box([x0, y, z0], [x1, y + low, z1])
  for (let i = 0; i < n; i++) { const a = z0 + i * w * 1.6; b.box([x0, y + low, a], [x1, y + high, a + w]); b.frustum([(x0 + x1) / 2, a + w / 2], [(x1 - x0) / 2 + 0.06, w / 2 + 0.05], y + high, [0.03, w / 2 + 0.05], y + high + 0.16) }
}

/** A beast that spits the rain clear of the wall. */
export function gargoyle(p: Pieces, x: number, y: number, z: number) {
  p.from(move(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2 + 0.12)), () => {
    const b = p.get('tower', 'dressed')
    b.lathe([[0.2, -0.2], [0.2, 0.15], [0.14, 0.5], [0.11, 0.85], [0.17, 1], [0.18, 1.15], [0.12, 1.32], [0.08, 1.36], [0.05, 1.2]], 0, 0, 9)
  })
  p.from(move(x, y, z), () => {
    const b = p.get('tower', 'dressed')
    for (const k of [1, -1]) { b.frustum([1, k * 0.1], [0.05, 0.03], 0.02, [0.01, 0.01], 0.24, [0.9, k * 0.16]); b.frustum([0.4, k * 0.2], [0.24, 0.03], -0.05, [0.05, 0.02], 0.42, [0.1, k * 0.34]); b.box([0.35, -0.34, k * 0.13 - 0.04], [0.5, -0.12, k * 0.13 + 0.04]) }
  })
}

/** An open turret of eight slim shafts in two storeys, as on the towers of Laon and Reims. */
function turret(p: Pieces, s: Stage, x: number, z: number, y0: number, r: number, carving: Carving, crockets: number, coarse: boolean) {
  const b = p.get('tower', 'dressed'), tall = Math.max(2, 4.2 * s.cornerTall)
  const ring = (y: number, h: number) => b.lathe([[r * 0.96, y], [r * 1.12, y + h * 0.4], [r * 1.12, y + h * 0.8], [r, y + h], [0, y + h]], x, z, 8)
  if (coarse) { b.lathe([[r * 0.8, y0], [r * 0.8, y0 + tall * 2]], x, z, 8) } else {
    b.lathe([[r * 0.42, y0], [r * 0.42, y0 + tall * 2]], x, z, 8)
    for (const k of [0, 1]) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; shaft(b, r * 0.1, y0 + 0.3 + tall * k, y0 + tall * (k + 1), x + Math.cos(a) * r * 0.86, z + Math.sin(a) * r * 0.86, { base: 0.14, cap: 0.24, seg: 6, leaves: 4, carving }) }
  }
  ring(y0, 0.3); ring(y0 + tall, 0.3); ring(y0 + tall * 2, 0.35)
  spike(p.get('spire', 'dressed'), x, z, y0 + tall * 2 + 0.35, y0 + tall * 2 + 0.35 + r * 5.5 * Math.max(0.6, s.cornerTall), r * 0.98, coarse ? 0 : crockets)
}

/** The gold at the very top: a cross, a cock that turns with the wind, or a cock upon a cross. */
function finial(p: Pieces, s: Stage, x: number, y: number, z: number, k: number) {
  if (s.finial === 'none') return
  const g = p.get('spire', 'gold'), h = 2.7 * k, cross = s.finial !== 'cock', rod = cross ? h : h * 0.55
  g.lathe([[0, y - 0.05], [0.32 * k, y + 0.28 * k], [0, y + 0.62 * k]], x, z, 12); g.box([x - 0.06, y + 0.5 * k, z - 0.06], [x + 0.06, y + 0.5 * k + rod, z + 0.06])
  if (cross) g.box([x - 0.06, y + 0.5 * k + h * 0.58, z - 0.75 * k], [x + 0.06, y + 0.5 * k + h * 0.63, z + 0.75 * k])
  if (s.finial === 'cross') return
  const bird: P2[] = [[-0.1, 0], [0.1, 0], [0.32, 0.18], [0.42, 0.42], [0.46, 0.66], [0.62, 0.7], [0.46, 0.8], [0.44, 0.94], [0.34, 0.98], [0.26, 0.86], [0.2, 0.6], [0, 0.46], [-0.2, 0.52], [-0.34, 0.86], [-0.6, 1], [-0.74, 0.8], [-0.56, 0.72], [-0.66, 0.5], [-0.46, 0.44], [-0.34, 0.2]]
  g.slab(walled(bird.map(([a, b]): P2 => [z + a * 1.15 * k, y + 0.5 * k + rod - 0.02 + b * 1.15 * k]), []), x - 0.05, x + 0.05, 0, 1)
}

/** A gabled window standing out from a sloping face, whose foot is at x1. Its roof runs back into the slope. */
function lucarne(c: MeshBuilder, x1: number, back: number, y0: number, w: number, hh: number) {
  const e = y0 + hh * 0.55
  c.slab(walled([[-w, y0], [w, y0], [w, e], [0, y0 + hh], [-w, e]], [opening(w * 0.55, y0 + hh * 0.08, y0 + hh * 0.38, w * 0.9, 6)]), x1 - 0.3, x1, 0, 1)
  for (const k of [1, -1]) {
    const q: Vec3[] = [[x1 + 0.05, e, k * (w + 0.04)], [x1 + 0.05, y0 + hh + 0.06, 0], [back, y0 + hh + 0.06, 0], [back, e, k * (w + 0.04)]]; if (k > 0) c.quad(q[0], q[1], q[2], q[3]); else c.quad(q[3], q[2], q[1], q[0])
    if (k > 0) c.quad([back, y0, w], [x1, y0, w], [x1, e, w], [back, e, w]); else c.quad([x1, y0, -w], [back, y0, -w], [back, e, -w], [x1, e, -w])
  }
  flower(c, x1 - 0.12, y0 + hh, 0, Math.min(1, w * 0.9))
}

/** All that stands on the walls of a tower. (xc, top, zc) is the middle of its walk. `skip` names the corner that the stair takes. */
export function crownTower(p: Pieces, s: Stage, c: Crown, xc: number, zc: number, top: number, half: number, skip: (sx: number, sz: number) => boolean, carving: Carving, crockets: number, coarse: boolean) {
  const cut = p.get('tower', 'dressed'), walk = skip(1, 1) || skip(1, -1), total = c.drum + c.spire
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    if (skip(sx, sz)) continue
    if (s.corners === 'pinnacles') { const q = total ? (walk ? 0.88 : 0.84) : 0.9; pinnacle(cut, xc + sx * half * q, zc + sz * half * q, top, Math.max(5, total * 0.26) * s.cornerTall, half * (walk ? 0.12 : 0.14), crockets, coarse) }
    if (s.corners === 'turrets') turret(p, s, xc + sx * half * 0.86, zc + sz * half * 0.86, top, Math.max(0.5, half * 0.17), carving, crockets, coarse)
  }
  if (c.kind === 'flat') { if (s.finial !== 'none' && !coarse) finial(p, s, xc, top, zc, 0.9); return }
  const flats = (work: (k: number) => void) => { for (let k = 0; k < 8; k++) p.from(move(xc, 0, zc, (k * Math.PI) / 4), () => work(k)) }
  const A = c.wide / 2
  if (c.kind === 'pyramid' || c.kind === 'saddle') {
    const lead = p.get('spire', 'lead'), e = A + 0.18, y0 = top + 0.35, peak = top + c.spire
    cut.box([xc - A, top, zc - A], [xc + A, y0, zc + A])
    if (c.kind === 'pyramid') {
      for (let k = 0; k < 4; k++) p.from(move(xc, 0, zc, (k * Math.PI) / 2), () => {
        const b = p.get('spire', 'lead'); b.quad([e, y0, e], [e, y0, -e], [0.05, peak, -0.05], [0.05, peak, 0.05])
        if (coarse) return
        for (let i = -3; i <= 3; i++) { const z = (i / 4) * e, t = 1 - Math.abs(z) / e; b.sweep([[e, y0, z], [e + (0.05 - e) * t, y0 + (peak - y0) * t, z]], [0, 0, 1], [[-0.03, 0], [-0.03, 0.05], [0.03, 0.05], [0.03, 0]]) }
        b.sweep([[e, y0, e], [0.05, peak, 0.05]], [Math.SQRT1_2, 0, -Math.SQRT1_2], rollProfile(0.09, 5))
        for (let r = 0; r < s.lucarnes; r++) { const t = (r + 0.25) / (s.lucarnes + 0.8), y = y0 + (peak - y0) * t, a = e * (1 - t), w = Math.min(0.9, a * 0.26), hh = Math.min(w * 3.4, (peak - y) * 0.6); if (w > 0.15) lucarne(p.get('spire', 'dressed'), a + 0.06, Math.max(0, e * (1 - (y + hh - y0) / (peak - y0))) - 0.05, y, w, hh) }
      })
      lead.quad([xc - e, y0, zc - e], [xc + e, y0, zc - e], [xc + e, y0, zc + e], [xc - e, y0, zc + e])
      if (!coarse) finial(p, s, xc, peak, zc, 1)
    } else {
      // The ridge runs from west to east between two gables of stone.
      for (const k of [1, -1]) {
        const q: Vec3[] = [[xc + A, y0, zc + k * e], [xc - A, y0, zc + k * e], [xc - A, peak, zc], [xc + A, peak, zc]]; if (k > 0) lead.quad(q[1], q[0], q[3], q[2]); else lead.quad(q[0], q[1], q[2], q[3])
        if (!coarse) for (let i = 1; i < 8; i++) { const x = xc - A + (i / 8) * 2 * A; lead.sweep([[x, y0, zc + k * e], [x, peak, zc]], [1, 0, 0], [[-0.03, 0], [-0.03, 0.05], [0.03, 0.05], [0.03, 0]].map(([u, v]) => [u, v * k] as P2)) }
      }
      lead.quad([xc - A, y0, zc - e], [xc + A, y0, zc - e], [xc + A, y0, zc + e], [xc - A, y0, zc + e])
      for (const turn of [0, Math.PI]) p.from(move(xc, 0, zc, turn), () => {
        const b = p.get('tower', 'dressed'), tall = peak - y0, w = A * 0.2, n = coarse || tall < 3 ? 0 : tall > 7 ? 3 : 1
        const lights = n === 0 ? [] : [opening(w, y0 + tall * 0.12, y0 + tall * 0.34, w * 1.7, 8), ...(n > 1 ? [1, -1].map(k => opening(w * 0.8, y0 + tall * 0.1, y0 + tall * 0.2, w * 1.4, 8, k * A * 0.5)) : []), foil(0, y0 + tall * 0.66, Math.min(A * 0.16, tall * 0.09), 4, 5)]
        b.slab(walled([[-A, top], [A, top], [A, y0 + 0.2], [0, peak + 0.5], [-A, y0 + 0.2]], lights), A - 0.5, A, 0, 1)
        if (coarse) return
        for (const k of [1, -1]) { b.sweep([[A - 0.25, y0 + 0.2, k * A], [A - 0.25, peak + 0.5, 0]], [1, 0, 0], [[-0.3, 0], [-0.3, 0.12], [0, 0.24], [0.34, 0.12], [0.34, 0]].map(([u, v]) => [u, v * k] as P2)); if (s.arris === 'crockets') hooks(b, A - 0.1, [k * A, y0 + 0.5], [0, peak + 0.7], 0.15, crockets) }
      })
      if (!coarse) finial(p, s, xc + A - 0.25, peak + 0.55, zc, 0.9)
    }
    return
  }

  // ---- Eight sides, whose flats look to the four winds and between them
  const y0 = top + c.drum, W = A * TAN, tip = 0.1, peak = top + total, edgeAt = (k: number, a: number): P2 => { const t = ((k + 0.5) * Math.PI) / 4; return [Math.cos(t) * (a / COS), Math.sin(t) * (a / COS)] }
  if (c.drum > 0.2) {
    const open = !coarse && c.drum >= 3
    flats(() => {
      const b = p.get('tower', 'dressed')
      if (!open) b.quad([A, top, W], [A, top, -W], [A, y0, -W], [A, y0, W])
      else {
        const w = W * 0.62, rise = w * Math.min(2, s.sharp), sill = top + Math.min(1.1, c.drum * 0.16), crown = y0 - Math.min(0.7, c.drum * 0.12), spring = Math.max(sill + 0.3, crown - rise), up = crown - spring
        b.slab(walled(square(-W, top, W, y0), [opening(w, sill, spring, up, 10)]), A - 0.45, A, 0, 1)
        for (const i of [0, 1]) b.sweep(lift([[-w - i * 0.13, sill], ...archPoints(w + i * 0.13, up + i * 0.13, spring, 10), [w + i * 0.13, sill]], A), [1, 0, 0], rollProfile(0.08, 5))
        if (c.drum > 5 && w > 0.5) b.slab(walled(opening(w + 0.02, sill, spring, up + 0.02, 10), planTracery(w, sill, spring, up / w, 2, s.foils, Math.min(0.14, s.bars)).holes), A - 0.32, A - 0.12, 0, 1)
      }
    })
    if (open) for (let k = 0; k < 8; k++) { const [x, z] = edgeAt(k, A); shaft(cut, 0.13, top, y0 - 0.1, xc + x, zc + z, { base: 0.3, cap: 0.4, seg: 8, leaves: 5, carving }); if (c.drum > 5) pinnacle(cut, xc + x * 1.02, zc + z * 1.02, y0 + 0.2, Math.min(5, c.drum * 0.45), 0.24, crockets, false) }
  }
  const under = p.get('spire', 'dressed')
  flats(() => { const b = p.get('tower', 'dressed'); b.sweep([[A, y0, W * 1.02], [A, y0, -W * 1.02]], [0, 1, 0], [[-0.2, 0], [-0.08, 0.16], [0.12, 0.2], [0.24, 0]]) })
  if (c.kind !== 'openwork') for (let k = 0; k < 8; k++) { const a = edgeAt(k, A), b = edgeAt(k + 1, A); under.quad([xc, y0, zc], [xc + a[0], y0, zc + a[1]], [xc + b[0], y0, zc + b[1]], [xc + b[0], y0, zc + b[1]]) }
  const H = peak - y0, at = (t: number) => A + (tip - A) * t, finish = c.kind === 'lead' ? 'lead' as const : 'dressed' as const
  if (c.kind === 'openwork' && !coarse) {
    const L = Math.hypot(H, A - tip), wide = (v: number) => (W + (tip * TAN - W) * (v / L))
    const holes: P2[][] = []; let v = Math.max(0.35, W * 0.2), i = 0
    while (v < L * 0.93) { const r = (wide(v) * 0.8) / (1 + (0.8 * W) / L), q = Math.min(r, wide(v) * 0.8); if (q < 0.1) break; holes.push(foil(0, v + q, q, [4, 6, 3, 5][i++ % 4], 5)); v += 2 * q + Math.max(0.12, q * 0.16) }
    flats(() => p.from(move(A, y0, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(A - tip, H))), () => p.get('spire', 'dressed').slab(walled([[-W, 0], [W, 0], [tip * TAN, L], [-tip * TAN, L]], holes), -0.32, 0, 0, 1)))
  } else flats(() => {
    const b = p.get('spire', finish); b.quad([A, y0, W], [A, y0, -W], [tip, peak, -tip * TAN], [tip, peak, tip * TAN])
    if (c.kind === 'lead' && !coarse) for (const i of [-0.5, 0, 0.5]) { const t = 0.97 - Math.abs(i); b.sweep([[A, y0, i * W], [at(t), y0 + H * t, i * W]], [0, 0, 1], [[-0.03, 0], [-0.03, 0.05], [0.03, 0.05], [0.03, 0]]) }
  })
  if (coarse) return
  const edge = p.get('spire', finish), roll = Math.max(0.07, Math.min(0.2, A * 0.045)), hook = Math.max(0.1, Math.min(0.42, A * 0.09)), gap = Math.max(0.5, Math.min(1.9, A * 0.45)), n = Math.floor((H / gap) * crockets)
  for (let k = 0; k < 8; k++) {
    const a = edgeAt(k, A), b = edgeAt(k, tip), turn = ((k + 0.5) * Math.PI) / 4
    if (s.arris !== 'plain' || c.kind === 'openwork') edge.sweep([[xc + a[0], y0, zc + a[1]], [xc + b[0], peak, zc + b[1]]], [Math.sin(turn), 0, -Math.cos(turn)], rollProfile(c.kind === 'openwork' ? Math.max(0.16, roll) : roll, 6))
    if (s.arris === 'crockets') for (let i = 1; i < n; i++) { const t = (i / n) * 0.95, [x, z] = edgeAt(k, at(t) + hook * 0.5), y = y0 + H * t, h = hook * (1 - t * 0.35); edge.lathe([[0, y - h], [h, y - h * 0.3], [h * 1.15, y + h * 0.5], [0, y + h * 1.3]], xc + x, zc + z, 5) }
  }
  if (c.kind !== 'openwork') for (let r = 0; r < s.lucarnes; r++) {
    const t = r ? (r + 0.15) / (s.lucarnes + 0.6) : 0.01, y = y0 + H * t, a = at(t), w = a * (r ? 0.2 : 0.25), hh = Math.min(Math.max(1.2, w * 4), H * 0.2); if (w < 0.14) continue
    flats(k => { if (k % 2 === r % 2) lucarne(p.get('spire', 'dressed'), a + 0.04, Math.max(0, at(t + hh / H)) - 0.05, y, w, hh) })
  }
  const bud = Math.max(0.35, Math.min(1.6, A * 0.3)); edge.lathe([[tip, peak - bud], [bud * 0.45, peak - bud * 0.7], [bud * 0.5, peak - bud * 0.4], [tip, peak - bud * 0.15], [tip * 0.8, peak + 0.05], [0, peak + 0.1]], xc, zc, 8)
  finial(p, s, xc, peak, zc, Math.max(0.6, Math.min(1.25, H / 32)))
}
