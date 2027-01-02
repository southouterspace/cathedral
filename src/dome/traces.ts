import type { Trace, Traces } from '../build/bay'
import type { P2, Vec3 } from '../build/mesh'
import { archY, type BayDesign } from '../model/params'
import type { Plan } from '../model/plan'
import { domeOf, pendentive, reach } from './dome'

const TAU = Math.PI * 2
/** The lines that each control of the dome shapes. Without a dome they show where one would stand. */
export function domeTraces(d: BayDesign, l: Plan): Traces {
  const D = l.dome ?? domeOf({ ...d, dome: 'yes' }, l.g)!, { R, wall, S, ring, shelf, spring } = D, n = D.sides ? D.sides * 4 : 64, path = (p: Vec3[]): Trace => ({ set: 'whole', path: p })
  const at = (r: number, a: number, y: number): Vec3 => { const q = r * reach(D.sides, a); return [Math.cos(a) * q, y, Math.sin(a) * q] }, hoop = (r: number, y: number) => path(Array.from({ length: n + 1 }, (_, i) => at(r, (i / n) * TAU, y)))
  const ups = (r: number, y0: number, y1: number, k = D.faces) => Array.from({ length: k }, (_, i) => path([at(r, ((i + 0.5) / k) * TAU, y0), at(r, ((i + 0.5) / k) * TAU, y1)])), curve = (line: P2[], k: number) => Array.from({ length: k }, (_, i) => path(line.map(([r, y]) => at(r, (i / k) * TAU, y))))
  const under = (half: number, rise: number): P2[] => Array.from({ length: 25 }, (_, i) => { const r = half * Math.cos((i / 24) * (Math.PI / 2)) * (1 - D.eye / half) + D.eye; return [r, spring + archY(half, rise, r)] })
  const inner = under(R, D.rise), w = D.window, out = R + wall + 0.05
  const panes = w ? Array.from({ length: D.faces * D.per }, (_, i) => {
    // The outline of the light, bent round the drum.
    const mid = ((i + (D.per % 2 ? 0 : 0.5)) / (D.faces * D.per)) * TAU, line: P2[] = [[-w.half, w.sill], [w.half, w.sill], ...Array.from({ length: 13 }, (_, k): P2 => { const x = w.half * Math.cos((k / 12) * Math.PI); return [x, w.spring + archY(w.half, w.rise, Math.abs(x))] }), [-w.half, w.sill]]
    return path(line.map(([x, y]) => at(out, mid + x / R, y)))
  }) : [hoop(out, (shelf + spring) / 2)]
  const drum = [hoop(out, shelf), hoop(out, spring)], dark = [hoop(R, ring), hoop(R, shelf)], inside = [hoop(R, spring), ...curve(inner, 8)], outside = curve(D.outer, 8), L = D.lantern, top = D.outer[D.outer.length - 1]
  return {
    dome: [...[0, 1, 2, 3].map(k => path(Array.from({ length: 13 }, (_, i): Vec3 => { const [x, z] = pendentive(l.g, D, 1).at(i / 12), c = Math.cos((k * Math.PI) / 2), s = Math.sin((k * Math.PI) / 2); return [x * c + z * s, ring, z * c - x * s] }))), ...drum, ...outside],
    domePlan: [hoop(R, ring), ...drum, hoop(out, (shelf + spring) / 2)], domeArches: [...dark, ...ups(R, ring, shelf, Math.max(4, Math.round(d.domeArches)))], domeTiers: Array.from({ length: Math.max(1, Math.round(d.domeTiers)) + 1 }, (_, i) => hoop(R, ring + ((shelf - ring) * i) / Math.max(1, Math.round(d.domeTiers)))),
    domeDrum: [...drum, ...ups(out, shelf, spring, 8)], domeWall: [hoop(R, spring), hoop(R + wall, spring), hoop(R, shelf), hoop(R + wall, shelf)],
    domeWindows: panes, domeWindowShape: panes, domeWindowWidth: panes, domeWindowRise: panes, domeWindowLights: panes, domeOrder: ups(out, shelf, spring),
    domeRise: inside, domeInside: inside, domeRibs: curve(inner, Math.max(3, Math.min(48, Math.round(d.domeRibs)))), domeRibDepth: curve(inner, 8),
    domeShell: [...curve(inner, 4), ...curve(under(R + D.shell, D.rise + D.shell), 4)], domeShells: outside, domeOuterRise: outside, domeSwell: outside, domeCover: outside, domeOuterRibs: curve(D.outer, Math.max(4, Math.min(48, Math.round(d.domeOuterRibs)))),
    domeEye: [hoop(Math.max(0.05, D.eye), D.crown)], domeLantern: L ? [hoop(L.r, L.y), hoop(L.r, L.y + L.h * 0.56), ...ups(L.r, L.y, L.y + L.h * 0.56, 8), path([[0, L.y + L.h * 0.56, 0], [0, L.y + L.h, 0]])] : [path([[0, top[1], 0], [0, D.top, 0]])],
    domePinnacles: [1, -1].flatMap(x => [1, -1].map(z => path([[x * (S - 0.8), shelf, z * (S - 0.8)], [x * (S - 0.8), shelf + Math.max(1, d.domePinnacles * 0.3248), z * (S - 0.8)]]))), domeChain: [hoop(R + wall * 0.5, spring)],
  }
}
