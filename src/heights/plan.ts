import { m, type BayDesign } from '../model/params'
import type { Plan } from '../model/plan'
import { block, type Block } from './cut'
import type { HeightsDesign } from './design'
import { HEAD, planVice, type Vice, type Wish } from './vice'

/** How thick the wall of a stair turret is. */
const SHELL = 0.35
/** How far a passage's walls stand from its middle line. */
export const HALF = 0.42
/** Where a passage begins, measured from the newel: at the chord across its door. */
export const chord = (r: number) => r * Math.cos(Math.PI / 6)
const PI = Math.PI

/** The levels and widths of every way that runs along the walls and under the roof. Distances `c` are from the middle line of an arm. */
export function ways(d: BayDesign, l: Plan) {
  const h = d.heights as HeightsDesign, g = l.g, xi = g.a - g.tw / 2, xo = g.a + g.tw / 2
  // The passage in the wall behind the arcades of the triforium.
  const triFloor = g.arcadeTop + 0.16, triHead = g.triTop - 0.35, tri = h.triforium === 'yes' && g.tw > 1.15 && triHead - triFloor > 1.85 ? { c0: xi + 0.3, c1: xo - 0.32, y: triFloor, head: triHead } : null
  const lowest = g.tiers.length ? Math.min(...g.tiers.map(t => t.y)) : Infinity, ledgeY = g.triTop + 0.05
  const ledge = h.ledge === 'yes' && lowest - ledgeY > HEAD ? { c0: xo, c1: xo + 0.95, y: ledgeY } : null
  // The great roof stands on the inner half of the wall, so that rain and masons have a path behind the parapet.
  const gut = h.gutter === 'yes', inner = Math.max(xi + 0.25, xo - 1), rail = Math.max(xo - 0.25, inner + 0.72), gutter = gut ? { c0: inner, c1: rail, y: g.wallTop + 0.02 } : null
  const e = gut ? inner : xo + 0.05, eaves = g.wallTop + 0.15, slope = g.roofRise / e, under = 0.32
  const boards = g.wallTop + 0.51, reach = e - (HEAD + 0.1 + boards - eaves + under) / slope, attic = h.boards === 'yes' && reach > 1.6 && g.roofRise > 4 ? { y: boards, reach } : null
  /** Half the width of the floor round the hatch over the crossing, or of the stone under a dome, where the boards end. */
  const deck = l.dome ? l.dome.S : Math.min(2.3, g.a * 0.3)
  // The great piers of the crossing are thicker than the walls, and the ways must go round them.
  const R = (g.D / 2) * d.crossingPier, stout = R + 1.65 * Math.min(0.26, R * 0.28), turn = Math.max(xo + 0.65, g.a + stout + 0.5), bay = Math.max(xo + 0.95, g.a + (stout + 0.3) * Math.SQRT1_2 + 0.42)
  return { h, /** Where the passage of the triforium comes out behind a crossing pier, and how far out the ledge goes there. */ turn, bay: bay > xo + 1 ? bay : xo + 0.95, xi, xo, tri, ledge, gutter, roof: { e, eaves, slope, under, top: eaves + g.roofRise }, attic, deck, head: g.wallTop + 0.02 }
}
export type Ways = ReturnType<typeof ways>

export interface Turret { vice: Vice; r: number; R: number; k: 1 | -1; /** Openings made in the stone, and the passages behind them. */ rooms: Block[]; /** The open places that the passages come out in. */ opens: Block[]; top: number }

/** The stair in one corner of a transept front, in the front's own space: x outwards from the inner face of its wall, z across. */
export function transeptStair(d: BayDesign, l: Plan, w: Ways, k: 1 | -1): Turret | null {
  const g = l.g, r = w.h.width + 0.1, R = r + SHELL, cx = l.front - 0.2, cz = w.xo + r + 0.05, room = g.outer - 0.55 - (cz + r)
  if (room < 1.5) return null
  const inward = (-k * PI) / 2, doors: Wish[] = [{ y: 0, to: [PI], id: 'floor' }]
  if (w.tri) doors.push({ y: w.tri.y, to: [inward], id: 'triforium' })
  if (w.ledge) doors.push({ y: w.ledge.y, to: [PI], id: 'ledge' })
  if (w.attic || w.gutter) doors.push({ y: w.head, to: [inward], id: 'roof' })
  const vice = planVice({ id: `transept ${k > 0 ? 'right' : 'left'}`, x: cx, z: k * cz, r, sense: w.h.turn === 'clockwise' ? 1 : -1, doors, aim: w.h.riser }), rooms: Block[] = [], C = chord(r)
  for (const o of vice.doors) {
    const Y = o.y, T = Y + HEAD
    if (o.id === 'floor') rooms.push(block(0, cx - C, Y, T, k * (cz - HALF), k * (cz + HALF)))
    if (o.id === 'ledge') rooms.push(block(cx - R, cx - C, Y, T, k * (cz - HALF), k * (cz + HALF)))
    if (o.id === 'triforium' && w.tri) { const top = Math.min(T, w.tri.head); rooms.push(block(cx - HALF, cx + HALF, Y, top, k * w.tri.c0, k * (cz - C)), block(0, cx, Y, top, k * w.tri.c0, k * w.tri.c1)) }
    if (o.id === 'roof') {
      const far = w.attic ? w.attic.reach - HALF * 2 : w.gutter!.c0
      rooms.push(block(cx - HALF, cx + HALF, Y, T, k * far, k * (cz - C)))
      if (w.gutter) rooms.push(block(0, cx, Y, T, k * w.gutter.c0, k * w.gutter.c1))
      if (w.attic) rooms.push(block(0, cx, Y, w.attic.y + HEAD, k * far, k * w.attic.reach))
    }
  }
  const opens = [block(-9, 0, -1, 1e3, -1e3, 1e3)]; if (w.ledge) opens.push(block(-9, cx - R, w.ledge.y, w.ledge.y + HEAD, -1e3, 1e3))
  return { vice, r, R, k, rooms, opens, top: g.wallTop + 3 }
}

