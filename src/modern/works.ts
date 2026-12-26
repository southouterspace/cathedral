import { archCut, cutOf, fin, glassy, hallLine, overhang, spire, vaultLoad } from './analyse'
import type { ModernDesign } from './design'
import { MODERN } from './materials'
import { modernMembers, plan, wedges } from './members'
import { cage, heft } from './section'
import { SPIRE_TUBES, spireTube, towerWidthAt } from './tower'

/** One kind of piece made away from the site. */
export interface Batch { name: string; made: 'steel shop' | 'precast yard' | 'stone yard' | 'timber shop' | 'glass shop'; count: number; /** Different shapes among them. */ shapes: number; tonnes: number; adorns: boolean }
export interface Works {
  batches: Batch[]; pieces: number; lifts: number; tonnes: number
  /** Moulds the precast yard must make, and how often each is used. */ moulds: number; reuse: number
  cranes: number
  /** Weeks of lifting for the church, for its tower, and how many of them are for ornament alone. */ weeks: number; towerWeeks: number; ornamentWeeks: number
}

/**
 * Rates. The Sagrada Família sets a ring of 12 stone panels of about 25 t in about a day (Ingenia); PCI's Designer's
 * Notebook 11 plans on about 10 precast pieces a day, 9 to 12 m² to a piece, 20 t to a lorry and 20 to 30 castings to a mould.
 */
const A_DAY = 10, WEEK = 5, LORRY = 20, LONG = 13.5, PANEL = 12, CASTINGS = 25

/**
 * How the church is made: everything comes to the site finished and is lifted into place. This counts the lifting alone.
 * Design, foundations, fitting out and the work of artists come on top.
 */
