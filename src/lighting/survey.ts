import { vaultY } from '../model/params'
import { altarZ, footAt, type Church } from './place'

/** A flat set of points on which light is measured, as a surveyor walks a church with a meter. */
export interface Plane { id: PlaneId; name: string; /** What the figure stands for. */ about: string; at: [number, number, number][]; normal: [number, number, number]; /** Columns, for drawing it. 0 where it is no grid. */ cols: number; rows: number; outside?: true }
export const PLANES = ['nave', 'faces', 'aisles', 'choir', 'sanctuary', 'altar', 'priest', 'vault', 'front'] as const
export type PlaneId = (typeof PLANES)[number]
/** Eyes that may be dazzled: where they are and which way they look. */
export interface Eye { name: string; at: [number, number, number]; look: [number, number, number] }

const grid = (x0: number, x1: number, z0: number, z1: number, step: number) => {
  const cols = Math.max(2, Math.round((x1 - x0) / step)), rows = Math.max(2, Math.round((z1 - z0) / step)), at: [number, number][] = []
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) at.push([x0 + ((i + 0.5) / cols) * (x1 - x0), z0 + ((j + 0.5) / rows) * (z1 - z0)])
  return { at, cols, rows }
}
/** Where the figures are taken. The heights are those of the trade: 0.85 m for a book in the hand, 1.2 m for a seated face, 1.6 m for a standing one. */
export function survey(s: Church): Plane[] {
  const l = s.plan, g = l.g, zA = altarZ(s), R = g.D * 0.75, flat = (q: ReturnType<typeof grid>, up: number) => ({ ...q, at: q.at.map(([x, z]) => [x, footAt(s, x, z) + up, z] as [number, number, number]) }), UP: [number, number, number] = [0, 1, 0]
  const nave = grid(-(g.a - R), g.a - R, l.corner, l.west - 0.8, 1.6), side = (k: number) => grid(...((k > 0 ? [g.a + R, g.outer - 0.9] : [-(g.outer - 0.9), -(g.a + R)]) as [number, number]), l.corner, l.west - g.L, 1.9), a = side(-1), b = side(1)
  const choir = l.choir > 1 ? [-1, 1].flatMap(k => Array.from({ length: 8 }, (_, i): [number, number, number] => { const x = k * (g.a - g.D * 0.72 - 1.9), z = -(l.corner + 0.9 + (i / 7) * Math.max(1, (l.choir - 1) * g.L - 1.8)); return [x, footAt(s, x, z) + 1.3, z] })) : []
  const vault = grid(-g.a * 0.85, g.a * 0.85, l.corner, l.corner + Math.max(1, l.nave - 1) * g.L, 1.95), face = grid(-l.towerOut, l.towerOut, 1, g.wallTop, 2.4), y = footAt(s, 0, zA)
  return [
    { id: 'nave', name: 'Nave, for reading', about: 'On a book held 0.85 m above the floor.', ...flat(nave, 0.85), normal: UP },
    { id: 'faces', name: 'Faces in the nave', about: 'On faces turned to the altar, 1.2 m up.', ...flat(grid(-(g.a - R), g.a - R, l.corner, l.west - 0.8, 3), 1.2), normal: [0, 0, -1] },
    { id: 'aisles', name: 'Aisles', about: 'On a book held 0.85 m above the floor.', at: [...flat(a, 0.85).at, ...flat(b, 0.85).at], cols: 0, rows: 0, normal: UP },
    ...(choir.length ? [{ id: 'choir' as const, name: 'Choir stalls', about: 'On the books in the stalls.', at: choir, cols: 0, rows: 0, normal: UP }] : []),
    { id: 'sanctuary', name: 'Sanctuary', about: 'On the floor about the altar.', ...flat(grid(-g.a * 0.55, g.a * 0.55, zA + 1, zA + 5.5, 1.1), 0.05), normal: UP },
    { id: 'altar', name: 'Altar', about: 'On the book on the altar.', at: [-1, -0.33, 0.33, 1].flatMap(x => [-0.25, 0.25].map(z => [x, y + 1.02, zA + z] as [number, number, number])), cols: 0, rows: 0, normal: UP },
    { id: 'priest', name: 'Face of the priest', about: 'On whoever stands before the altar and looks down the nave, 1.6 m up.', at: [-0.5, 0, 0.5].map(x => [x, y + 1.6, zA + 1.1] as [number, number, number]), cols: 0, rows: 0, normal: [0, 0, 1] },
    { id: 'vault', name: 'High vaults', about: 'On the underside of the vault of the nave.', ...vault, at: vault.at.map(([x, z]) => { const t = (((z - l.corner) % g.L) + g.L) % g.L; return [x, g.spring + vaultY(g.a, g.L / 2, g.vaultRise, x, t - g.L / 2) - 0.45, z] as [number, number, number] }), normal: [0, -1, 0] },
    { id: 'front', name: 'West front', about: 'On the wall of the west front, below the towers.', ...face, at: face.at.map(([x, v]) => [x, v, l.west + l.front + 1.3] as [number, number, number]), normal: [0, 0, 1], outside: true },
  ]
}
export function eyes(s: Church): Eye[] {
  const l = s.plan, g = l.g, E: [number, number, number] = [0, 0.05, -1], y = footAt(s, 0, altarZ(s)), far = [0.15, 0.5, 0.85].map(f => l.corner + f * (l.west - l.corner))
  const seat = (x: number, z: number): [number, number, number] => [x, footAt(s, x, z) + 1.2, z]
  return [
    ...far.flatMap((z, i) => [0.3, -0.55].map(u => ({ name: ['Front of the nave', 'Middle of the nave', 'Back of the nave'][i], at: seat(u * g.a, z), look: E }))),
    { name: 'South aisle', at: seat(g.a + g.A / 2, far[1]), look: E }, { name: 'The priest at the altar', at: [0, y + 1.65, altarZ(s) + 1.1], look: [0, 0.02, 1] },
  ]
}
