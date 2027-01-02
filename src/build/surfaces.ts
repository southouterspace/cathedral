import type { Surface } from '../mosaic/skin'
import { archY, vaultY, type BayDesign, type Dims } from '../model/params'
import { lay, type Plan } from '../model/plan'
import type { Place, Scope } from './church'
import { opensAt } from '../chapels/beside'
import { shapeBeside } from '../chapels/side'
import { baseOf } from './names'
import { bentX, keepsStraight, mirrored, swell, waveOf } from '../wave/wave'
import { archPoints } from './shapes'
import { pendentive, reach } from '../dome/dome'

type P3 = [number, number, number]
const H = Math.PI / 2, PROUD = 0.03
/** The names of the sets that hold vaults, walls and floors, and where each copy stands. */
export interface Standing { scope: Scope; dims: Dims; places: Record<string, Place[]> }

/** Rows from the bottom left, as seen by someone looking at the surface. */
function grid(p: Place, nu: number, nv: number, at: (u: number, v: number) => P3, off = 0): Pick<Surface, 'nu' | 'nv' | 'pos'> {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), c = Math.cos(p.turn), s = Math.sin(p.turn); let k = 0
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y, z] = at(i / nu, j / nv); pos[k++] = p.x + x * c + z * s; pos[k++] = y; pos[k++] = p.z + z * c - x * s }
  if (off) {
    // A curved bed is laid a little proud of the stone, whose flat facets would otherwise come through it.
    const was = pos.slice(), P = (i: number, j: number) => { const q = (Math.min(nv, Math.max(0, j)) * (nu + 1) + Math.min(nu, Math.max(0, i))) * 3; return [was[q], was[q + 1], was[q + 2]] }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      // At the crown a row shrinks to a point, and the row below tells which way it faces.
      const r = Math.min(j, nv - 1), a = P(i - 1, r), b = P(i + 1, r), e = P(i, r - 1), f = P(i, r + 1), u = b.map((x, k) => x - a[k]), v = f.map((x, k) => x - e[k])
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = off / (Math.hypot(...n) || 1), q = (j * (nu + 1) + i) * 3
      for (let k = 0; k < 3; k++) pos[q + k] += n[k] * m
    }
  }
  return { nu, nv, pos }
}

/** The way a compartment of a vault looks once the building is turned. */
const WAYS = ['south', 'east', 'north', 'west']
const way = (turn: number, dir: number) => WAYS[(((Math.round((turn + dir * H) / H)) % 4) + 4) % 4]
const armOf = (id: string) => (/arm|transept/.test(id) ? 'transept' : id.startsWith('choir') ? 'choir' : id.startsWith('apse') ? 'apse' : 'nave')
const ARM: Record<string, string> = { nave: 'nave', choir: 'choir', transept: 'transepts', apse: 'apse' }
const CORNERS = ['South-west', 'South-east', 'North-east', 'North-west']
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/**
 * The four compartments of a vault of half sizes a and b. Each picture has its feet at the wall and its head at the crown,
 * so that it stands upright for someone who looks up at it from the middle.
 */
function severies(p: Place, a: number, b: number, cx: number, Y: (x: number, z: number) => number, tag: Pick<Surface, 'group' | 'groupName'>, name: string, warp = (x: number, z: number): [number, number] => [x, z]): Surface[] {
  return [0, 1, 2, 3].map(dir => ({
    id: `${name}, ${dir}`, name: `${cap(name)}, ${way(p.turn, dir)} side`, kind: 'vault', ...tag,
    ...grid(p, 14, 16, (u, v) => {
      const s = Math.max(1e-3, Math.cos(v * H)), t = Math.sin((u - 0.5) * Math.PI), [x, z] = dir === 0 ? [s * a, s * t * b] : dir === 1 ? [s * t * a, -s * b] : dir === 2 ? [-s * a, -s * t * b] : [-s * t * a, s * b], [wx, wz] = warp(x, z)
      return [cx + wx, Y(x, z), wz]
    }, PROUD),
  }))
}

