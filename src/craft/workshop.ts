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

/** A place that can hold something from a library: a window, a niche, a wall. */
export interface Spot { id: string; where: string; /** Places that may be given one thing together. */ group?: string; groupName?: string; kind?: string; holds: string[]; /** How many things it can show. */ room: number; /** True where someone chose it. */ own: boolean; more?: Record<string, unknown>; /** Where to stand to see it. */ view?: () => { from: [number, number, number]; to: [number, number, number]; near?: number; wide?: number; up?: [number, number, number]; inside?: boolean } | undefined; /** What someone who would use it should know first. */ note?: string }
/** One thing in a library, with what it means and where that was read. */
export interface Item { id: string; name: string; shelf: string; text: string; source: string; /** The kinds of place it was made for. */ suits?: readonly string[]; [more: string]: unknown }
/** Places, and the library of what may go in them. */
export interface Places<W> { how: string; spots: (w: W) => Spot[]; shelf: () => Item[]; /** What may be said of the manner of it. */ with?: Measures<object>; put: (w: W, at: string[], what: string[], more: Record<string, unknown>) => W; clear: (w: W, at: string[]) => W }

/** Something drawn line by line, by moves that have names. Each move is told what things it meets, and works out the numbers itself. */
export interface Board<W> { how: string; /** What can be drawn on. */ sheets: (w: W) => { id: string; where: string }[]; /** Every move, and what may be said with it. */ moves: Record<string, { about: string; with: Record<string, string> }>; /** What is on a sheet now, with names for all that a move can point at. */ read: (w: W, on: string) => unknown; make: (w: W, on: string, move: string, how: Record<string, unknown>) => { w: W; said: string[] } | { error: string } }

/** What something is made of: what it weighs and bears, where a design may use it, who has built with it, and what Scripture says of it. */
export interface Matter { id: string; name: string; seen: boolean; about: string; density?: number; /** MPa that may be relied on. */ bears?: number; source: string; uses: { tool: string; measure: string; value: string }[]; built?: { text: string; source: string }; meaning?: { text: string; source: string } }

/** A whole course of things laid by one rule, such as a story along a wall. What it lays can be changed afterwards, place by place. */
export interface Course<W> { about: string; with: Measures<object>; lay: (w: W, how: never) => { w: W; said: string[] } }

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
  models?: Model[]; lines?: (w: W) => Line<D>[]; apart?: Apart<D>; knobs?: Knob[]; places?: Places<W>; board?: Board<W>; courses?: Record<string, Course<W>>; matter?: Matter[]
  /** Who stands behind its rules. */
  sources?: readonly { says: string; source: string; quote?: string }[]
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
  /** Puts something from the library in a place, or several in order. `at` names one place, a group, or a list of them. */
  | { tool: string; action: 'place'; at: string | string[]; what: string | string[]; with?: Record<string, unknown> }
  /** Gives a place back what it holds by custom. */
  | { tool: string; action: 'clear'; at: string | string[] }
  /** Lays a whole course at once. */
  | { tool: string; action: 'lay'; course: string; with?: Record<string, unknown> }
  /** Makes one move on something that is drawn line by line. */
  | { tool: string; action: 'trace'; on: string; move: string; with?: Record<string, unknown> }
  | { action: 'undo' | 'redo' }
