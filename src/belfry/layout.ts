import type { BelfryDesign, Hanging, Tower } from './design'
import { castRing, type Cast } from './ring'
import { hang, type Hang } from './swing'

/** One bell's place: the middle of its axle in the world, and the room it takes. */
export interface Seat { bell: Cast; hang: Hang; how: Hanging; x: number; y: number; z: number; way: 'x' | 'z'; tier: number; /** Room along x and z. */ room: [number, number] }
export interface Tier { foot: number; axle: number; head: number }
/**
 * One truss of oak, standing in the plane that its bells swing in. It carries one end of each of their axles.
 * `at` is where it stands across that plane, `mid` the axle, and `from` and `to` the feet of its braces.
 */
export interface Truss { way: 'x' | 'z'; tier: number; at: number; mid: number; from: number; to: number; seats: Seat[] }
export interface FrameLayout {
  tower: Tower; seats: Seat[]; tiers: Tier[]; trusses: Truss[]
  /** Outer side of the frame, its foot and its head. */
  side: number; foot: number; head: number
  /** Bells that find no room, and how much too tall the frame is. */
  homeless: number; over: number
  /** Pairs of bells set by hand so close that they would strike each other. */
  clash: number
}

/** The greatest bells go south until that tower holds about half the metal, and the rest go north. A bell given a tower of its own goes there. */
export function share(bells: Cast[], d: BelfryDesign, towers: Tower[]): { tower: Tower; bells: Cast[] }[] {
  const south = towers.find(t => t.id === 'south') ?? towers[0], north = towers.find(t => t.id === 'north') ?? towers[0], chosen = (b: Cast) => d.bells[b.index]?.tower
  const split = (usual: (b: Cast, i: number) => boolean) => { const toSouth = bells.map((b, i) => (chosen(b) ? chosen(b) === 'south' : usual(b, i))); return [{ tower: south, bells: bells.filter((_, i) => toSouth[i]) }, { tower: north, bells: bells.filter((_, i) => !toSouth[i]) }].filter(x => x.bells.length) }
  if (south === north) return [{ tower: south, bells }]
  if (d.place !== 'both' || bells.length < 2) return split(() => d.place !== 'north')
  const all = bells.reduce((s, b) => s + b.mass, 0); let sum = 0, n = 0
  while (n < bells.length - 1 && (n === 0 || sum + bells[n].mass / 2 < all / 2)) sum += bells[n++].mass
  return split((_, i) => i < n)
}

