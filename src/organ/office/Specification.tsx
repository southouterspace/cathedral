import { calledOf, windOf, type Division } from '../design'
import { Button, IconButton, Menu, Panel, Pick, Row, TextField } from '../../ui/kit'
import { KeyPick, noteName, Num, tonnes } from '../parts'
import { metalOf, settings, sheet } from '../pipes'
import { COMPOUND, feetName, KINDS, ranksName, type Kind, type KindId, type Stop } from '../stops'
import type { Desk } from './desk'

const KEYS = Array.from({ length: 80 }, (_, i) => 24 + i), ALL = Object.keys(KINDS) as KindId[]
/** The list of stops as it stands in a contract, every line open to change. */
export function Specification({ k }: { k: Desk }) {
  const { o } = k, put = (d: Division, f: (list: Stop[]) => Stop[]) => k.edit({ ...o, divisions: o.divisions.map(q => (q === d ? { ...q, stops: f(q.stops) } : q)) }), patch = (d: Division, s: Stop, p: Partial<Stop>) => put(d, l => l.map(q => (q === s ? { ...q, ...p } : q)))
  const division = (d: Division, p: Partial<Division>) => k.edit({ ...o, divisions: o.divisions.map(q => (q === d ? { ...q, ...p } : q)) }), count = o.divisions.reduce((t, d) => t + d.stops.length, 0)
  const fresh = (kind: KindId, feet: number, more: Partial<Stop> = {}): Stop => ({ id: `${kind}-${crypto.randomUUID().slice(0, 6)}`, kind, feet, name: KINDS[kind].name, ...more })
  const kinds = ALL.map(q => ({ value: q, label: KINDS[q].name }))
  const turn = (d: Division, s: Stop, n: KindId) => { const was = KINDS[s.kind].name === s.name, K = KINDS[n] as Kind, { breaks: _, ranks: __, ...rest } = s; patch(d, s, { ...rest, breaks: undefined, ranks: COMPOUND.includes(n) ? s.ranks ?? (n === 'cornet' ? 5 : n === 'sesquialtera' ? 2 : 4) : undefined, kind: n, feet: K.feet.includes(s.feet) ? s.feet : K.feet.reduce((b, f) => (Math.abs(Math.log(f / s.feet)) < Math.abs(Math.log(b / s.feet)) ? f : b)), name: was ? K.name : s.name }) }
  const shift = (d: Division, i: number, by: number) => put(d, l => { const n = [...l]; [n[i], n[i + by]] = [n[i + by], n[i]]; return n })
  return <Panel title="Specification" about="Choose a line to change it. A star marks a width that changes its course from C to C. Keyboards and couplers are added at the console, under Stops." tools={<small>Organ {calledOf(o)}</small>}>
    {o.divisions.map(d => { let sum = 0; const lines = d.stops.map(s => { const q = sheet(o, d, s); sum += q.pipes; return q }), before = o.divisions.slice(0, o.divisions.indexOf(d)).reduce((t, q) => t + q.stops.length, 0); return <section key={d.id}>
      <div className="row"><h3>{d.name}</h3><small>{noteName(d.from)} to {noteName(d.to)}, {windOf(o, d)} mm of wind{d.boxed ? ', swell box' : ''}, {sum.toLocaleString('en')} pipes</small><Pick className="narrow" label={`Add a stop to the ${d.name}`} placeholder="Add a stop" value={null} options={kinds} onChange={n => { const K = KINDS[n] as Kind, f = K.feet.includes(8) ? 8 : K.feet[0]; put(d, l => [...l, fresh(n, f, COMPOUND.includes(n) ? { ranks: n === 'cornet' ? 5 : n === 'sesquialtera' ? 2 : 4, ...(n === 'cornet' ? { from: 60 } : {}) } : {})]) }} /></div>
      {d === k.d && <div className="row"><TextField label="Keyboard" value={d.name} maxLength={40} onCommit={name => { if (name) division(d, { name }) }} /><Keyrange d={d} onSet={p => division(d, p)} /></div>}
      <div className="scroll"><table className="spec"><thead><tr><th>No.</th><th>Name</th><th>Kind</th><th>Length</th><th>Ranks</th><th>From</th><th>To</th><th>Width at C</th><th>Made of</th><th>Pipes</th><th>Weight</th><th /></tr></thead><tbody>
        {lines.map(({ stop: s, pipes, mass }, i) => { const kind = KINDS[s.kind] as Kind, many = COMPOUND.includes(s.kind), tin = metalOf(s), now = s === k.s, low = Math.max(d.from, s.from ?? 0), high = Math.min(d.to, s.to ?? 127), ranks = !many ? '' : now && !s.breaks && s.kind !== 'cornet' ? <Num label="Ranks" value={s.ranks ?? 1} digits={0} min={1} max={20} onSet={v => patch(d, s, { ranks: Math.round(v) })} /> : ranksName(s)
          return <tr key={s.id} data-now={now} onClick={now ? undefined : () => k.pick(d.id, s.id)}>
            <td>{before + i + 1}</td>
            {now ? <><td><TextField bare label="Name" value={s.name} maxLength={40} onCommit={name => { if (name) patch(d, s, { name }) }} /></td><td><Pick label="Kind" value={s.kind} options={kinds} onChange={n => turn(d, s, n)} /></td>
              <td><Pick label="Length" value={String(s.feet)} options={[...new Set([...kind.feet, s.feet])].sort((a, b) => b - a).map(f => ({ value: String(f), label: feetName(f) }))} onChange={f => patch(d, s, { feet: Number(f) })} /></td><td>{ranks}</td>
              <td><KeyPick label="Lowest key" value={low} keys={KEYS.filter(q => q >= d.from && q < high)} onPick={v => patch(d, s, { from: v <= d.from ? undefined : v })} /></td><td><KeyPick label="Highest key" value={high} keys={KEYS.filter(q => q <= d.to && q > low)} onPick={v => patch(d, s, { to: v >= d.to ? undefined : v })} /></td></>
              : <><td><Button variant="ghost" onClick={() => k.pick(d.id, s.id)}>{s.name}</Button></td><td>{kind.name}</td><td>{feetName(s.feet)}</td><td>{ranks}</td><td>{noteName(low)}</td><td>{noteName(high)}</td></>}
            <td>{settings(s, 36).scale > 0 ? '+' : ''}{Number(settings(s, 36).scale.toFixed(1))}{s.curve?.scale ? ' *' : ''}</td><td>{tin === null ? 'oak' : `${Math.round(tin * 100)}% tin`}</td><td>{pipes}</td><td>{tonnes(mass)}</td>
            <td className="tools">{now && <div><IconButton icon="right" label="Work on its scales" onClick={k.shape} /><Menu label="More" items={[{ id: 'up', label: 'Move up', disabled: !i, act: () => shift(d, i, -1) }, { id: 'down', label: 'Move down', disabled: i === d.stops.length - 1, act: () => shift(d, i, 1) }, { id: 'copy', label: 'Copy', act: () => put(d, l => [...l.slice(0, i + 1), { ...structuredClone(s), id: fresh(s.kind, s.feet).id }, ...l.slice(i + 1)]) }, { id: 'out', label: 'Remove', disabled: count < 2, act: () => put(d, l => l.filter(q => q !== s)) }]} /></div>}</td>
          </tr> })}
      </tbody></table></div>
    </section> })}
  </Panel>
}
function Keyrange({ d, onSet }: { d: Division; onSet: (p: Partial<Division>) => void }) {
  return <><Row label="From"><KeyPick label="Lowest key of the keyboard" value={d.from} keys={KEYS.filter(q => q < d.to - 5 && q <= 72)} onPick={from => onSet({ from })} /></Row><Row label="To"><KeyPick label="Highest key of the keyboard" value={d.to} keys={KEYS.filter(q => q > d.from + 5)} onPick={to => onSet({ to })} /></Row></>
}
