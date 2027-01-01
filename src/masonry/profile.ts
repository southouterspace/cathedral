import type { P2 } from '../build/mesh'

/** A corner of a drawn template, and the curve that leads on from it: 0 is straight, 1 a half circle outwards, -1 a half circle inwards. It is the "bulge" of a DXF drawing. */
export interface Node { x: number; y: number; bulge: number }
/**
 * Half of a rib or an arch, drawn from the top of its side (x is the half width, y is 0) to the nose on the middle line
 * (x is 0, y is 1); or the whole of a string course, from its foot on the wall (0, 0) to its head (0, 1), where x stands
 * out from the wall. Everything is in shares of the depth, so that a circle stays a circle at any size.
 */
export type Profile = Node[]
export type TemplateKind = 'rib' | 'arch' | 'string'
export interface Template { id: string; name: string; note: string; nodes: Profile }

const n = (x: number, y: number, bulge = 0): Node => ({ x, y, bulge })
/** A round nose of radius r on the middle line: where it leaves its neck, and the curve round to the tip. */
const near = (v: number) => Math.round(v * 1000) / 1000, nose = (r: number) => n(near(r * Math.cos(Math.PI / 6)), near(1 - r * 1.5), near(Math.tan(Math.PI / 6))), TIP = n(0, 1)

/** What the names mean, and who uses them, is in sources.md. The measures are drawn for this game. */
export const TEMPLATES: Record<TemplateKind, Template[]> = {
  rib: [
    { id: 'roll', name: 'Roll', note: 'A round nose between two hollows.', nodes: [n(0.5, 0), n(0.5, 0.34), n(0.43, 0.34, -0.4), n(0.27, 0.6), nose(0.26), TIP] },
    { id: 'keel', name: 'Keel', note: 'A roll drawn to an edge, like the keel of a ship. It catches one line of light.', nodes: [n(0.5, 0), n(0.5, 0.34), n(0.43, 0.34, -0.4), n(0.27, 0.58, 0.45), n(0.22, 0.8, -0.06), TIP] },
    { id: 'triple', name: 'Three rolls', note: 'A great roll with a lesser one at each side.', nodes: [n(0.5, 0), n(0.5, 0.2), n(0.47, 0.22, 0.9), n(0.33, 0.45, -0.5), n(0.2, 0.66), nose(0.2), TIP] },
    { id: 'fillet', name: 'Roll and fillet', note: 'A roll with a narrow flat down its nose.', nodes: [n(0.5, 0), n(0.5, 0.34), n(0.43, 0.34, -0.4), n(0.27, 0.57, 0.42), n(0.07, 0.94), n(0.07, 1), TIP] },
    { id: 'wave', name: 'Wave', note: 'A chamfer with a swelling between two hollows.', nodes: [n(0.5, 0), n(0.5, 0.42), n(0.46, 0.42, -0.3), n(0.37, 0.56, 0.4), n(0.21, 0.76, -0.3), n(0.12, 0.9), n(0.12, 1), TIP] },
    { id: 'ogee', name: 'Ogee', note: 'A round that turns into a hollow.', nodes: [n(0.5, 0), n(0.5, 0.3), n(0.44, 0.3, 0.38), n(0.28, 0.62, -0.38), n(0.1, 0.92), n(0.1, 1), TIP] },
    { id: 'casement', name: 'Casement', note: 'One wide, shallow hollow, as late masons liked it.', nodes: [n(0.5, 0), n(0.5, 0.24), n(0.45, 0.24, -0.45), n(0.15, 0.7), nose(0.15), TIP] },
    { id: 'chamfer', name: 'Chamfer', note: 'The edges cut away at 45 degrees. Every moulding starts from it.', nodes: [n(0.5, 0), n(0.5, 0.72), n(0.22, 1), TIP] },
  ],
  arch: [
    { id: 'rolls', name: 'Flat between rolls', note: 'A plain soffit with a roll at each edge.', nodes: [n(0.85, 0), n(0.85, 0.3, 0), n(0.8, 0.36, 1.2), n(0.52, 0.86, -0.3), n(0.44, 0.9), n(0, 0.9)] },
    { id: 'roll', name: 'Great roll', note: 'One round nose under the arch.', nodes: [n(0.85, 0), n(0.85, 0.3), n(0.74, 0.3, -0.45), n(0.42, 0.58), nose(0.36), TIP] },
    { id: 'keel', name: 'Keel', note: 'A roll drawn to an edge.', nodes: [n(0.85, 0), n(0.85, 0.3), n(0.74, 0.3, -0.45), n(0.42, 0.56, 0.45), n(0.3, 0.84, -0.06), TIP] },
    { id: 'chamfer', name: 'Chamfer', note: 'Cut away at 45 degrees.', nodes: [n(0.85, 0), n(0.85, 0.5), n(0.35, 1), TIP] },
  ],
  string: [
    { id: 'drip', name: 'Weathering and throat', note: 'A steep top sheds the rain, and the hollow beneath makes it drop clear.', nodes: [n(0, 0, -0.2), n(0.2, 0.16, -0.7), n(0.44, 0.14), n(0.54, 0.16, 0.3), n(0.58, 0.36), n(0, 1)] },
    { id: 'roll', name: 'Roll and hollow', note: 'A round over a hollow, for indoors.', nodes: [n(0, 0), n(0.06, 0, -0.4), n(0.36, 0.34, 0.9), n(0.36, 0.78), n(0.12, 0.86), n(0, 1)] },
    { id: 'scroll', name: 'Scroll', note: 'The upper half laps over the lower like thick paper.', nodes: [n(0, 0, -0.35), n(0.3, 0.3, 0.5), n(0.46, 0.5), n(0.54, 0.5, 0.55), n(0.3, 0.84), n(0, 1)] },
    { id: 'bevel', name: 'Chamfer', note: 'Two slopes and a flat face.', nodes: [n(0, 0), n(0.42, 0.34), n(0.42, 0.54), n(0, 1)] },
  ],
}
export const MOST_NODES = 16
export const templateOf = (kind: TemplateKind, p: Profile | null) => TEMPLATES[kind].find(t => p && JSON.stringify(t.nodes) === JSON.stringify(p)) ?? null

