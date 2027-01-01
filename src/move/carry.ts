/** Designs live in the browser, under one address. This carries them from the old address to the new one, between two windows of the same browser. */
export const OLD = 'https://cathedral-zeta.vercel.app', NEW = 'https://cathedral.southouterspace.workers.dev'
const DESIGNS = 'cathedral.bay.v1', OURS = /^cathedral\./
export type Packed = Record<string, string>

export function pack(from: Storage): Packed {
  const out: Packed = {}
  for (let i = 0; i < from.length; i++) { const k = from.key(i)!; if (OURS.test(k)) out[k] = from.getItem(k)! }
  return out
}

interface Held { design?: unknown; versions?: { id?: unknown }[] }
const read = (s: string | null | undefined): Held | null => { try { const x = JSON.parse(s ?? 'null') as unknown; return x && typeof x === 'object' ? x as Held : null } catch { return null } }

/** Adds what was carried to what is here, and never writes over a design already here. Carrying the same things twice changes nothing. Returns how many designs arrived. */
export function unpack(got: unknown, into: Storage, now: number): number {
  if (!got || typeof got !== 'object') return 0
  const all = got as Record<string, unknown>
  for (const [k, v] of Object.entries(all)) if (OURS.test(k) && k !== DESIGNS && typeof v === 'string' && into.getItem(k) === null) into.setItem(k, v)
  const theirs = read(typeof all[DESIGNS] === 'string' ? all[DESIGNS] : null)
  if (!theirs?.design) return 0
  const here = read(into.getItem(DESIGNS)), coming = Array.isArray(theirs.versions) ? theirs.versions : []
  if (!here?.design) { into.setItem(DESIGNS, JSON.stringify(theirs)); return coming.length + 1 }
  const kept = Array.isArray(here.versions) ? here.versions : [], ids = new Set(kept.map(v => String(v.id)))
  const { versions: _, ...open } = theirs, text = JSON.stringify(open)
  const same = (v: object) => { const { id: _i, name: _n, at: _a, versions: _v, ...rest } = v as Record<string, unknown>; return JSON.stringify(rest) === text }
  const fresh: object[] = coming.filter(v => !ids.has(String(v?.id)))
  if (!same(here) && !kept.some(same)) fresh.push({ id: `carried-${now}`, name: 'Open at the old address', at: now, ...open })
  if (fresh.length) into.setItem(DESIGNS, JSON.stringify({ ...here, versions: [...kept, ...fresh] }))
  return fresh.length
}

/** `?move` on the old address offers to send the designs; on the new one it waits for them. Nobody sees this without asking for it. */
export const moving = () => new URLSearchParams(location.search).has('move') && [OLD, NEW].includes(location.origin)