/** The levels of a west tower, and the half width of the room at each. */
export function towerLevels(d: BayDesign, l: Plan) {
  const g = l.g, h = l.towerHalf, slim = h * 0.93, t = Math.min(m(d.towerWall), h * 0.6), clear = g.wallTop + 2.7
  return { h, slim, t, blind: h - t - 0.5, open: slim - t, foot: g.triTop, room: g.triTop + 0.3, loft: g.wallTop + 0.51, clear, top: Math.max(clear + 3, l.towerTop), xc: l.front - h, zc: l.towerMid }
}
/** Half the drum of the spire, once there is a way round it. */
export const drumOf = (slim: number) => slim - 0.95

/** Where a door opens in the wall of a tower room, from its middle: clear of the turret that stands into the corner. */
export const doorAt = (half: number, off: number, R: number) => Math.min(half - 0.12, off - R - 0.03) - HALF
export interface TowerStair extends Turret { /** Where walls that would run through the well must stop, from the middle of the tower. */ trim: number; /** The way to the great roof. */ link: Block | null; /** How far the newel stands from the middle of the tower, both ways. */ off: number }
/** The stair in the outer corner of a west tower, in the space of the west front. */
export function towerStair(d: BayDesign, l: Plan, w: Ways, k: 1 | -1): TowerStair | null {
  const v = towerLevels(d, l), r = w.h.width + 0.1, R = r + SHELL, C = chord(r), inward = (-k * PI) / 2
  /** How far the newel stands within the two outer faces. */
  const deep = Math.min(r - 0.05, v.h - Math.max(v.blind, v.open) - HALF - 0.15), cx = l.front - deep, cz = l.towerOut - deep, off = v.h - deep
  // Thin walls leave no room for a passage from the stair to the rooms.
  if (deep < 0.3 || v.open < 1.6) return null
  const face = l.g.outer - l.g.outerWall / 2, za = face - HALF - 0.12
  const doors: Wish[] = [{ y: 0, to: [PI], id: 'floor' }, { y: v.room, to: [PI, inward], id: 'room' }, { y: v.loft, to: [PI, inward], id: 'loft' }, { y: v.clear, to: [PI, inward], id: 'bells' }, { y: v.top, to: [Math.atan2(-k, -1)], id: 'top' }]
  // The lowest openings of the belfry must stand clear of the door.
  if ((v.top - v.clear) * 0.1 < HEAD) doors.splice(3, 1)
  const vice = planVice({ id: `tower ${k > 0 ? 'right' : 'left'}`, x: cx, z: k * cz, r, sense: w.h.turn === 'clockwise' ? 1 : -1, doors, aim: w.h.riser }), rooms: Block[] = []
  for (const o of vice.doors) {
    const Y = o.y, T = Y + HEAD
    if (o.id === 'floor') { rooms.push(block(0, cx - C, Y, T, k * (cz - HALF), k * (cz + HALF)), block(0, Math.min(2 * HALF, cx - r - 0.1), Y, T, k * (za - HALF), k * cz)); continue }
    if (o.id === 'top') continue
    // The passage keeps within the wall, which is thinner higher up, and comes out beside the turret.
    const half = o.id === 'bells' ? v.open : v.blind, X = doorAt(half, off, R), rim = Math.min(off + HALF, (o.id === 'bells' ? v.slim : v.h) - 0.06)
    if (o.to === PI) rooms.push(block(v.xc + X - HALF, cx - C, Y, T, k * (cz - HALF), k * (v.zc + rim)), block(v.xc + X - HALF, v.xc + X + HALF, Y, T, k * (v.zc + half), k * cz))
    else rooms.push(block(cx - HALF, v.xc + rim, Y, T, k * (v.zc + X - HALF), k * (cz - C)), block(v.xc + half, cx, Y, T, k * (v.zc + X - HALF), k * (v.zc + X + HALF)))
  }
  const loft = vice.doors.some(o => o.id === 'loft'), link = loft && w.attic ? block(v.xc - HALF, v.xc + HALF, w.attic.y, w.attic.y + HEAD, k * (w.attic.reach - 0.1), k * (v.zc - v.blind)) : null
  const space = (half: number, y: number) => block(v.xc - half, v.xc + half, y, y + HEAD, k * (v.zc - half), k * (v.zc + half)), opens = [block(-9, 0, 0, HEAD, -1e3, 1e3), space(v.blind, v.room), space(v.blind, v.loft), space(v.open, v.clear)]
  return { vice, r, R, k, rooms, opens, top: v.top + 2.7, trim: off - r - 0.02, link, off }
}