/** Every place in the building that can take mosaic. */
export function surfaces(d: BayDesign, { scope, dims: g, places }: Standing, l: Plan = lay(d)): Surface[] {
  const out: Surface[] = [], church = scope === 'church', of = (k: string) => places[k] ?? []
  // Chapels that differ stand in sets of their own, but the apse over them is one.
  const round = Object.entries(places).filter(([k]) => baseOf(k) === 'apse').flatMap(([, at]) => at).sort((a, b) => a.turn - b.turn)
  const xi = g.a - g.tw / 2, xo = g.a + g.tw / 2, spr = g.arcadeTop - g.aisleRise - 0.25
  // A design can be so squat that a surface has no height. Such a surface is left out.
  const flat = (p: Place, s: Omit<Surface, 'nu' | 'nv' | 'pos'>, x: number, hb: number, y0: number, y1: number) => { if (y1 - y0 > 0.3 && hb > 0.2) out.push({ ...s, ...grid(p, 1, 1, (u, v) => [x, y0 + (y1 - y0) * v, (u * 2 - 1) * hb]) }) }

  // ---- High vaults
  for (const [set, q] of [['centre', g], ['corner centre', l.cornerBay]] as const) for (const p of of(set)) {
    const arm = armOf(p.id)
    out.push(...severies(p, q.va, q.vb, 0, (x, z) => g.spring + vaultY(q.va, q.vb, g.vaultRise, x, z), { group: `vault ${arm}`, groupName: `All vaults of the ${ARM[arm]}` }, `${p.id} vault`))
  }
  const D = church ? l.dome : null
  if (D) {
    // ---- The four triangles, and one field of the shell to each side or eighth of it. Sunken panels are left bare, since a picture would close them.
    for (const p of of('crossing')) out.push(...[0, 1, 2, 3].map((k): Surface => ({ id: `pendentive, ${k}`, name: `${CORNERS[k]} triangle under the dome`, kind: 'dome', group: 'pendentives', groupName: 'All four triangles under the dome', ...grid({ ...p, turn: p.turn + k * H }, 16, 16, (u, v) => { const q = pendentive(g, D, 0.03 + v * 0.95), [x, z] = q.at(u); return [x, q.y, z] }, PROUD) })))
    const fields = D.sides || 8, half = Math.PI / fields
    if (d.domeInside !== 'gores' && d.domeInside !== 'coffers') for (const p of of('crossing')) out.push(...Array.from({ length: fields }, (_, k): Surface => ({ id: `dome, ${k}`, name: `Dome, field ${k + 1} of ${fields}`, kind: 'dome', group: 'dome', groupName: 'The whole dome', ...grid({ ...p, turn: p.turn + k * 2 * half }, 12, 18, (u, v) => {
      const a = (u * 2 - 1) * half, r = D.eye + (D.R - D.eye) * Math.max(1e-3, Math.cos(v * H)), q = r * reach(D.sides, D.sides ? a : 0); return [Math.cos(a) * q, D.spring + archY(D.R, D.rise, Math.min(r, D.R)), Math.sin(a) * q]
    }, PROUD) })))
  } else for (const p of of('crossing')) out.push(...severies(p, g.a, g.a, 0, (x, z) => g.spring + vaultY(g.a, g.a, g.vaultRise, x, z), { group: 'vault crossing', groupName: 'The whole crossing vault' }, 'crossing vault'))
  // The round end is offered as one field, since it is one picture to whoever stands in the nave: a Christ in majesty, or a Mother of God.
  const gores = round
  if (gores.length) {
    const n = gores.length, r = g.va, rise = g.vaultRise, wide = r * Math.sin(l.half), lip = Math.min(rise, wide * 3.2)
    out.push({ id: 'apse vault', name: 'Vault over the high altar', kind: 'apse', ...grid({ x: 0, z: -l.east, turn: 0, id: '' }, n * 12, 16, (u, v) => {
      const s = Math.max(1e-3, Math.cos(v * H)), k = Math.min(n - 1, Math.floor((1 - u) * n + 1e-9)), f = (1 - u) * n - k, turn = (k * 2 + 1) * l.half
      const t = Math.sin((f - 0.5) * Math.PI), x = s * r * Math.cos(l.half), z = -t * x * Math.tan(l.half), rib = archY(r, rise, s * r), y = g.spring + rib + (rise - rib) * (archY(wide, lip, Math.abs(t) * wide) / lip)
      return [x * Math.cos(turn) + z * Math.sin(turn), y, z * Math.cos(turn) - x * Math.sin(turn)]
    }, PROUD) })
  }

  // ---- Aisles and the walk round the altar
  const aisles = { group: 'vault aisles', groupName: 'All vaults of the aisles' }, ax = xo + g.aisleHalf + 0.05
  // A bay that opens into a chapel has the same vault, and one more beyond it.
  const all = Object.entries(places).filter(([k]) => baseOf(k) === 'aisle').flatMap(([, at]) => at), open = all.filter(p => p.x === 0 && church && opensAt(l, p.z))
  // A waved wall carries the vault and whatever is laid on it out with it.
  const waves = waveOf(d, g), waveAt = (p: Place) => (waves && !open.includes(p) && !(church && keepsStraight(d, l, p.x, p.z)) ? { ...waves, flip: mirrored(p, church) } : null)
  for (const p of all) { const w = waveAt(p), Y = (x: number, z: number) => spr + vaultY(g.aisleHalf, g.vb, g.aisleRise, x, z); out.push(...severies(p, g.aisleHalf, g.vb, ax, Y, aisles, `aisle vault, ${p.id}`, w ? (x, z) => [bentX(w, ax + x, Y(x, z), z) - ax, z] : undefined)) }
  if (open.length) {
    const b = l.beside!, s = shapeBeside(d, g, b), dh = (b.x1 - b.x0) / 2
    for (const p of open) out.push(...severies(p, dh, b.half, (b.x0 + b.x1) / 2, (x, z) => s.spring + vaultY(dh, b.half, s.rise, x, z), { group: 'vault beside', groupName: 'All vaults of the side chapels' }, `chapel vault, ${p.id}`))
  }
  const mid = (xo + l.corner) / 2, half = l.corner - mid
  for (const p of of('corner')) out.push(...severies(p, half, half, mid, (x, z) => spr + vaultY(half, half, g.aisleRise, x, z), aisles, `aisle vault, ${p.id}`, (x, z) => [x, z + mid]))
  if (gores.length) {
    const q = l.apseBay, ah = q.aisleHalf, cx = q.a + q.tw / 2 + ah + 0.05, tan = Math.tan(l.half), vb = cx * tan
    for (const p of gores) out.push(...severies(p, ah, vb, cx, (x, z) => spr + vaultY(ah, vb, g.aisleRise, x, z), { group: 'vault walk', groupName: 'All vaults behind the altar' }, `vault behind the altar, ${p.id}`, (x, z) => [x, (z / vb) * (cx + x) * tan]))
  }

  // ---- Walls: above the arches, behind the triforium, and under the aisle windows
  for (const set of ['panel', 'corner panel', 'tower panel']) for (const p of of(set)) {
    const q = set === 'corner panel' ? l.cornerBay : g, hb = q.L / 2, y0 = g.capital + 0.28, y1 = g.arcadeTop - 0.18, arm = armOf(p.id), w = hb - 0.45
    const arch = archPoints(q.arcHalf + 0.28, q.arcadeRise + 0.28, y0, 20).filter(([z, y]) => Math.abs(z) < w && y < y1).sort((a, b) => a[0] - b[0])
    if (arch.length > 2 && y1 > y0 + 0.5) {
      const u = (z: number) => (z / w + 1) / 2, v = (y: number) => (y - y0) / (y1 - y0)
      out.push({ id: `spandrel, ${p.id}`, name: `Wall above the arch, ${p.id}`, kind: 'wall', group: `spandrel ${arm}`, groupName: `All walls above the arches, ${ARM[arm]}`, outline: [[0, 1], [0, v(arch[0][1])], ...arch.map(([z, y]): [number, number] => [u(z), v(y)]), [1, v(arch.at(-1)![1])], [1, 1]], ...grid(p, 1, 1, (a, b) => [xi, y0 + (y1 - y0) * b, (a * 2 - 1) * w]) })
    }
    flat(p, { id: `triforium, ${p.id}`, name: `Wall behind the triforium, ${p.id}`, kind: 'wall', group: `triforium ${arm}`, groupName: `All walls behind the triforium, ${ARM[arm]}` }, xi + Math.min(g.tw * 0.62, 1), hb - 0.5, g.arcadeTop + 0.16, g.triTop - 0.35)
  }
  const sill = Math.min(2.6, g.arcadeTop * 0.22) - 0.5
  for (const p of all) if (!open.includes(p)) {
    const w = waveAt(p), s = { id: `dado, ${p.id}`, name: `Wall under the window, ${p.id}`, kind: 'wall', group: 'dado', groupName: 'All walls under the aisle windows' } as const, x = g.outer - g.outerWall / 2, hb = g.L / 2 - 0.55
    if (!w) flat(p, s, x, hb, 0.35, sill)
    else if (sill > 0.65 && hb > 0.2) out.push({ ...s, ...grid(p, 24 * Math.max(w.foot.count, w.top.count), 4, (u, v) => { const y = 0.35 + (sill - 0.35) * v, z = (u * 2 - 1) * hb; return [x + swell(w, y, z), y, z] }, 0.01) })
  }

  // ---- Floors, seen by someone who comes in at the west door
  const w = g.a - g.D * 0.75, floor = (id: string, name: string, x0: number, x1: number, z0: number, z1: number, more: Partial<Surface> = {}, y = 0) => { if (x1 - x0 > 0.3 && z1 - z0 > 0.3) out.push({ id, name, kind: 'floor', ...more, ...grid({ x: 0, z: 0, turn: 0, id }, 1, 1, (u, v) => [x0 + (x1 - x0) * u, y + 0.008, z1 + (z0 - z1) * v]) }) }
  const wide = xo + g.aisleHalf * 2
  if (!church) {
    const n = of('centre').length * g.L / 2
    floor('floor nave', 'Nave floor', -w, w, -n, n)
    for (const s of [1, -1]) floor(`floor aisle ${s}`, `${s > 0 ? 'South' : 'North'} aisle floor`, s > 0 ? xo + 0.4 : -wide, s > 0 ? wide : -xo - 0.4, -n, n, { group: 'floor aisles', groupName: 'All aisle floors' })
    return out
  }
  const c = g.a, near = labyrinthAt(d, l)
  // The labyrinth keeps its own stone.
  const holes = near.r ? [Array.from({ length: 48 }, (_, i): [number, number] => { const a = (i / 48) * Math.PI * 2, r = near.r + 0.12; return [Math.min(0.999, Math.max(0.001, (Math.cos(a) * r / w + 1) / 2)), (l.west - 0.3 - near.z - Math.sin(a) * r) / (l.west - 0.3 - c)] })] : undefined
  floor('floor nave', 'Nave floor', -w, w, c, l.west - 0.3, holes && { holes })
  floor('floor crossing', 'Floor of the crossing', -w, w, -c, c)
  // Over a columned crypt the choir is raised, and its floor begins at the head of the steps.
  const under = l.crypt?.raise ? l.crypt : null
  floor('floor choir', 'Choir floor', -w, w, -l.east, under ? under.front : -c, {}, under?.raise)
  for (const s of [1, -1]) floor(`floor arm ${s}`, `${s > 0 ? 'South' : 'North'} transept floor`, s > 0 ? c : 0.3 - l.south, s > 0 ? l.south - 0.3 : -c, -w, w, { group: 'floor transepts', groupName: 'Both transept floors' })
  // Nothing is laid over a stair down to the crypt.
  const over = (x0: number, x1: number, z0: number, z1: number) => { const cut = (l.crypt?.wells ?? []).filter(h => h.x0 > x0 && h.x1 < x1 && h.z0 > z0 && h.z1 < z1).map(h => [[h.x0 - 0.2, h.z1], [h.x1 + 0.2, h.z1], [h.x1 + 0.2, h.z0 - 0.2], [h.x0 - 0.2, h.z0 - 0.2]].map(([x, z]): [number, number] => [(x - x0) / (x1 - x0), (z1 - z) / (z1 - z0)])); return cut.length ? { holes: cut } : {} }
  for (const s of [1, -1]) { const x0 = s > 0 ? xo + 0.4 : -wide, x1 = s > 0 ? wide : -xo - 0.4; floor(`floor aisle ${s}`, `${s > 0 ? 'South' : 'North'} aisle floor`, x0, x1, l.corner, l.west - 0.3, { group: 'floor aisles', groupName: 'All aisle floors', ...over(x0, x1, l.corner, l.west - 0.3) }) }
  return out
}

/** Where the labyrinth lies on the axis of the nave, and how far it reaches. */
export function labyrinthAt(d: BayDesign, l: Plan) {
  return { r: d.labyrinth === 'yes' ? Math.min(6.45, (l.g.a - l.g.D * 0.62) * 0.96, l.g.a) : 0, z: l.corner + Math.min(l.nave - 2, Math.max(1, Math.round(l.nave * 0.55))) * l.g.L }
}
