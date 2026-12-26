import { archCut, crossingPlan, cutOf, hallLine, overhang, spire, trees } from './analyse'
import type { ModernDesign } from './design'
import type { Tree } from './form'
import type { ModernId } from './materials'
import { towerWidthAt } from './tower'

export type MemberKind = 'arch' | 'tie' | 'cable' | 'column' | 'branch' | 'mullion' | 'shell strip' | 'tower'
/** A member as a line down its middle, with its size at each point. Plain data, so a worker can hand it over. */
export interface Member { id: string; kind: MemberKind; material: ModernId; round: boolean; path: [number, number, number][]; depth: number[]; width: number[]; wall: number }

/** Where whole bays stand: the middle of the bay, and a quarter turn for the transept. */
export interface Row { x: number; z: number; turn: number; aisles: boolean; /** Its walls reach the ground, with nothing beside them. */ open: boolean }
export function plan(d: ModernDesign) {
  const L = d.bayLength, f = d.naveSpan / 2, total = Math.max(1, Math.round(d.bays)), out = f + 2 * d.aisleSpan
  if (d.structure === 'hall') return { rows: Array.from({ length: total }, (_, i): Row => ({ x: 0, z: (i - (total - 1) / 2) * L, turn: 0, aisles: false, open: true })), c: 0, west: (total * L) / 2, east: (-total * L) / 2, reach: 0, out: f }
  /** Half the square of the crossing, out to where the first bays begin. */
  const c = f + L / 2, west = Math.ceil(total * 0.7), east = total - west, rows: Row[] = []
  for (let i = 0; i < west; i++) rows.push({ x: 0, z: c + L * (i + 0.5), turn: 0, aisles: d.aisleSpan > 0, open: d.aisleSpan <= 0 })
  for (let i = 0; i < east; i++) rows.push({ x: 0, z: -c - L * (i + 0.5), turn: 0, aisles: d.aisleSpan > 0, open: d.aisleSpan <= 0 })
  const inner = Math.max(0, Math.ceil((out - c) / L - 1e-6)), arm = inner + Math.max(0, Math.round(d.transept))
  for (let i = 0; i < arm; i++) for (const s of [1, -1]) rows.push({ x: s * (c + L * (i + 0.5)), z: 0, turn: Math.PI / 2, aisles: false, open: c + L * (i + 0.5) >= out - 1e-6 })
  return { rows, c, west: c + west * L, east: -c - east * L, reach: c + arm * L, out }
}
/** Bays of the round apse: wedges about as wide at the columns as the nave's bays. */
export const wedges = (d: ModernDesign) => Math.max(3, Math.round((Math.PI * d.naveSpan) / 2 / d.bayLength))