/** The ends stay where the stone needs them, and the rest stays on the sheet. */
export function tidy(kind: TemplateKind, p: Profile): Profile {
  const held = (v: number, a: number, b: number) => Math.round(Math.min(b, Math.max(a, v)) * 1000) / 1000
  return p.map((q, i) => ({
    x: i === p.length - 1 ? 0 : i === 0 ? (kind === 'string' ? 0 : held(q.x, 0.2, 1.4)) : held(q.x, 0, 1.4),
    y: i === 0 ? 0 : i === p.length - 1 && kind === 'string' ? 1 : held(q.y, 0, 1), bulge: i === p.length - 1 ? 0 : held(q.bulge, -1, 1.3),
  }))
}
export function readProfile(kind: TemplateKind, x: unknown): Profile | null {
  if (!Array.isArray(x) || x.length < 3 || x.length > MOST_NODES || !x.every(q => q && [q.x, q.y, q.bulge].every(Number.isFinite))) return null
  return tidy(kind, x as Profile)
}

/** The points along one curve of a template, without its first. */
function bend(a: Node, b: { x: number; y: number }, fine = Math.PI / 9): P2[] {
  const dx = b.x - a.x, dy = b.y - a.y, c = Math.hypot(dx, dy); if (Math.abs(a.bulge) < 0.01 || c < 1e-6) return [[b.x, b.y]]
  // The middle of the circle lies on the line across the chord; the curve swings to the right of the way it is drawn.
  const k = a.bulge, h = (1 - k * k) / (4 * k), cx = (a.x + b.x) / 2 - dy * h, cy = (a.y + b.y) / 2 + dx * h, turn = 4 * Math.atan(k), steps = Math.max(2, Math.ceil(Math.abs(turn) / fine)), sx = a.x - cx, sy = a.y - cy
  return Array.from({ length: steps }, (_, i) => { const t = ((i + 1) / steps) * turn, s = Math.sin(t), q = Math.cos(t); return [cx + sx * q - sy * s, cy + sx * s + sy * q] as P2 })
}
export const outline = (p: Profile, fine?: number): P2[] => [[p[0].x, p[0].y], ...p.slice(0, -1).flatMap((a, i) => bend(a, p[i + 1], fine))]
/** The whole of a rib or an arch: the drawn half and its mirror. */
export const mirrored = (p: Profile): Profile => [...p.slice(0, -1), { ...p[p.length - 1], bulge: p[p.length - 2].bulge }, ...p.slice(0, -1).reverse().map((q, i, all) => ({ x: -q.x, y: q.y, bulge: i < all.length - 1 ? p[p.length - 3 - i].bulge : 0 }))]
export const widthOf = (p: Profile) => Math.max(...outline(p).map(q => q[0]))

