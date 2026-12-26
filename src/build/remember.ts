type Read = [path: (string | symbol)[], value: unknown]

/** Watches which numbers and words of a design are read, however deep they lie. */
function watched<T extends object>(root: T, reads: Read[]) {
  const seen = new Set<string>(), veils = new WeakMap<object, object>()
  const veil = (o: object, path: (string | symbol)[], name: string): object => {
    const had = veils.get(o); if (had) return had
    const p = new Proxy(o, {
      get(t, k) {
        const v = Reflect.get(t, k); if (typeof k === 'symbol' || typeof v === 'function') return v
        const at = `${name}.${k}`
        if (v && typeof v === 'object') return veil(v, [...path, k], at)
        if (!seen.has(at)) { seen.add(at); reads.push([[...path, k], v]) }
        return v
      },
    })
    veils.set(o, p); return p
  }
  return veil(root, [], '') as T
}
const look = (root: unknown, path: (string | symbol)[]) => { let v = root as Record<string | symbol, unknown> | undefined; for (const k of path) { if (v === undefined || v === null) return undefined; v = v[k] as typeof v } return v }

const kept = new Map<string, { reads: Read[]; made: unknown }>()
export const forget = () => kept.clear()

/**
 * Makes a thing, or hands back the one made last time if nothing it was made from has changed. `from` must hold all that the
 * work reads: what it reads there is written down and compared. What comes back is shared, and must not be altered.
 */
export function remember<F extends object, T>(name: string, from: F, work: (from: F) => T): T {
  const was = kept.get(name)
  if (was && was.reads.every(([path, v]) => Object.is(look(from, path), v))) return was.made as T
  const reads: Read[] = [], made = work(watched(from, reads))
  kept.set(name, { reads, made }); return made
}