export function modernMembers(d: ModernDesign): Member[] {
  const p = plan(d), out: Member[] = []
  if (d.structure === 'hall') {
    const line = hallLine(d), rise = line[line.length >> 1][1], cuts = line.map(([, y]) => archCut(d, y / rise))
    for (let i = 0; i <= p.rows.length; i++) { const z = p.east + i * d.bayLength; out.push({ id: `arch-${i}`, kind: 'arch', material: d.archMaterial, round: false, path: line.map(([x, y]) => [x, y, z]), depth: cuts.map(c => c.d), width: cuts.map(c => c.b), wall: cuts[0].wall }) }
    return out
  }
  const { nave, aisle } = trees(d), legs = d.towerHeight ? crossingPlan(d) : crossingPlan({ ...d, crossingColumns: 4 }), taken = (x: number, z: number) => legs.some(l => Math.hypot(l[0] - x, l[1] - z) < 0.5)
  const plant = (t: Tree, name: string, put: (x: number, z: number) => [number, number]) => {
    const f = put(t.knots[0].x, 0)
    if (taken(f[0], f[1])) return
    t.knots.forEach((k, i) => {
      if (k.parent < 0) return
      const q = t.knots[k.parent], a = put(q.x, q.z), b = put(k.x, k.z)
      out.push({ id: `${name}-${i}`, kind: k.level === 1 ? 'column' : 'branch', material: d.columnMaterial, round: true, path: [[a[0], q.y, a[1]], [b[0], k.y, b[1]]], depth: [k.diameter, k.diameter], width: [k.diameter, k.diameter], wall: cutOf(d.columnMaterial, k.diameter, 0).wall })
    })
  }
  p.rows.forEach((r, i) => { for (const s of [1, -1]) {
    const put = (x: number, z: number): [number, number] => (r.turn ? [r.x + z, s * x] : [s * x, r.z + z])
    plant(nave, `row${i}-${s > 0 ? 'a' : 'b'}`, put)
    if (r.aisles && aisle) plant(aisle, `row${i}-${s > 0 ? 'a' : 'b'}-aisle`, put)
  } })
  if (d.apse === 'round') {
    const n = wedges(d)
    for (let i = 0; i < n; i++) { const t = Math.PI + ((i + 0.5) * Math.PI) / n; plant(nave, `apse${i}`, (x, z) => { const w = (z / d.bayLength) * (Math.PI / n); return [x * Math.cos(t + w), p.east + x * Math.sin(t + w)] }) }
  }
  legs.forEach(([x, z], i) => out.push({ id: `crossing-${i}`, kind: 'column', material: d.columnMaterial, round: true, path: [[x, 0, z], [x, d.towerHeight ? d.towerFrom : d.height, z]], depth: [d.crossingDiameter, d.crossingDiameter], width: [d.crossingDiameter, d.crossingDiameter], wall: 0 }))
  if (d.towerHeight) {
    const w = towerWidthAt(d.towerWidth, d.towerTop, spire(d)), n = 24, path: Member['path'] = [], size: number[] = []
    for (let i = 0; i <= n; i++) { path.push([0, d.towerFrom + ((d.towerHeight - d.towerFrom) * i) / n, 0]); size.push(w(i / n)) }
    out.push({ id: 'tower', kind: 'tower', material: d.towerMaterial, round: true, path, depth: size, width: size, wall: d.towerWall })
  }
  return out
}

/** The space inside, for walking, echo and light: floor outlines as [x, z] and the height above each. */
export interface Zone { name: string; floor: [number, number][]; height: number }
export function interior(d: ModernDesign): { zones: Zone[]; volume: number; length: number; width: number; height: number; columns: { x: number; z: number; radius: number }[] } {
  const p = plan(d), f = d.naveSpan / 2, rect = (x0: number, x1: number, z0: number, z1: number): [number, number][] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], zones: Zone[] = []
  if (d.structure === 'hall') zones.push({ name: 'hall', floor: rect(-f, f, p.east, p.west), height: d.height })
  else {
    const w = f + overhang(d)
    zones.push({ name: 'crossing', floor: rect(-p.c, p.c, -p.c, p.c), height: d.height * 4 / 3 }, { name: 'nave', floor: rect(-w, w, p.c, p.west), height: d.height }, { name: 'choir', floor: rect(-w, w, p.east, -p.c), height: d.height })
    if (p.reach > p.c) zones.push({ name: 'south transept', floor: rect(p.c, p.reach, -w, w), height: d.height }, { name: 'north transept', floor: rect(-p.reach, -p.c, -w, w), height: d.height })
    if (d.aisleSpan > 0) for (const s of [1, -1]) for (const [a, b, n] of [[p.c, p.west, 'nave'], [p.east, -p.c, 'choir']] as const) zones.push({ name: `${s > 0 ? 'south' : 'north'} ${n} aisle`, floor: s > 0 ? rect(w, p.out, a, b) : rect(-p.out, -w, a, b), height: d.aisleHeight })
    if (d.apse === 'round') zones.push({ name: 'apse', floor: Array.from({ length: 13 }, (_, i): [number, number] => { const t = Math.PI + (i * Math.PI) / 12; return [w * Math.cos(t), p.east + w * Math.sin(t)] }), height: d.height })
  }
  const area = (q: [number, number][]) => Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
  const columns = modernMembers(d).filter(m => m.path[0][1] < 1e-6 && m.kind !== 'arch').map(m => ({ x: m.path[0][0], z: m.path[0][2], radius: m.depth[0] / 2 }))
  const all = zones.flatMap(z => z.floor), xs = all.map(q => q[0]), zs = all.map(q => q[1])
  // A hung arch covers about two thirds of the box around it.
  return { zones, volume: zones.reduce((s, z) => s + area(z.floor) * z.height * (d.structure === 'hall' ? 0.68 : 1), 0), length: Math.max(...zs) - Math.min(...zs), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...zones.map(z => z.height)), columns }
}
