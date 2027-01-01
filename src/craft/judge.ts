/** What an engineer, an organ builder or a priest would say of a design, all in one form. */
export type Grade = 'stands' | 'risk' | 'fails'
export interface Finding { id: string; label: string; /** 1 is the edge and 1.5 is safe. Left out where nothing is measured. */ margin?: number; grade: Grade; why: string; fix?: string }
const RANK = { fails: 0, risk: 1, stands: 2 } as const
/** A finding from its margin: under 1 it fails, and under 1.5 it is at risk. */
export const finding = (id: string, label: string, margin: number, why: string, fix?: string): Finding => { const m = Number.isFinite(margin) ? Math.min(20, Math.max(0, margin)) : margin === Infinity ? 20 : 0, grade = m < 1 ? 'fails' : m < 1.5 ? 'risk' : 'stands'; return { id, label, margin: m, grade, why, ...(fix && grade !== 'stands' ? { fix } : {}) } }
/** Trouble that was there already, and is no worse, is let be: whoever shapes one thing cannot always mend another. */
export const letBe = (was: Finding[], now: Finding[], mine: (f: Finding) => boolean = () => false): Finding[] => now.map(f => { const p = was.find(w => w.id === f.id); return !mine(f) && p && p.grade !== 'stands' && RANK[f.grade] >= RANK[p.grade] && (f.margin ?? 0) >= (p.margin ?? 0) - 1e-6 ? { ...f, grade: 'stands', margin: 20 } : f })
export const worst = (all: Finding[]): Finding | undefined => all.reduce<Finding | undefined>((p, c) => (!p || RANK[c.grade] < RANK[p.grade] || (c.grade === p.grade && (c.margin ?? 99) < (p.margin ?? 99)) ? c : p), undefined)
export const gradeOf = (all: Finding[]): Grade => worst(all)?.grade ?? 'stands'
/** How far a design is from sound, as one number. 0 is sound, and trouble moved from one part to the next is still trouble. */
export const need = (all: Finding[], target = 1.5) => all.reduce((s, c) => s + (c.margin === undefined ? (c.grade === 'stands' ? 0 : c.grade === 'risk' ? 0.3 : 2) : Math.max(0, Math.log(target / Math.max(0.05, c.margin)))), 0)
export interface Shift { id: string; label: string; from?: number; to?: number; was?: Grade; now?: Grade }
/** What changed between two judgements, and no more. */
export function compare(a: Finding[], b: Finding[], least = 0.05): Shift[] {
  const was = new Map(a.map(f => [f.id, f])), ids = new Set([...a, ...b].map(f => f.id)), now = new Map(b.map(f => [f.id, f]))
  return [...ids].flatMap(id => { const p = was.get(id), q = now.get(id); return p && q && p.grade === q.grade && Math.abs((p.margin ?? 0) - (q.margin ?? 0)) < least ? [] : [{ id, label: (q ?? p)!.label, from: round(p?.margin), to: round(q?.margin), was: p?.grade, now: q?.grade }] })
}
export const round = (v: number | undefined) => (v === undefined ? undefined : Math.round(v * 100) / 100)
