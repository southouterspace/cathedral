import { createHistory } from './history'
import { compare, gradeOf, letBe, round, worst, type Finding } from './judge'
import { nearest, type Measures, type SetResult } from './measures'
import { mend, reach, type Knob } from './solve'

/** A shape to begin from, with where it was read. */
export interface Model { id: string; name: string; about: string; source?: string; patch: Record<string, unknown> }
/** A line of the geometry. It rests at simple ratios, and moving it carries what hangs from it. */
export interface Line<D> { id: string; label: string; at: number; unit: string; rests: { at: number; label: string }[]; move: (at: number) => Partial<D> }
/** Parts that may be shaped by themselves, and the measures each may have of its own. */
export interface Apart<D> { groups: Record<string, readonly string[]>; places: (d: D, group: string) => string[]; /** How the places are counted. */ counted?: string; of: (d: D, group: string, place: string) => Record<string, unknown>; put: (d: D, group: string, place: string, own: Record<string, unknown>) => D; all: (d: D) => { group: string; place: string; own: Record<string, unknown> }[] }

export interface Meaning { title: string; text: string; source: string; quote?: string; /** The sources were searched and say nothing. */ silent?: true }

/** One instrument of design. Everything but its measures may be left out. `W` is the whole work, and `D` the part of it that this shapes. */
export interface Tool<W, D extends object> {
  name: string; title: string; about: string
  measures: Measures<D>
  get: (w: W) => D; put: (w: W, d: D) => W
  /** Judged against the whole work, for what one tool does may fail in another's part. */
  judge?: (w: W) => Finding[]
  /** What can be read off the design but not set. */
  facts?: (w: W) => Record<string, string | number>
  models?: Model[]; lines?: (w: W) => Line<D>[]; apart?: Apart<D>; knobs?: Knob[]
  /** What it has meant, each with its source. Asked by a part, a number, or words. */
  meanings?: (ask: string) => Meaning[]
}
export const defineTool = <W, D extends object>(t: Tool<W, D>): Tool<W, D> => t

export type Step =
  | { tool: string; action: 'set'; values: Record<string, unknown>; /** One part by itself, as "group: place". */ only?: string }
  | { tool: string; action: 'alike'; only: string }
  | { tool: string; action: 'begin'; model: string }
  | { tool: string; action: 'draw'; line: string; to: string | number }
  | { tool: string; action: 'mend'; keep?: string[] }
  /** Changes one measure until a fact is a number, or that many times another fact. */
  | { tool: string; action: 'aim'; measure: string; fact: string; to: number; times?: string }
  | { action: 'undo' | 'redo' }
export interface Look { tool?: string; section?: string; find?: string; apart?: boolean }
export interface Done { ok: boolean; /** Why nothing was changed. */ error?: string; kept: boolean; said: string[]; findings: { grade: string; margin?: number; worst?: string; shifted: ReturnType<typeof compare>; trouble: Finding[] } }

// Each tool shapes another part of the work, so the workshop holds them without their own types.
type Any<W> = Tool<W, Record<string, unknown>>
class Refused extends Error {}