export interface Look { tool?: string; /** What is drawn on this sheet, by name. */ on?: string; section?: string; find?: string; /** Lists every part or place by itself. */ apart?: boolean }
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
      case 'place': case 'clear': {
        const P = t.places; if (!P) throw new Refused(`Nothing can be placed with ${t.name}. Tools with places: ${all.filter(t => t.places).map(t => t.name).join(', ')}.`)
        const spots = P.spots(w), at = [s.at].flat().map(String), here = at.flatMap(id => { const l = spots.filter(x => x.id === id || x.group === id); if (!l.length) throw new Refused(`There is no place called "${id}" in ${t.name}. Nearest: ${nearest(id, [...new Set(spots.flatMap(x => [x.id, x.group ?? x.id]))]).map(x => `"${x}"`).join(', ')}.`); return l })
        if (!here.length) throw new Refused('Name a place.')
        if (s.action === 'clear') { const next = P.clear(w, at); return { w: next, said: at.map(id => `${id} is as it is by custom.`) } }
        const shelf = P.shelf(), what = [s.what].flat().map(String).map(x => { if (x === 'none') return x; const p = x.toLowerCase(), i = shelf.find(i => i.id === x) ?? shelf.find(i => i.name.toLowerCase() === p); if (!i) throw new Refused(`The library of ${t.name} has nothing called "${x}". Nearest: ${nearest(x, shelf.map(i => i.id)).join(', ')}.`); return i.id })
        if (!what.length || (what.includes('none') && what.length > 1)) throw new Refused('Name what goes there, or "none" by itself.')
        const small = here.find(x => what.length > x.room); if (small) throw new Refused(`${small.where} (${small.id}) has room for ${small.room}, and ${what.length} were given.${small.note ? ` ${small.note}` : ''}`)
        let more: Record<string, unknown> = {}; const said: string[] = []
        if (s.with) { if (!P.with) throw new Refused(`${t.name} takes no "with".`); const r = P.with.set({}, s.with); if (r.refused.length) throw new Refused(r.refused.map(x => x.text).join(' ')); more = r.next as Record<string, unknown>; said.push(...r.notes.map(n => `${n.label}: ${n.text}`)) }
        const name = (id: string) => shelf.find(i => i.id === id)?.name ?? id, thing = shelf.find(i => i.id === what[0]), odd = thing?.suits && here.find(x => x.kind && !thing.suits!.includes(x.kind))
        for (const id of at) { const l = spots.filter(x => x.id === id || x.group === id), was = [...new Set(l.flatMap(x => x.holds))]; if (!s.with && was.join() === what.join()) continue; said.push(`${l[0].id === id ? l[0].where : l[0].groupName}: ${was.length ? was.map(name).join(', ') : 'nothing'} gives way to ${what.map(name).join(', ')}.${what[0] !== 'none' && what.length < l[0].room ? ` Room is left for ${l[0].room - what.length} more.` : ''}`) }
        if (odd) said.push(`${thing!.name} was made for a ${thing!.suits!.join(' or a ')}, and this is a ${odd.kind}.`)
        return { w: P.put(w, at, what, more), said }
      }
      case 'lay': {
        const c = t.courses && Object.hasOwn(t.courses, s.course) ? t.courses[s.course] : undefined; if (!c) throw new Refused(t.courses ? `Courses: ${Object.keys(t.courses).join(', ')}.` : `${t.name} has no courses. Tools that have: ${all.filter(t => t.courses).map(t => t.name).join(', ')}.`)
        const r = c.with.set({}, s.with ?? {}); if (r.refused.length) throw new Refused(r.refused.map(x => x.text).join(' ')); const done = c.lay(w, r.next as never); return { w: done.w, said: [...r.notes.map(n => `${n.label}: ${n.text}`), ...done.said] }
      }
      case 'trace': {
        const B = t.board; if (!B) throw new Refused(`Nothing is drawn with ${t.name}. Tools with a board: ${all.filter(t => t.board).map(t => t.name).join(', ')}.`)
        const sheets = B.sheets(w).map(x => x.id); if (!sheets.includes(s.on)) throw new Refused(`There is nothing to draw on called "${s.on}". There are ${sheets.map(x => `"${x}"`).join(', ')}.`)
        if (!Object.hasOwn(B.moves, s.move)) throw new Refused(`There is no move called "${s.move}". The moves are ${Object.keys(B.moves).join(', ')}.`)
        const how = s.with ?? {}, may = Object.keys(B.moves[s.move].with); if (typeof how !== 'object' || Array.isArray(how)) throw new Refused('Give "with" as {"name": value}.')
        const odd = Object.keys(how).find(k => !may.includes(k)); if (odd) throw new Refused(`"${s.move}" takes no "${odd}". It takes ${may.join(', ')}.`)
        const r = B.make(w, s.on, s.move, how); if ('error' in r) throw new Refused(r.error); return r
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
  /** Takes each way by itself from where the work stands now, keeps none, and sets them side by side. */
  function weigh(q: { tool: string; measure: string; values?: unknown[] } | { ways: { name: string; steps: Step[] }[] }): unknown {
    try {
      const w = past.now(), own = 'measure' in q ? `${q.tool}.` : '', lowest = (f: Finding[]) => worst(f.filter(x => x.id.startsWith(own))) ?? worst(f), was = judge(w); let ways: { name: string; now?: true; steps: Step[] }[]
      if ('ways' in q && q.ways !== undefined) { if (!Array.isArray(q.ways) || !q.ways.length || !q.ways.every(x => x && Array.isArray(x.steps))) throw new Refused('Give ways as [{"name":…,"steps":[…]}].'); ways = q.ways.map(x => ({ name: String(x.name), steps: x.steps })) }
      else {
        const o = q as { tool: string; measure: string; values?: unknown[] }, t = toolOf(o.tool), k = t.measures.find(o.measure), f = k && t.measures.fields[k]; if (!k || !f) throw new Refused(`There is no measure called ${o.measure}. Nearest: ${nearest(String(o.measure), Object.keys(t.measures.fields)).join(', ')}.`)
        const values = o.values ?? (f.kind === 'choice' ? f.options.map(x => x.value) : undefined); if (!Array.isArray(values) || !values.length) throw new Refused(`${f.label} is a number. Name the values to weigh.`)
        ways = values.map(v => ({ name: String(v), ...(t.get(w)[k] === v ? { now: true as const } : {}), steps: [{ tool: t.name, action: 'set', values: { [k]: v } }] }))
      }
      if (ways.length > 24) throw new Refused('Weigh 24 at most.')
      const told = ways.map(({ name, now, steps }) => {
        try {
          let x = w; const said: string[] = []
          for (const s of steps) { if (!('tool' in s)) throw new Refused('A way cannot undo or redo.'); if (!allow(s)) throw new Refused('This step needs a person.'); const r = step(x, s); x = r.w; said.push(...r.said) }
          const found = judge(x), low = lowest(found), facts = Object.assign({}, ...all.map(t => t.facts?.(x) ?? {})) as Record<string, string | number>
          return { name, now, facts, out: { grade: gradeOf(found), margin: round(low?.margin), worst: low?.label, trouble: found.filter(f => f.grade !== 'stands').map(f => f.label), margins: Object.fromEntries(found.filter(f => compare(was, [f]).some(c => c.id === f.id && c.to !== undefined)).map(f => [f.id, round(f.margin)])) } }
        } catch (e) { if (e instanceof Refused) return { name, now, facts: {} as Record<string, string | number>, out: { error: e.message } }; throw e }
      })
      // Only what the ways differ in is worth setting side by side.
      const here = Object.assign({}, ...all.map(t => t.facts?.(w) ?? {})) as Record<string, string | number>, differ = [...new Set(told.flatMap(x => Object.keys(x.facts)))].filter(k => told.some(x => x.facts[k] !== here[k] && !('error' in x.out)))
      return { now: { grade: gradeOf(was), margin: round(lowest(was)?.margin), worst: lowest(was)?.label, facts: Object.fromEntries(differ.map(k => [k, here[k]])) }, ways: told.map(x => ({ name: x.name, ...(x.now ? { now: true } : {}), ...x.out, ...('error' in x.out ? {} : { facts: Object.fromEntries(differ.map(k => [k, x.facts[k]])) }) })) }
    } catch (e) { if (e instanceof Refused) return { error: e.message }; throw e }
  }
  /** What the work is made of and might be. Without a word it lists them all. */
  function matter(ask = '') {
    const w = past.now(), p = ask.trim().toLowerCase(), stuff = all.flatMap(t => t.matter ?? []), used = (x: Matter) => x.uses.filter(u => all.find(t => t.name === u.tool)?.get(w)[u.measure] === u.value).map(u => `${u.tool}.${u.measure}`)
    if (!p) return stuff.map(x => ({ id: x.id, name: x.name, seen: x.seen, density: x.density, bears: x.bears, nowIn: used(x) }))
    const named = stuff.filter(x => x.id.toLowerCase() === p || x.name.toLowerCase() === p), hits = named.length ? named : stuff.filter(x => JSON.stringify(x).toLowerCase().includes(p))
    return hits.length ? hits.map(x => ({ ...x, nowIn: used(x), ...(x.meaning ? {} : { meaning: { silent: true } }) })) : { error: `Nothing here is made of "${ask}". There are ${stuff.map(x => x.id).join(', ')}.` }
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
        if (!['set', 'alike', 'begin', 'draw', 'mend', 'aim', 'place', 'clear', 'lay', 'trace'].includes(s.action)) throw new Refused(`Step ${i + 1}: the actions are set, alike, begin, draw, mend, aim, place, clear, lay, trace, undo and redo.`)
        try { const r = step(w, s); w = r.w; said.push(...r.said) } catch (e) { if (e instanceof Refused) throw new Refused(`Step ${i + 1}: ${e.message}`); throw e }
      }
    } catch (e) { if (!(e instanceof Refused)) throw e; return report(before, [], false, `${e.message} Nothing was changed.`) }
    if (keep) past.push(w); return report(w, said, keep)
  }

  function look(q: Look = {}): unknown {
    const w = past.now(), found = judge(w), low = worst(found), sum = { grade: gradeOf(found), margin: round(low?.margin), worst: low?.label }
    /** Places as they are, with groups told as one unless each is asked for. */
    const spotsOf = (t: Any<W>, each = false) => { const seen = new Map<string, { id: string; where: string; places: number; holds: string[] }>(), out: Record<string, unknown>[] = []
      for (const { view: _, kind, group, groupName, more, ...x } of t.places!.spots(w)) { if (each || !group) { out.push({ ...x, ...more, ...(kind ? { kind } : {}), ...(group ? { group } : {}) }); continue } const g = seen.get(group); if (g) { g.places++; for (const h of x.holds) if (!g.holds.includes(h)) g.holds.push(h) } else { const n = { id: group, where: groupName ?? group, kind, places: 1, holds: [...x.holds] }; seen.set(group, n); out.push(n) } }
      return out }
    if (q.find) { const p = q.find.toLowerCase(), has = (x: unknown) => JSON.stringify(x).toLowerCase().includes(p), hits = all.filter(t => !q.tool || t.name === q.tool).flatMap(t => {
      if (t.places) { const library = t.places.shelf().filter(has).slice(0, 12), places = spotsOf(t, q.apart).filter(has).slice(0, 30); return library.length || places.length ? [{ tool: t.name, ...(library.length ? { library } : {}), ...(places.length ? { places } : {}) }] : [] } const d = t.get(w), keys = Object.entries(t.measures.fields).filter(([k, f]) => `${k} ${f.label} ${f.section ?? ''} ${f.about ?? ''}`.toLowerCase().includes(p)).map(([k]) => k); return keys.length ? [{ tool: t.name, measures: t.measures.describe(d, keys) }] : [] }); return hits.length ? hits : { error: `Nothing here is called "${q.find}", neither a measure nor a thing in a library nor a place.` } }
    if (!q.tool) return { ...sum, tools: all.map(t => ({ tool: t.name, title: t.title, about: t.about, sections: [...new Set(Object.values(t.measures.fields).flatMap(f => f.section ?? []))], facts: t.facts?.(w), beyondPeriod: t.measures.beyond(t.get(w)), ...(t.places ? { places: t.places.spots(w).length, chosen: t.places.spots(w).filter(x => x.own).length } : {}) })), findings: found.map(f => ({ id: f.id, margin: round(f.margin), grade: f.grade })) }
    let t: Any<W>; try { t = toolOf(q.tool) } catch (e) { return { error: (e as Error).message } }
    if (q.on !== undefined) { const B = t.board, sheets = B?.sheets(w).map(x => x.id) ?? []; return B && sheets.includes(q.on) ? { tool: t.name, on: q.on, drawing: B.read(w, q.on), findings: found.filter(f => f.id.startsWith(`${t.name}.${q.on!.replace(' ', '-')}`)) } : { error: B ? `There is nothing drawn called "${q.on}". There are ${sheets.map(x => `"${x}"`).join(', ')}.` : `Nothing is drawn with ${t.name}.` } }
    const d = t.get(w), keys = Object.keys(t.measures.fields).filter(k => !q.section || t.measures.fields[k].section === q.section)
    return {
      tool: t.name, about: t.about, facts: t.facts?.(w), measures: t.measures.describe(d, keys), findings: found.filter(f => f.id.startsWith(t.name + '.')).map(f => ({ ...f, margin: round(f.margin) })),
      ...(t.places ? { how: t.places.how, ...(t.places.with ? { with: t.places.with.describe({}) } : {}), places: spotsOf(t, q.apart), library: Object.fromEntries([...new Set(t.places.shelf().map(i => i.shelf))].map(s => [s, t.places!.shelf().filter(i => i.shelf === s).map(i => i.id)])) } : {}),
      ...(t.board ? { board: { how: t.board.how, on: t.board.sheets(w), moves: t.board.moves } } : {}),
      ...(t.courses ? { courses: Object.entries(t.courses).map(([course, c]) => ({ course, about: c.about, ...(Object.keys(c.with.fields).length ? { with: c.with.describe({}) } : {}) })) } : {}), ...(t.sources ? { sources: t.sources } : {}),
      ...(t.models ? { models: t.models.map(m => ({ id: m.id, name: m.name, about: m.about })) } : {}),
      ...(t.lines ? { lines: t.lines(w).map(l => ({ id: l.id, label: l.label, at: round(l.at), unit: l.unit, rests: l.rests.map(r => r.label) })) } : {}),
      ...(t.apart ? { ...(t.apart.counted ? { counted: t.apart.counted } : {}), apart: q.apart ? Object.entries(t.apart.groups).map(([group, may]) => ({ group, may, places: t.apart!.places(d, group) })) : { groups: Object.keys(t.apart.groups), now: t.apart.all(d) } } : {}),
    }
  }
  return {
    /** Where to stand to see a place, by its id. */
    before: (id: string) => { for (const t of all) { const s = t.places?.spots(past.now()).find(s => s.id === id || s.group === id); if (s) return s.view?.() } return undefined },
    now: past.now, judge: () => judge(past.now()), look, weigh, matter,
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