export function works(d: ModernDesign): Works {
  const p = plan(d), L = d.bayLength, batches: Batch[] = [], hall = d.structure === 'hall'
  const add = (name: string, made: Batch['made'], count: number, shapes: number, tonnes: number, adorns = false) => { if (count > 0.5) batches.push({ name, made, count: Math.ceil(count), shapes: Math.max(1, Math.min(Math.ceil(shapes), Math.ceil(count))), tonnes, adorns }) }
  const yard = (id: keyof typeof MODERN): Batch['made'] => ({ steel: 'steel shop', concrete: 'precast yard', stone: 'stone yard', timber: 'timber shop' } as const)[MODERN[id].kind]

  // The frame, cut to what a lorry can carry. Members of one length and thickness are one shape.
  const members = modernMembers(d).filter(m => m.kind !== 'tower'), kinds = new Map<string, { n: number; t: number; shapes: Set<string>; made: Batch['made'] }>()
  for (const m of members) {
    const mat = MODERN[m.material], name = { arch: 'Arches', column: 'Columns', branch: 'Branches' }[m.kind as 'arch' | 'column' | 'branch'], k = kinds.get(name) ?? { n: 0, t: 0, shapes: new Set<string>(), made: yard(m.material) }
    let t = 0, long = 0
    for (let i = 1; i < m.path.length; i++) { const l = Math.hypot(...m.path[i].map((v, j) => v - m.path[i - 1][j])), y = (m.path[i][1] + m.path[i - 1][1]) / 2; long += l; t += (l * heft(m.kind === 'arch' ? archCut(d, y / m.path[m.path.length >> 1][1]) : cutOf(m.material, m.depth[0], 0)) * mat.density) / 1000 }
    const parts = Math.max(Math.ceil(t / LORRY), Math.ceil(long / LONG))
    // Both halves of an arch are alike.
    for (let i = 0; i < (m.kind === 'arch' ? Math.ceil(parts / 2) : parts); i++) k.shapes.add(`${long.toFixed(1)}|${m.depth[0].toFixed(2)}|${i}`)
    k.n += parts; k.t += t; kinds.set(name, k)
  }
  for (const [name, k] of kinds) add(name, k.made, k.n, k.shapes.size, k.t)

  // Roof: every bay repeats, and its two halves are one another's mirror.
  const f = d.naveSpan / 2, over = f + overhang(d), aisleRows = p.rows.filter(r => r.aisles).length, own = (vaultLoad(d) - d.roofLoad - 0.6) / 1.35 / 9.81
  const line = hall ? hallLine(d) : [], round = line.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - line[i][0], q[1] - line[i][1]), 0), across = hall ? round : 2 * over
  const roof = across * L * p.rows.length + (hall ? 0 : 2 * (2 * d.aisleSpan - overhang(d)) * L * aisleRows + (d.apse === 'round' ? (Math.PI / 2) * over ** 2 : 0) + 4 * p.c ** 2), one = (across / 2 + (aisleRows ? 2 * d.aisleSpan : 0)) * (L / 2)
  add(glassy(d) ? 'Glazed roof panels' : 'Vault shells', glassy(d) ? 'steel shop' : 'precast yard', roof / PANEL, one / PANEL, roof * own)

  if (!hall) {
    const top = d.height + d.vaultBow * L * 0.5, low = d.aisleSpan > 0 ? d.aisleHeight : 0, open = p.rows.filter(r => r.open).length, n = d.apse === 'round' ? wedges(d) : 0, thick = 0.15
    const wall = 2 * L * ((p.rows.length - open) * (top - low) + open * top + aisleRows * d.aisleHeight) + n * 2 * over * Math.sin(Math.PI / n / 2 || 0) * top + (d.apse === 'round' ? 3 : 4) * 2 * over * top
    // Half of a wall is window; its panels are hollow or ribbed, 15 cm of concrete in all.
    add('Wall panels with their windows', 'precast yard', wall / PANEL, (L * (2 * top - low + d.aisleHeight)) / PANEL + (2 * over * top) / PANEL, (wall / 2) * thick * 2.5)
    if (d.ornament !== 'none') {
      const bays = 2 * (p.rows.length + aisleRows) + n, r = Math.max(0.35, d.height / 90) * 1.1, tall = L * 0.75
      add('Spirelets', 'precast yard', bays * Math.ceil(tall / 6) + 6, 4 * Math.ceil(tall / 6), bays * 2 * Math.PI * r * 0.5 * tall * 0.08 * 2.5, true)
      add('Gables', 'precast yard', (bays * L * L * 0.55 * 0.67) / PANEL, (3 * L * L * 0.55 * 0.67) / PANEL, bays * L * L * 0.55 * 0.67 * 0.12 * 2.5, true)
      if (d.ornament === 'gothic' && aisleRows) {
        const g = fin(d), piers = 2 * aisleRows, pier = 2 * (g.w + g.deep) * g.wall * g.high * 2.5, arm = 2 * (g.w + g.arm) * g.wall * 0.7 * g.span * 1.1 * 2.5, a = Math.max(Math.ceil(pier / LORRY), Math.ceil(g.high / LONG)), b = Math.max(Math.ceil(arm / LORRY), Math.ceil(g.span / LONG))
        add('Flying buttresses', 'precast yard', piers * (a + 2 * b), a + 2 * b, piers * (pier + 2 * arm), true)
      }
    }
  }
  const body = batches.reduce((s, b) => s + b.count, 0), dress = batches.filter(b => b.adorns).reduce((s, b) => s + b.count, 0)
  let towerLifts = 0
  if (!hall && d.towerHeight > d.towerFrom + 5) {
    const w = towerWidthAt(d.towerWidth, d.towerTop, spire(d)), H = d.towerHeight - d.towerFrom, m = MODERN[d.towerMaterial], rings = Math.ceil(H / 4)
    let t = 0
    for (let i = 0; i < rings; i++) { const s = (i + 0.5) / rings, wide = w(s), ring = (spire(d) ? heft(cage(wide, SPIRE_TUBES, d.towerTube * spireTube(s))) : Math.PI * (wide - d.towerWall) * d.towerWall) * (H / rings) * m.density / 1000; t += ring; towerLifts += spire(d) ? ring / LORRY : Math.max(12, Math.ceil(ring / 25)) }
    towerLifts = Math.ceil(towerLifts); add(spire(d) ? 'Spire' : 'Tower panels', yard(d.towerMaterial), towerLifts, spire(d) ? towerLifts / 12 : rings, t)
  }
  const moulded = batches.filter(b => b.made === 'precast yard'), moulds = moulded.reduce((s, b) => s + Math.max(b.shapes, Math.ceil(b.count / CASTINGS)), 0), cast = moulded.reduce((s, b) => s + b.count, 0)
  const ground = hall ? d.naveSpan * L * p.rows.length : 2 * p.out * L * p.rows.length, cranes = Math.max(1, Math.min(8, Math.round(ground / 2500))), pace = A_DAY * WEEK, all = body + towerLifts
  return { batches, pieces: all, lifts: all, tonnes: batches.reduce((s, b) => s + b.tonnes, 0), moulds, reuse: moulds ? cast / moulds : 0, cranes, weeks: body / pace / cranes, towerWeeks: towerLifts / pace, ornamentWeeks: dress / pace / cranes }
}
