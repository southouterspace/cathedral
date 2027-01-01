/** Numbers and choices that someone may set: what each is called, what the period did, and where shapes stop making sense. */
export type Measure<D = Record<string, unknown>> = {
  label: string; about?: string; section?: string
  /** Why it has no effect just now, or nothing where it has. */
  idle?: (d: D) => string | undefined
} & (
  | { kind: 'number'; /** What the builders of the period did. Past it is allowed, and said. */ period: readonly [number, number]; /** Past this it is held back. */ hard?: readonly [number, number]; step?: number; whole?: boolean; unit?: string; /** Metres in one unit, for lengths kept in another. */ metres?: number }
  | { kind: 'choice'; options: readonly { value: string; label: string; about?: string }[] }
)
export interface Note { key: string; label: string; text: string }
export interface Refusal { key: string; text: string }
export interface SetResult<D> { next: D; changed: { key: string; label: string; from: unknown; to: unknown }[]; notes: Note[]; refused: Refusal[] }
export interface Measures<D extends object> {
  fields: Record<string, Measure<D>>
  /** The key behind a key or a label, however it is written. */
  find: (ref: string) => string | undefined
  /** Lays a patch over a design. Nothing is dropped in silence: each value is taken, held back with a note, or refused with a reason. */
  set: (d: D, patch: Record<string, unknown>) => SetResult<D>
  /** Reads a design from anywhere, and falls back to the default for whatever makes no sense. */
  read: (x: unknown) => D
  /** Measures that stand outside what the period did. */
  beyond: (d: D) => string[]
  describe: (d: D, keys?: string[]) => Record<string, unknown>[]
}

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
/** Whether a text speaks of what was asked: in the same words however they are written, or in all of its words. */
export function speaks(ask: string, text: string) {
  const t = plain(text), words = ask.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2 && !['the', 'and', 'for', 'with'].includes(w)).map(w => plain(w).replace(/s$/, ''))
  return (plain(ask).length > 1 && t.includes(plain(ask))) || (words.length > 0 && words.every(w => t.includes(w)))
}
/** Letters that must change to turn one word into the other. */
function apart(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next }
  return row[b.length]
}
export const nearest = (ref: string, all: string[], n = 3) => all.map(k => ({ k, far: plain(k).includes(plain(ref)) ? 0 : apart(plain(ref), plain(k)) })).sort((a, b) => a.far - b.far).slice(0, n).map(x => x.k)
const tidy = (v: number) => Number(v.toFixed(4))

export function createMeasures<D extends object>(fields: Record<string, Measure<D>>, base: D): Measures<D> {
  const keys = Object.keys(fields), at = (d: D, k: string) => (d as Record<string, unknown>)[k]
  const find = (ref: string) => { if (Object.hasOwn(fields, ref)) return ref; const p = plain(ref), hits = keys.filter(k => plain(k) === p || plain(fields[k].label) === p); return hits.length === 1 ? hits[0] : undefined }
  const take = (k: string, v: unknown): { value?: unknown; note?: string; refuse?: string } => {
    const f = fields[k]
    if (f.kind === 'choice') {
      const o = f.options.find(o => o.value === v || (typeof v === 'string' && plain(o.label) === plain(v)))
      return o ? { value: o.value } : { refuse: `${f.label} is one of ${f.options.map(o => `"${o.value}" (${o.label})`).join(', ')}.` }
    }
    let n = typeof v === 'number' ? v : NaN
    if (typeof v === 'string') { const q = /^\s*(-?\d+(?:\.\d+)?)\s*(m)?\s*$/.exec(v); if (q && (!q[2] || f.metres || f.unit === 'm')) n = q[2] && f.metres ? Number(q[1]) / f.metres : Number(q[1]) }
    if (!Number.isFinite(n)) return { refuse: `${f.label} takes a number${f.unit ? ` in ${f.unit}` : ''}${f.metres ? ', or a length such as "12 m"' : ''}.` }
    const [lo, hi] = f.hard ?? f.period, held = Math.min(hi, Math.max(lo, f.whole ? Math.round(n) : tidy(n)))
    if (held !== n && (n < lo || n > hi)) return { value: held, note: `Held at ${held}. It can go from ${lo} to ${hi}.` }
    return { value: held, note: held < f.period[0] || held > f.period[1] ? `Beyond the period, which ran from ${f.period[0]} to ${f.period[1]}.` : undefined }
  }
  const set: Measures<D>['set'] = (d, patch) => {
    const next = { ...d } as Record<string, unknown>, out: SetResult<D> = { next: next as D, changed: [], notes: [], refused: [] }
    for (const [ref, v] of Object.entries(patch)) {
      const k = find(ref)
      if (!k) { out.refused.push({ key: ref, text: `There is no measure called ${ref}. Nearest: ${nearest(ref, keys).join(', ')}.` }); continue }
      const t = take(k, v); if (t.refuse) { out.refused.push({ key: k, text: t.refuse }); continue }
      if (next[k] !== t.value) out.changed.push({ key: k, label: fields[k].label, from: next[k], to: t.value })
      next[k] = t.value; if (t.note) out.notes.push({ key: k, label: fields[k].label, text: t.note })
    }
    for (const c of out.changed) { const why = fields[c.key].idle?.(next as D); if (why) out.notes.push({ key: c.key, label: c.label, text: why }) }
    return out
  }
  return {
    fields, find, set,
    read: x => { const src = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, out = { ...base } as Record<string, unknown>; for (const k of keys) { if (!Object.hasOwn(src, k)) continue; const t = take(k, fields[k].kind === 'number' && typeof src[k] === 'string' ? NaN : src[k]); if (t.value !== undefined) out[k] = t.value } return out as D },
    beyond: d => keys.filter(k => { const f = fields[k], v = at(d, k); return f.kind === 'number' && typeof v === 'number' && !f.idle?.(d) && (v < f.period[0] || v > f.period[1]) }),
    describe: (d, want = keys) => want.map(k => { const f = fields[k], why = f.idle?.(d), v = at(d, k); return f.kind === 'choice' ? { key: k, label: f.label, value: v, options: f.options.map(o => o.value), ...(why ? { idle: why } : {}) } : { key: k, label: f.label, value: v, period: f.period, ...(f.hard ? { limits: f.hard } : {}), ...(f.unit ? { unit: f.unit } : {}), ...(f.about ? { about: f.about } : {}), ...(why ? { idle: why } : {}) } }),
  }
}

/** The same measures as the shared kit's dials take them, for a panel. */
export const dialsOf = <D extends object>(m: Measures<D>, section?: string) => Object.entries(m.fields).filter(([, f]) => !section || f.section === section).map(([key, f]) => (f.kind === 'choice'
  ? { key, label: f.label, kind: 'choice', options: f.options.map(({ value, label }) => ({ value, label })) }
  : { key, label: f.label, kind: f.whole ? 'count' : f.metres ? 'length' : 'number', range: [f.period[0], f.period[1], f.step ?? (f.whole ? 1 : (f.period[1] - f.period[0]) / 100)] as const }))