/** The tools on one work. People and agents use the same calls: look, try, act and reach. */
export function createWorkshop<W>({ tools, start, allow = () => true }: { tools: readonly unknown[]; start: W; /** Whether a step may be taken. */ allow?: (s: Step) => boolean }) {
  const all = tools as Any<W>[], past = createHistory(start)
  const judge = (w: W) => all.flatMap(t => t.judge?.(w).map(f => ({ ...f, id: `${t.name}.${f.id}` })) ?? [])
  const toolOf = (name: string) => { const t = all.find(t => t.name === name); if (!t) throw new Refused(`There is no tool called ${name}. There are ${all.map(t => t.name).join(', ')}.`); return t }
  const partOf = (t: Any<W>, d: Record<string, unknown>, only: string) => {
    if (!t.apart) throw new Refused(`Nothing in ${t.name} can be shaped by itself.`)
    const i = only.indexOf(':'), group = only.slice(0, Math.max(0, i)).trim(), place = only.slice(i + 1).trim()
    if (!Object.hasOwn(t.apart.groups, group)) throw new Refused(`Name a part as "group: place". The groups are ${Object.keys(t.apart.groups).join(', ')}.`)
    const places = t.apart.places(d, group); if (!places.includes(place)) throw new Refused(`There is no ${group} at "${place}". Nearest: ${nearest(place, places).map(p => `"${p}"`).join(', ')}.`)
    return { a: t.apart, group, place }
  }
  const tell = (r: SetResult<Record<string, unknown>>) => { if (r.refused.length) throw new Refused(r.refused.map(x => x.text).join(' ')); return [...r.changed.map(c => `${c.label} (${c.key}): ${String(c.from)} to ${String(c.to)}`), ...r.notes.map(n => `${n.label}: ${n.text}`)] }

  function step(w: W, s: Exclude<Step, { action: 'undo' | 'redo' }>): { w: W; said: string[] } {
    const t = toolOf(s.tool), d = t.get(w)
    switch (s.action) {
      case 'set': {
        if (!s.only) { const r = t.measures.set(d, s.values), said = tell(r); return { w: t.put(w, r.next), said } }
        const { a, group, place } = partOf(t, d, s.only), may = a.groups[group], r = t.measures.set({ ...d, ...a.of(d, group, place) }, s.values), said = tell(r), wrong = r.changed.find(c => !may.includes(c.key))
        if (wrong) throw new Refused(`${wrong.label} is the same for every ${group}. By itself a ${group} may have ${may.join(', ')}.`)
        // What is set back to the common value is forgotten, so that the part follows its neighbours again.
        return { w: t.put(w, a.put(d, group, place, Object.fromEntries(may.filter(k => r.next[k] !== d[k]).map(k => [k, r.next[k]])))), said: said.map(x => `${place}. ${x}`) }
      }
      case 'alike': { const { a, group, place } = partOf(t, d, s.only); return { w: t.put(w, a.put(d, group, place, {})), said: [`${place} is like its neighbours again.`] } }
      case 'begin': {
        const m = t.models?.find(m => m.id === s.model || m.name === s.model); if (!m) throw new Refused(t.models?.length ? `Models: ${t.models.map(m => m.id).join(', ')}.` : `${t.name} has no models.`)
        const r = t.measures.set(d, m.patch); tell(r)
        // Parts that were shaped by themselves belonged to what stood before.
        const clean = t.apart?.all(r.next).reduce((x, o) => t.apart!.put(x, o.group, o.place, {}), r.next) ?? r.next; return { w: t.put(w, clean), said: [`Begun from ${m.name}.`] }
      }
      case 'draw': {
        const lines = t.lines?.(w) ?? [], l = lines.find(l => l.id === s.line || l.label === s.line); if (!l) throw new Refused(lines.length ? `Lines: ${lines.map(l => l.id).join(', ')}.` : `${t.name} has no lines to draw.`)
        const rest = typeof s.to === 'string' ? l.rests.find(r => r.label === s.to) : undefined; if (typeof s.to === 'string' && !rest) throw new Refused(`${l.label} rests at ${l.rests.map(r => `"${r.label}"`).join(', ')}. A number in ${l.unit} sets it anywhere.`)
        const r = t.measures.set(d, l.move(rest?.at ?? (s.to as number))), said = tell(r); return { w: t.put(w, r.next), said: said.map(x => `${l.label}. ${x}`) }
      }
      case 'mend': {
        if (!t.knobs) throw new Refused(`${t.name} cannot be mended for you. Each finding says what would help.`)
        const keep = (s.keep ?? []).map(k => { const f = t.measures.find(k); if (!f) throw new Refused(`There is no measure called ${k}. Nearest: ${nearest(k, Object.keys(t.measures.fields)).join(', ')}.`); return f })
        const was = judge(w), mine = (f: Finding) => f.id.startsWith(`${t.name}.`), r = mend(d, x => letBe(was, judge(t.put(w, x)), mine), (x, k, v) => t.measures.set(x, { [k]: v }).next, t.knobs.map(k => ({ ...k, helps: k.helps?.map(h => (h.includes('.') ? h : `${t.name}.${h}`)) })), keep), past = t.measures.beyond(r.next).filter(k => r.changed.includes(k)), other = judge(t.put(w, r.next)).filter(f => !mine(f) && f.grade !== 'stands')
        return { w: t.put(w, r.next), said: [...r.changed.map(k => `${t.measures.fields[k].label} (${k}): ${String(d[k])} to ${String(r.next[k])}`), ...past.map(k => `${t.measures.fields[k].label} is now beyond the period. Name it in keep to hold it.`), r.sound ? (other.length ? `All of ${t.name} stands. Still in trouble elsewhere: ${other.map(f => f.id).join(', ')}.` : 'Everything stands.') : 'This did not make everything stand.'] }
      }
      case 'aim': {
        const k = t.measures.find(s.measure), f = k && t.measures.fields[k]; if (!k || !f || f.kind !== 'number') throw new Refused(`There is no number called ${s.measure}. Nearest: ${nearest(s.measure, Object.keys(t.measures.fields)).join(', ')}.`)
        const at = (v: number) => t.put(w, t.measures.set(d, { [k]: v }).next), off = (v: number) => { const facts = t.facts?.(at(v)) ?? {}, a = facts[s.fact], b = s.times ? facts[s.times] : 1; if (typeof a !== 'number' || typeof b !== 'number') throw new Refused(`The facts of ${t.name} are ${Object.keys(facts).join(', ')}.`); return a - s.to * b }
        let [lo, hi] = f.period, a = off(lo); if (a * off(hi) > 0) throw new Refused(`${f.label} cannot bring ${s.fact} there within the period.`)
        for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2, v = off(mid); if (a * v > 0) { lo = mid; a = v } else hi = mid }
        const r = t.measures.set(d, { [k]: (lo + hi) / 2 }); return { w: t.put(w, r.next), said: [...tell(r), `${s.fact} is now ${String(t.facts!(t.put(w, r.next))[s.fact])}.`] }
      }
    }
  }
  /** Takes the steps in order. All are kept, or none. */
  function run(steps: Step[], keep: boolean): Done {
    const before = past.now(), was = judge(before), report = (w: W, said: string[], kept: boolean, error?: string): Done => { const now = judge(w), low = worst(now); return { ok: !error, ...(error ? { error } : {}), kept, said, findings: { grade: gradeOf(now), margin: round(low?.margin), worst: low?.label, shifted: compare(was, now), trouble: now.filter(f => f.grade !== 'stands').map(f => ({ ...f, margin: round(f.margin) })) } } }
    let w = before; const said: string[] = []
    try {
      if (!Array.isArray(steps) || !steps.length) throw new Refused('Give at least one step.')
      for (const [i, s] of steps.entries()) {
        if (!allow(s)) throw new Refused(`Step ${i + 1} needs a person.`)
        if (!('tool' in s)) { if (steps.length > 1 || !keep) throw new Refused(`${s.action} goes by itself.`); if (!past[s.action]()) throw new Refused(`There is nothing to ${s.action}.`); return report(past.now(), [s.action === 'undo' ? 'Taken back.' : 'Done again.'], true) }
        if (!['set', 'alike', 'begin', 'draw', 'mend', 'aim'].includes(s.action)) throw new Refused(`Step ${i + 1}: the actions are set, alike, begin, draw, mend, aim, undo and redo.`)
        try { const r = step(w, s); w = r.w; said.push(...r.said) } catch (e) { if (e instanceof Refused) throw new Refused(`Step ${i + 1}: ${e.message}`); throw e }
      }
    } catch (e) { if (!(e instanceof Refused)) throw e; return report(before, [], false, `${e.message} Nothing was changed.`) }
    if (keep) past.push(w); return report(w, said, keep)
  }

  function look(q: Look = {}): unknown {
    const w = past.now(), found = judge(w), low = worst(found), sum = { grade: gradeOf(found), margin: round(low?.margin), worst: low?.label }
    if (q.find) { const p = q.find.toLowerCase(); return all.flatMap(t => { const d = t.get(w), keys = Object.entries(t.measures.fields).filter(([k, f]) => `${k} ${f.label} ${f.section ?? ''} ${f.about ?? ''}`.toLowerCase().includes(p)).map(([k]) => k); return keys.length ? [{ tool: t.name, measures: t.measures.describe(d, keys) }] : [] }) }
    if (!q.tool) return { ...sum, tools: all.map(t => ({ tool: t.name, title: t.title, about: t.about, sections: [...new Set(Object.values(t.measures.fields).flatMap(f => f.section ?? []))], facts: t.facts?.(w), beyondPeriod: t.measures.beyond(t.get(w)) })), findings: found.map(f => ({ id: f.id, margin: round(f.margin), grade: f.grade })) }
    let t: Any<W>; try { t = toolOf(q.tool) } catch (e) { return { error: (e as Error).message } }
    const d = t.get(w), keys = Object.keys(t.measures.fields).filter(k => !q.section || t.measures.fields[k].section === q.section)
    return {
      tool: t.name, about: t.about, facts: t.facts?.(w), measures: t.measures.describe(d, keys), findings: found.filter(f => f.id.startsWith(t.name + '.')).map(f => ({ ...f, margin: round(f.margin) })),
      ...(t.models ? { models: t.models.map(m => ({ id: m.id, name: m.name, about: m.about })) } : {}),
      ...(t.lines ? { lines: t.lines(w).map(l => ({ id: l.id, label: l.label, at: round(l.at), unit: l.unit, rests: l.rests.map(r => r.label) })) } : {}),
      ...(t.apart ? { ...(t.apart.counted ? { counted: t.apart.counted } : {}), apart: q.apart ? Object.entries(t.apart.groups).map(([group, may]) => ({ group, may, places: t.apart!.places(d, group) })) : { groups: Object.keys(t.apart.groups), now: t.apart.all(d) } } : {}),
    }
  }
  return {
    now: past.now, judge: () => judge(past.now()), look,
    act: (steps: Step[]) => run(steps, true),
    /** As `act`, and then everything is as it was. */
    try: (steps: Step[]) => run(steps, false),
    /** What a part, a number or a word has meant, from the sources alone. */
    meaning: (ask: string) => { const seen = new Set<string>(), found = all.flatMap(t => t.meanings?.(String(ask)) ?? []).filter(m => !seen.has(m.title + m.source) && seen.add(m.title + m.source)); return found.length ? found : { error: `The sources kept here say nothing of "${ask}". Do not supply a meaning of your own.` } },
    /** How far one measure may go before something no longer stands. */
    reach: (name: string, key: string) => {
      try {
        const t = toolOf(name), k = t.measures.find(key), f = k ? t.measures.fields[k] : undefined, w = past.now(), d = t.get(w)
        if (!k || !f) return { error: `There is no measure called ${key}. Nearest: ${nearest(key, Object.keys(t.measures.fields)).join(', ')}.` }
        if (f.kind !== 'number') return { error: `${f.label} is a choice. Try each instead.` }
        const idle = f.idle?.(d); if (idle) return { error: idle }
        const was = judge(w), mine = (f: Finding) => f.id.startsWith(`${t.name}.`), at = (v: number) => t.put(w, t.measures.set(d, { [k]: v }).next), r = reach(d[k] as number, f.hard ?? f.period, v => gradeOf(letBe(was, judge(at(v)), mine)) === 'stands', f.whole ? 0.5 : undefined)
        if (!r) return { error: 'Something does not stand as it is. Mend it first.' }
        const inward = (v: number, up: boolean) => (f.whole ? (up ? Math.ceil(v - 1e-9) : Math.floor(v + 1e-9)) : Math[up ? 'ceil' : 'floor'](v * 100 + (up ? -1e-6 : 1e-6)) / 100)
        return { key: k, label: f.label, unit: f.unit, now: d[k], least: inward(r.least, true), most: inward(r.most, false), period: f.period, mostInPeriod: Math.min(f.period[1], inward(r.most, false)) }
      } catch (e) { if (e instanceof Refused) return { error: e.message }; throw e }
    },
  }
}
export type Workshop<W> = ReturnType<typeof createWorkshop<W>>
