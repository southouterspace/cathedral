/**
 * How a luminaire throws its light. A web is a table of intensities, in candela for every thousand lumens, over the angle
 * from the axis and, where the beam is not round, over the angle about it. It is what an IES file holds.
 */
export interface Web {
  /** Angle from the axis, in radians, at which the table ends. Past it there is no light worth counting. */
  reach: number
  /** One row for a round beam, or ROWS rows for turns of a full circle about the axis, each with STEPS values from the axis outwards. */
  rows: Float32Array[]
}
export const STEPS = 64, ROWS = 16
const rad = Math.PI / 180, LN2 = Math.LN2

/** Intensity for a thousand lumens, `t` from the axis and `f` about it. */
export function intensity(w: Web, t: number, f = 0) {
  if (t >= w.reach) return 0
  const s = (t / w.reach) * (STEPS - 1), i = Math.min(STEPS - 2, Math.floor(s)), k = s - i, along = (r: Float32Array) => r[i] + (r[i + 1] - r[i]) * k
  if (w.rows.length === 1) return along(w.rows[0])
  const q = ((f / (2 * Math.PI)) % 1 + 1) % 1 * ROWS, a = Math.floor(q) % ROWS
  return along(w.rows[a]) + (along(w.rows[(a + 1) % ROWS]) - along(w.rows[a])) * (q - Math.floor(q))
}
export const peak = (w: Web) => w.rows.reduce((m, r) => r.reduce((a, b) => Math.max(a, b), m), 0)
/** Lumens in a web as it stands. */
export function flux(w: Web) {
  let sum = 0; const n = STEPS * 4, dt = w.reach / n
  for (const r of w.rows) for (let i = 0; i < n; i++) { const t = (i + 0.5) * dt, s = (t / w.reach) * (STEPS - 1), j = Math.min(STEPS - 2, Math.floor(s)); sum += (r[j] + (r[j + 1] - r[j]) * (s - j)) * Math.sin(t) * dt * ((2 * Math.PI) / w.rows.length) }
  return sum
}
function even(w: Web): Web { const k = 1000 / Math.max(1e-6, flux(w)); for (const r of w.rows) for (let i = 0; i < r.length; i++) r[i] *= k; return w }
const table = (reach: number, rows: number, at: (t: number, f: number) => number): Web => even({ reach, rows: Array.from({ length: rows }, (_, j) => Float32Array.from({ length: STEPS }, (_, i) => at((i / (STEPS - 1)) * reach, (j / rows) * 2 * Math.PI))) })

/** A beam named as the trade names it: by the angle across which it keeps half its strength. `wide` is that angle along the fitting, where it differs. */
export function beam(narrow: number, wide = narrow): Web {
  const a = (narrow / 2) * rad, b = (wide / 2) * rad, most = Math.max(a, b), reach = Math.min(Math.PI / 2, most * Math.sqrt(Math.log(100) / LN2))
  const fall = (t: number, f: number) => Math.exp(-LN2 * ((t * Math.cos(f) / b) ** 2 + (t * Math.sin(f) / a) ** 2)) * Math.max(0, Math.min(1, (Math.PI / 2 - t) * 6))
  return table(reach, Math.abs(narrow - wide) < 0.5 ? 1 : ROWS, fall)
}
/** A lantern or a crown: some of its light falls, some rises, and the rest glows from its sides. The axis points down. */
export const lantern = (down: number, up: number): Web => table(Math.PI, 1, t => { const c = Math.cos(t), side = Math.max(0, 1 - down - up); return (down * Math.max(0, c) ** 1.6 * 2.6) / (2 * Math.PI) + (up * Math.max(0, -c) ** 1.4 * 2.4) / (2 * Math.PI) + (side * Math.sin(t) * 1.1) / (Math.PI * Math.PI) })

/** Full angle at which the intensity has fallen to this share of its greatest. */
export function across(w: Web, share = 0.5, f = 0) { const top = peak(w); for (let i = 600; i >= 0; i--) { const t = (i / 600) * w.reach; if (intensity(w, t, f) >= top * share) return (2 * t) / rad } return 0 }