/** What a mason would say of a template before cutting to it. `size` is its depth, in metres. */
export function criticise(kind: TemplateKind, p: Profile, size: number): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [], pts = outline(p), legs = p.slice(0, -1).map((a, i) => Math.hypot(p[i + 1].x - a.x, p[i + 1].y - a.y) * size)
  const least = Math.min(...legs.filter(l => l > 1e-6))
  if (least < 0.012) out.push({ id: 'small', text: `One member is only ${Math.round(least * 1000)} mm wide. At this size it will crumble, or be lost from the floor.` })
  // The turn between what comes into a corner and what leaves it. A sharp outward turn leaves a thin edge.
  for (let i = 1; i < p.length - 1; i++) {
    const a = outline([p[i - 1], p[i]]), b = outline([p[i], p[i + 1]]), u = [a[a.length - 1][0] - a[a.length - 2][0], a[a.length - 1][1] - a[a.length - 2][1]], v = [b[1][0] - b[0][0], b[1][1] - b[0][1]]
    const turn = Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]), inner = 180 - (turn * 180) / Math.PI
    if (turn > 0 && inner < 50) { out.push({ id: 'thin', text: `The edge at point ${i + 1} is only ${Math.round(inner)}° thick. It will break in the cutting or the setting.` }); break }
  }
  if (kind === 'string') {
    const top = pts[pts.length - 1], far = pts.reduce((m, q) => (q[0] > m[0] + 1e-6 || (Math.abs(q[0] - m[0]) < 1e-6 && q[1] > m[1]) ? q : m), pts[0]), lay = (Math.atan2(top[1] - far[1], far[0]) * 180) / Math.PI
    if (lay < 30) out.push({ id: 'flat', text: `The top slopes only ${Math.round(lay)}°. Outdoors, water and frost will lie on it. Masons cut 45° or 60°.` })
    const under = pts.slice(0, pts.indexOf(far) + 1), low = under.some((q, i) => i > 0 && q[1] < under[i - 1][1] - 0.004)
    if (!low) out.push({ id: 'throat', text: 'There is no throat under it, so outdoors the rain will run back to the wall.' })
  } else if (pts.some((q, i) => i > 0 && q[0] > pts[i - 1][0] + 0.02)) out.push({ id: 'under', text: 'It is cut under, so a straight chisel cannot reach all of it. It throws deep shadow and takes a skilled hand.' })
  return out
}

const mm = (v: number) => (v * 1000).toFixed(2)
/** The sheet at full size, to print at 100% and cut out in zinc or board. */
export function toSvg(kind: TemplateKind, p: Profile, size: number, name: string) {
  const whole = kind === 'string' ? p : mirrored(p), xs = outline(whole), x0 = Math.min(...xs.map(q => q[0])) * size, x1 = Math.max(...xs.map(q => q[0])) * size, pad = 0.015, w = x1 - x0 + 2 * pad, h = size + 2 * pad + 0.03
  const at = (x: number, y: number) => `${mm(x * size - x0 + pad)} ${mm((kind === 'string' ? size - y * size : y * size) + pad)}`, flip = kind === 'string' ? -1 : 1
  const d = whole.map((q, i) => { if (!i) return `M${at(q.x, q.y)}`; const a = whole[i - 1], k = a.bulge; if (Math.abs(k) < 0.01) return `L${at(q.x, q.y)}`; const r = (Math.hypot(q.x - a.x, q.y - a.y) * size * (1 + k * k)) / (4 * Math.abs(k)); return `A${mm(r)} ${mm(r)} 0 ${Math.abs(k) > 1 ? 1 : 0} ${k * flip > 0 ? 1 : 0} ${at(q.x, q.y)}` }).join('') + 'Z'
  const safe = name.replace(/[<>&"]/g, '')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${mm(w)}mm" height="${mm(h)}mm" viewBox="0 0 ${mm(w)} ${mm(h)}"><path d="${d}" fill="none" stroke="#000" stroke-width="0.3"/>${kind === 'string' ? '' : `<path d="M${at(0, 0)}L${at(0, 1)}" stroke="#000" stroke-width="0.15" stroke-dasharray="4 2 1 2"/>`}<path d="M${mm(pad)} ${mm(size + 2 * pad + 0.006)}h50m-50 -2v4m50 -4v4" stroke="#000" stroke-width="0.3" fill="none"/><text x="${mm(pad)}" y="${mm(size + 2 * pad + 0.016)}" font-size="4" font-family="sans-serif">${safe}, full size. The line above is 50 mm.</text></svg>`
}
/** The same outline for a saw or a cutter, in millimetres, its curves kept as true arcs. */
export function toDxf(kind: TemplateKind, p: Profile, size: number) {
  const whole = kind === 'string' ? p : mirrored(p)
  // Ribs are drawn nose down on paper, so y is turned over, and with it the way every curve swings.
  const s = kind === 'string' ? 1 : -1, line = (...x: (string | number)[]) => x.join('\n')
  return [line(0, 'SECTION', 2, 'ENTITIES'), line(0, 'POLYLINE', 8, 'TEMPLATE', 66, 1, 70, 1, 10, 0, 20, 0, 30, 0),
    ...whole.map(q => line(0, 'VERTEX', 8, 'TEMPLATE', 10, mm(q.x * size), 20, mm(s * q.y * size), 30, 0, 42, (s * q.bulge).toFixed(6))), line(0, 'SEQEND', 0, 'ENDSEC', 0, 'EOF'), ''].join('\n')
}
