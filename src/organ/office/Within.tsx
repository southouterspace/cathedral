import { useMemo, useState } from 'react'
import { STANDS, type Division, type Stand } from '../design'
import { furnish, standOf } from '../inside'
import { Num } from '../parts'
import type { Desk } from './desk'
import { FrontSheet, PlanSheet, SectionSheet } from './Sheets'

const WHERE: Record<Stand, string> = { rail: 'In the case behind the player', breast: 'Just over the desk', front: 'Behind the front pipes', above: 'On the floor above', behind: 'At the back, past a passage', sides: 'Half at either side' }
/** What stands inside the case, in section and plan, and where each chest goes. */
export function Within({ k }: { k: Desk }) {
  const { o, l } = k, [near, setNear] = useState(false), [view, setView] = useState<'section' | 'plan' | 'front'>('section'), f = useMemo(() => furnish(o, l.main, !!l.back), [o, l]), lack = f.deep - l.main.depth, put = (d: Division, stand: Stand) => k.edit({ ...o, divisions: o.divisions.map(q => (q === d ? { ...q, stand } : q)) })
  return <>
    <header><h2>Inside the case</h2><p>The chests are as large as their stops and pallets make them. They want {f.deep.toFixed(1)} m of depth, and the case has {l.main.depth.toFixed(1)}.</p></header>
    <div className="row"><div className="tabs" role="group" aria-label="Drawing">{(['section', 'plan', 'front'] as const).map(v => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{{ section: 'Section', plan: 'Plan', front: 'Front' }[v]}</button>)}</div><label>Depth of the case <Num label="Depth of the case" value={l.main.depth} step={0.1} min={0.6} max={9} onSet={v => k.edit({ ...o, case: { ...o.case, deep: v } })} unit="m" /></label><button aria-pressed={near} onClick={() => setNear(!near)}>Closer</button>{o.case.deep !== undefined && <button onClick={() => k.edit({ ...o, case: { ...o.case, deep: undefined } })}>As deep as it needs</button>}</div>
    {lack > 0.05 && <p className="warn">The chests stand {lack.toFixed(1)} m beyond the back of the case. Deepen it, or move a chest.</p>}{f.over > 0.05 && <p className="warn">One row of chests is {f.over.toFixed(1)} m wider than the case.</p>}
    <div className={near ? 'paper near' : 'paper'} onClick={() => setNear(!near)}>{view === 'section' ? <SectionSheet o={o} l={l} f={f} /> : view === 'plan' ? <PlanSheet o={o} l={l} f={f} /> : <FrontSheet o={o} l={l} />}</div>
    <div className="scroll"><table><thead><tr><th>Chest</th><th>Where it stands</th><th>Length, m</th><th>Depth, m</th><th>Top at, m</th><th>Tallest pipe on it, m</th></tr></thead><tbody>{o.divisions.filter(d => d.stops.length).map(d => { const p = f.placed.find(q => q.division === d)!; return <tr key={d.id}><th>{d.name}</th><td><select aria-label={`Where the ${d.name} stands`} value={standOf(o, d, !!l.back)} onChange={e => put(d, e.target.value as Stand)}>{STANDS.filter(v => v !== 'rail' || l.back).map(v => <option key={v} value={v}>{WHERE[v]}</option>)}</select></td><td>{p.chest.length.toFixed(2)}</td><td>{p.chest.depth.toFixed(2)}</td><td>{p.y.toFixed(2)}</td><td>{p.chest.tall.toFixed(2)}</td></tr> })}</tbody></table></div>
    <p className="aside">A first layout for a builder to argue with. Pipes longer than about four feet are taken off the chests to the front, the sides and the back wall, and are not drawn. The passages are 45 cm wide.</p>
  </>
}