// ---- IES files -------------------------------------------------------------------------------------
export interface Ies { name: string; web: Web; lumens: number; watts: number }
/** Reads a photometric file of type C, in the form of ANSI/IES LM-63. Answers with what is wrong when it cannot. */
export function readIes(text: string): Ies | { error: string } {
  const lines = text.split(/\r\n|\n|\r/), at = lines.findIndex(l => /^\s*TILT\s*=/i.test(l))
  if (at < 0) return { error: 'This is not an IES file.' }
  if (!/NONE/i.test(lines[at])) return { error: 'Files whose lamp changes as it is tilted are not read.' }
  const tag = (k: string) => lines.slice(0, at).find(l => l.toUpperCase().startsWith(`[${k}]`))?.slice(k.length + 2).trim(), n = lines.slice(at + 1).join(' ').trim().split(/[\s,]+/).map(Number)
  if (n.length < 13 || n.slice(0, 13).some(v => !Number.isFinite(v))) return { error: 'The figures in this file are damaged.' }
  const [lamps, each, times, nv, nh, type] = n, watts = n[12], ballast = n[10] || 1
  if (type !== 1) return { error: 'Only files of type C are read. They are the usual kind for buildings.' }
  if (!(nv >= 2 && nv <= 1000 && nh >= 1 && nh <= 400)) return { error: 'The figures in this file are damaged.' }
  const V = n.slice(13, 13 + nv), H = n.slice(13 + nv, 13 + nv + nh), C = n.slice(13 + nv + nh, 13 + nv + nh + nv * nh)
  const rises = (a: number[]) => a.every((v, i) => Number.isFinite(v) && (!i || v > a[i - 1]))
  if (C.length < nv * nh || C.some(v => !Number.isFinite(v) || v < 0) || !rises(V) || !rises(H) || V[0] < 0 || V[nv - 1] > 180.01) return { error: 'The figures in this file are damaged.' }
  const last = H[nh - 1], row = (h: number, v: number) => {
    if (v < V[0] - 1e-6 || v > V[nv - 1] + 1e-6) return 0
    let i = 0; while (i < nv - 2 && V[i + 1] < v) i++
    const k = Math.min(1, Math.max(0, (v - V[i]) / (V[i + 1] - V[i]))); return C[h * nv + i] + (C[h * nv + i + 1] - C[h * nv + i]) * k
  }
  // A file may hold only a quarter or a half of a beam that is the same on its other sides.
  const turn = (f: number) => (last <= 90 ? (f > 270 ? 360 - f : f > 180 ? f - 180 : f > 90 ? 180 - f : f) : last <= 180 ? (f > 180 ? 360 - f : f) : f)
  const sample = (v: number, f: number) => { if (nh === 1 || last === 0) return row(0, v); const q = Math.min(last, Math.max(H[0], turn(f))); let j = 0; while (j < nh - 2 && H[j + 1] < q) j++; const k = (q - H[j]) / (H[j + 1] - H[j]); return row(j, v) * (1 - k) + row(j + 1, v) * k }
  const top = C.reduce((a, b) => Math.max(a, b), 0); if (!(top > 0)) return { error: 'This file gives no light.' }
  let end = nv - 1; while (end > 1 && Array.from({ length: nh }, (_, j) => C[j * nv + end]).every(c => c < top * 0.005)) end--
  const reach = Math.min(180, V[Math.min(nv - 1, end + 1)]), rows = nh === 1 || last === 0 ? 1 : ROWS
  const raw: Web = { reach: reach * rad, rows: Array.from({ length: rows }, (_, j) => Float32Array.from({ length: STEPS }, (_, i) => sample((i / (STEPS - 1)) * reach, (j / rows) * 360) * (times || 1) * ballast)) }
  // A file of absolute figures carries its lumens in its intensities.
  const lumens = Math.round(flux(raw)); void lamps; void each
  return { name: [tag('MANUFAC'), tag('LUMCAT') ?? tag('LUMINAIRE')].filter(Boolean).join(' ').slice(0, 60) || 'Imported light', web: even(raw), lumens, watts: Number.isFinite(watts) && watts > 0 ? watts : Math.round(lumens / 100) }
}
/** Writes a web as an IES file, for any lighting program to read. */
export function writeIes(name: string, w: Web, lumens: number, watts: number) {
  const step = w.reach < 0.6 ? 0.5 : w.reach < 1.2 ? 1 : 2.5, end = w.reach > Math.PI / 2 + 0.01 ? 180 : 90, V = Array.from({ length: Math.round(end / step) + 1 }, (_, i) => i * step), H = w.rows.length === 1 ? [0] : Array.from({ length: ROWS + 1 }, (_, i) => (i * 360) / ROWS)
  const wrap = (a: (string | number)[]) => { const out: string[] = []; for (let i = 0; i < a.length; i += 10) out.push(a.slice(i, i + 10).join(' ')); return out }
  return ['IESNA:LM-63-2002', '[TEST] Computed from its beam, not measured', '[TESTLAB] None', '[ISSUEDATE] None', '[MANUFAC] Cathedral', `[LUMCAT] ${name}`, 'TILT=NONE', `1 -1 1 ${V.length} ${H.length} 1 2 0 0 0`, `1 1 ${watts.toFixed(1)}`, ...wrap(V), ...wrap(H), ...H.flatMap(h => wrap(V.map(v => ((intensity(w, v * rad, h * rad) * lumens) / 1000).toFixed(1)))), ''].join('\r\n')
}