/** Sets the bells in an oak frame, greatest lowest, side by side while there is room and then one storey higher. Those with a place of their own go there. */
export function layout(d: BelfryDesign, towers: Tower[]): FrameLayout[] {
  if (!towers.length) return []
  const cast = castRing(d), greatest = cast[0]?.diameter ?? 1
  return share(cast, d, towers).map(({ tower, bells }) => {
    const side = Math.max(0.5, tower.inside - 2 * (d.frame === 'free' ? d.clearance : 0)), t = d.timber, clear = side - 2 * t, foot = tower.floor + d.seat * tower.height
    const seats: Seat[] = []; let homeless = 0, tier = 0
    interface Row { z: number; deep: number; used: number }
    let rows: Row[] = []
    bells.forEach((bell, i) => {
      const own = d.bells[bell.index] ?? {}, h = hang(d, bell.diameter, bell.mass, greatest, bell.body, own), way = own.way ?? (d.axis === 'east-west' ? 'z' : d.axis === 'north-south' ? 'x' : i % 2 ? 'x' : 'z')
      const along = 2 * h.reach + 0.15, across = bell.diameter + 0.2 + t, room: [number, number] = way === 'x' ? [along, across] : [across, along]
      if (room[0] > clear + t || room[1] > clear + t) homeless++
      const place = () => {
        for (const r of rows) if (r.used + room[0] <= clear + t && room[1] <= r.deep + 1e-6) { const at = r.used; r.used += room[0]; return { row: r, at } }
        const z = rows.reduce((s, r) => s + r.deep, 0)
        if (rows.length && z + room[1] > clear + t) return null
        const r = { z, deep: room[1], used: room[0] }; rows.push(r); return { row: r, at: 0 }
      }
      let p = place(); if (!p) { tier++; rows = []; p = place()! }
      seats.push({ bell, hang: h, how: own.hanging ?? d.hanging, x: p.at + room[0] / 2, z: p.row.z + p.row.deep / 2, y: 0, way, tier, room })
    })
    // What each storey holds is then gathered about the middle of the tower.
    for (let k = 0; k <= tier; k++) {
      const mine = seats.filter(s => s.tier === k), deep = [...new Set(mine.map(s => s.z))], z0 = Math.min(...mine.map(s => s.z - s.room[1] / 2)), z1 = Math.max(...mine.map(s => s.z + s.room[1] / 2))
      for (const z of deep) { const row = mine.filter(s => s.z === z), x0 = Math.min(...row.map(s => s.x - s.room[0] / 2)), x1 = Math.max(...row.map(s => s.x + s.room[0] / 2)); for (const s of row) s.x += tower.x - (x0 + x1) / 2 }
      for (const s of mine) s.z += tower.z - (z0 + z1) / 2
    }
    // Then come the places chosen by hand, and every storey is made as high as its bells need.
    for (const s of seats) { const o = d.bells[s.bell.index] ?? {}; if (o.tier !== undefined) s.tier = o.tier; if (o.x !== undefined) s.x = tower.x + o.x; if (o.z !== undefined) s.z = tower.z + o.z }
    const used = [...new Set(seats.map(s => s.tier))].sort((a, b) => a - b), tiers: Tier[] = []
    used.forEach((k, i) => { const mine = seats.filter(s => s.tier === k), from = i ? tiers[i - 1].head : foot, axle = from + t + Math.max(...mine.map(s => s.hang.drop + Math.max(d.headroom, s.bell.diameter * 0.25))), y = axle; tiers.push({ foot: from, axle, head: axle + t / 2 }); for (const s of mine) { s.y = y } })
    for (const s of seats) s.tier = used.indexOf(s.tier)
    let clash = 0
    seats.forEach((a, i) => { if (Math.abs(a.x - tower.x) + a.room[0] / 2 > (clear + t) / 2 + 0.01 || Math.abs(a.z - tower.z) + a.room[1] / 2 > (clear + t) / 2 + 0.01) { if (a.room[0] <= clear + t && a.room[1] <= clear + t) homeless++ } for (const b of seats.slice(i + 1)) if (a.tier === b.tier && Math.abs(a.x - b.x) < (a.room[0] + b.room[0]) / 2 - 0.01 && Math.abs(a.z - b.z) < (a.room[1] + b.room[1]) / 2 - 0.01) clash++ })
    const trusses = trussesOf(seats, tower, side), last = tiers[tiers.length - 1], head = last ? last.head : foot
    return { tower, seats, tiers, trusses, side, foot, head, homeless, clash, over: Math.max(0, head + 0.3 - (tower.floor + tower.height)) }
  })
}

/** Two trusses to a bell, and one between two neighbours that swing side by side. */
function trussesOf(seats: Seat[], tower: Tower, side: number): Truss[] {
  const out: Truss[] = []
  for (const s of seats) {
    const along = s.way, across = along === 'x' ? 'z' : 'x', i = along === 'x' ? 0 : 1, mid = s[along], wide = s.room[1 - i]
    // The braces reach as far as the frame does, unless another bell hangs in the way.
    const others = seats.filter(o => o !== s && o.tier === s.tier && Math.abs(o[across] - s[across]) < (o.room[1 - i] + wide) / 2 - 1e-6)
    const from = Math.max(tower[along] - side / 2, ...others.filter(o => o[along] < mid).map(o => o[along] + o.room[i] / 2)), to = Math.min(tower[along] + side / 2, ...others.filter(o => o[along] > mid).map(o => o[along] - o.room[i] / 2))
    for (const at of [s[across] - wide / 2, s[across] + wide / 2]) {
      const same = out.find(t => t.way === along && t.tier === s.tier && Math.abs(t.at - at) < 1e-3 && Math.abs(t.mid - mid) < 1e-3)
      if (same) { same.seats.push(s); same.from = Math.max(same.from, from); same.to = Math.min(same.to, to) } else out.push({ way: along, tier: s.tier, at, mid, from, to, seats: [s] })
    }
  }
  return out
}
