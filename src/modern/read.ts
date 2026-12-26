import { MODERN_SECTIONS } from './controls'
import { MODERN_DEFAULT, type ModernDesign } from './design'

const controls = new Map(MODERN_SECTIONS.flatMap(s => s.controls).map(c => [c.key, c]))

/** Any value may be typed past the end of its slider, though not so far that the shape stops making sense. */
export function boundModern(key: keyof ModernDesign, v: number): number {
  const c = controls.get(key); if (!c || !('range' in c)) return v
  if (v <= 0 && 'zero' in c && c.zero) return 0
  if (key === 'crossingColumns') return v < 6 ? 4 : v < 10 ? 8 : 12
  if (c.kind === 'count') return Math.round(Math.min(key === 'forks' ? c.range[1] : c.range[1] * 1.5, Math.max(c.range[0], v)))
  return Math.min(c.range[1] * (c.kind === 'length' ? 1.5 : 1.2), Math.max(c.range[0] * 0.6, v))
}

/** Reads a design from anywhere, keeping what makes sense and taking the rest from the great forest. */
export function readModern(x: unknown): ModernDesign | undefined {
  if (!x || typeof x !== 'object') return undefined
  const src = x as Record<string, unknown>, out: Record<string, unknown> = { ...MODERN_DEFAULT }
  for (const k of Object.keys(MODERN_DEFAULT) as (keyof ModernDesign)[]) {
    const v = src[k], c = controls.get(k), was = MODERN_DEFAULT[k]
    if (typeof was === 'number') { if (typeof v === 'number' && Number.isFinite(v)) out[k] = boundModern(k, v) } else if (typeof was === 'boolean') { if (typeof v === 'boolean') out[k] = v } else if (c?.kind === 'choice' && c.options.some(o => o.value === v)) out[k] = v
  }
  return out as unknown as ModernDesign
}