// ---- Colour and the eye ------------------------------------------------------------------------------
/** Colour of a black body, as linear light of brightness 1. Kim and others' fit to the Planckian locus, good from 1667 to 25000 K. */
function planck(T: number): [number, number, number] {
  const t = 1000 / Math.min(25000, Math.max(1667, T)), x = T < 4000 ? -0.2661239 * t ** 3 - 0.234358 * t ** 2 + 0.8776956 * t + 0.17991 : -3.0258469 * t ** 3 + 2.1070379 * t ** 2 + 0.2226347 * t + 0.24039
  const y = T < 2222 ? -1.1063814 * x ** 3 - 1.3481102 * x ** 2 + 2.18555832 * x - 0.20219683 : T < 4000 ? -0.9549476 * x ** 3 - 1.37418593 * x ** 2 + 2.09137015 * x - 0.16748867 : 3.081758 * x ** 3 - 5.8733867 * x ** 2 + 3.75112997 * x - 0.37001483
  const X = x / y, Z = (1 - x - y) / y
  return [3.2406 * X - 1.5372 - 0.4986 * Z, -0.9689 * X + 1.8758 + 0.0415 * Z, 0.0557 * X - 0.204 + 1.057 * Z].map(v => Math.max(0.004, v)) as [number, number, number]
}
/** The eye grows used to lamplight, but not wholly: white is set here, between the lamps of a church and day. */
const WHITE = planck(3600)
export function tint(kelvin: number): [number, number, number] { const c = planck(kelvin).map((v, i) => v / WHITE[i]), l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; return c.map(v => v / l) as [number, number, number] }

/**
 * How many lux one unit of the scene's light stands for. The live view turns day into night by a few steps of brightness,
 * where the real sky spans a million to one, so the worth of a unit changes with the height of the sun. `up` is its sine.
 * Level ground in the open is taken to have 100,000 lux under a high sun, 600 at sunset, 3.4 at the end of civil twilight
 * and a quarter of a lux under a full moon.
 */
export function luxOfUnit(up: number) {
  const at = [[-0.25, 0.7], [-0.105, 6], [0, 460], [0.15, 4200], [0.5, 9000], [1, 11000]]
  if (up <= at[0][0]) return at[0][1]
  for (let i = 1; i < at.length; i++) if (up <= at[i][0]) { const [a, p] = at[i - 1], [b, q] = at[i]; return Math.exp(Math.log(p) + ((up - a) / (b - a)) * (Math.log(q) - Math.log(p))) }
  return 11000
}
