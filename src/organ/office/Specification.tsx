import { STYLES, windOf, type Division } from '../design'
import { noteName, Num, tonnes } from '../parts'
import { metalOf, settings, sheet } from '../pipes'
import { COMPOUND, feetName, KINDS, ranksName, type Kind, type KindId, type Stop } from '../stops'
import type { Desk } from './desk'

const KEYS = Array.from({ length: 80 }, (_, i) => 24 + i), ALL = Object.keys(KINDS) as KindId[]
/** The list of stops as it stands in a contract, every line open to change. */
export function Specification({ k }: { k: Desk }) {
  const { o } = k, put = (d: Division, f: (list: Stop[]) => Stop[]) => k.edit({ ...o, divisions: o.divisions.map(q => (q === d ? { ...q, stops: f(q.stops) } : q)) }), patch = (d: Division, s: Stop, p: Partial<Stop>) => put(d, l => l.map(q => (q === s ? { ...q, ...p } : q)))
  const division = (d: Division, p: Partial<Division>) => k.edit({ ...o, divisions: o.divisions.map(q => (q === d ? { ...q, ...p } : q)) }), count = o.divisions.reduce((t, d) => t + d.stops.length, 0)
  const fresh = (kind: KindId, feet: number, more: Partial<Stop> = {}): Stop => ({ id: `${kind}-${crypto.randomUUID().slice(0, 6)}`, kind, feet, name: KINDS[kind].name, ...more })
  return <>
    <header><h2>Specification</h2><p>After {STYLES[o.style].place.replace('after ', '')}. Change any line. A stop’s number takes you to its scales.</p></header>
    {o.divisions.map(d => { let sum = 0; const lines = d.stops.map(s => { const q = sheet(o, d, s); sum += q.pipes; return q }); return <section key={d.id}>
      <div className="row"><input className="title" aria-label="Name of the keyboard" key={d.name} defaultValue={d.name} maxLength={40} onBlur={e => { const v = e.target.value.trim(); if (v && v !== d.name) division(d, { name: v }) }} /><Keyrange d={d} onSet={p => division(d, p)} /><small>{windOf(o, d)} mm of wind{d.boxed ? ', in a swell box' : ''}. {sum.toLocaleString('en')} pipes.</small></div>
      <div className="scroll"><table className="spec"><thead><tr><th>No.</th><th>Name</th><th>Kind</th><th>Length</th><th>Ranks</th><th>From</th><th>To</th><th>Width at C</th><th>Made of</th><th>Pipes</th><th>Weight</th><th /></tr></thead><tbody>
        {lines.map(({ stop: s, pipes, mass }, i) => { const kind = KINDS[s.kind] as Kind, many = COMPOUND.includes(s.kind), tin = metalOf(s); return <tr key={s.id} data-now={s === k.s} data-family={kind.family}>
          <th><button onClick={() => k.pick(d.id, s.id)} title="Work on this stop">{o.divisions.slice(0, o.divisions.indexOf(d)).reduce((t, q) => t + q.stops.length, 0) + i + 1}</button></th>
          <td><input aria-label="Name" key={s.name} defaultValue={s.name} maxLength={40} onBlur={e => { const v = e.target.value.trim(); if (v && v !== s.name) patch(d, s, { name: v }) }} /></td>
          <td><select aria-label="Kind" value={s.kind} onChange={e => { const n = e.target.value as KindId, was = KINDS[s.kind].name === s.name, K = KINDS[n] as Kind, { breaks: _, ranks: __, ...rest } = s; patch(d, s, { ...rest, breaks: undefined, ranks: COMPOUND.includes(n) ? s.ranks ?? (n === 'cornet' ? 5 : n === 'sesquialtera' ? 2 : 4) : undefined, kind: n, feet: K.feet.includes(s.feet) ? s.feet : K.feet.reduce((b, f) => (Math.abs(Math.log(f / s.feet)) < Math.abs(Math.log(b / s.feet)) ? f : b)), name: was ? K.name : s.name }) }}>{ALL.map(q => <option key={q} value={q}>{KINDS[q].name}</option>)}</select></td>
          <td><select aria-label="Length" value={s.feet} onChange={e => patch(d, s, { feet: Number(e.target.value) })}>{[...new Set([...kind.feet, s.feet])].sort((a, b) => b - a).map(f => <option key={f} value={f}>{feetName(f)}</option>)}</select></td>
          <td>{!many ? '' : s.breaks || s.kind === 'cornet' ? ranksName(s) : <Num label="Ranks" value={s.ranks ?? 1} digits={0} min={1} max={20} onSet={v => patch(d, s, { ranks: Math.round(v) })} />}</td>
          <td><select aria-label="Lowest key" value={Math.max(d.from, s.from ?? 0)} onChange={e => { const v = Number(e.target.value); patch(d, s, { from: v <= d.from ? undefined : v }) }}>{KEYS.filter(q => q >= d.from && q < Math.min(d.to, s.to ?? 127)).map(q => <option key={q} value={q}>{noteName(q)}</option>)}</select></td>
          <td><select aria-label="Highest key" value={Math.min(d.to, s.to ?? 127)} onChange={e => { const v = Number(e.target.value); patch(d, s, { to: v >= d.to ? undefined : v }) }}>{KEYS.filter(q => q <= d.to && q > Math.max(d.from, s.from ?? 0)).map(q => <option key={q} value={q}>{noteName(q)}</option>)}</select></td>
          <td>{settings(s, 36).scale > 0 ? '+' : ''}{Number(settings(s, 36).scale.toFixed(1))}{s.curve?.scale ? ' *' : ''}</td><td>{tin === null ? 'oak' : `${Math.round(tin * 100)}% tin`}</td><td>{pipes}</td><td>{tonnes(mass)}</td>
          <td className="tools"><button aria-label={`Move ${s.name} up`} disabled={!i} onClick={() => put(d, l => { const n = [...l]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n })}>↑</button><button aria-label={`Move ${s.name} down`} disabled={i === d.stops.length - 1} onClick={() => put(d, l => { const n = [...l]; [n[i], n[i + 1]] = [n[i + 1], n[i]]; return n })}>↓</button><button onClick={() => put(d, l => [...l.slice(0, i + 1), { ...structuredClone(s), id: fresh(s.kind, s.feet).id }, ...l.slice(i + 1)])}>Copy</button><button disabled={count < 2} onClick={() => put(d, l => l.filter(q => q !== s))}>Remove</button></td>
        </tr> })}
      </tbody></table></div>
      <div className="row"><label>Add <select value="" onChange={e => { const n = e.target.value as KindId, K = KINDS[n] as Kind, f = K.feet.includes(8) ? 8 : K.feet[0]; put(d, l => [...l, fresh(n, f, COMPOUND.includes(n) ? { ranks: n === 'cornet' ? 5 : n === 'sesquialtera' ? 2 : 4, ...(n === 'cornet' ? { from: 60 } : {}) } : {})]) }}><option value="" disabled>a stop</option>{ALL.map(q => <option key={q} value={q}>{KINDS[q].name}</option>)}</select></label></div>
    </section> })}
    <p className="aside">A star marks a width that changes its course from C to C. Keyboards and couplers are added at the console, under Stops.</p>
  </>
}
function Keyrange({ d, onSet }: { d: Division; onSet: (p: Partial<Division>) => void }) {
  return <label>from <select aria-label="Lowest key of the keyboard" value={d.from} onChange={e => onSet({ from: Number(e.target.value) })}>{KEYS.filter(q => q < d.to - 5 && q <= 72).map(q => <option key={q} value={q}>{noteName(q)}</option>)}</select> to <select aria-label="Highest key of the keyboard" value={d.to} onChange={e => onSet({ to: Number(e.target.value) })}>{KEYS.filter(q => q > d.from + 5).map(q => <option key={q} value={q}>{noteName(q)}</option>)}</select>, {d.to - d.from + 1} keys</label>
}
