import { useMemo, useState } from 'react'
import { STANDS, type Division, type Stand } from '../design'
import { furnish, standOf } from '../inside'
import { Button, Notice, Panel, Pick, Segmented } from '../../ui/kit'
import { Num } from '../parts'
import type { Desk } from './desk'
import { FrontSheet, PlanSheet, SectionSheet } from './Sheets'

const WHERE: Record<Stand, string> = { rail: 'In the case behind the player', breast: 'Just over the desk', front: 'Behind the front pipes', above: 'On the floor above', behind: 'At the back, past a passage', sides: 'Half at either side' }
/** What stands inside the case, in section and plan, and where each chest goes. */
export function Within({ k }: { k: Desk }) {
  const { o, l } = k, [near, setNear] = useState(false), [view, setView] = useState<'section' | 'plan' | 'front'>('section'), f = useMemo(() => furnish(o, l.main, !!l.back), [o, l]), lack = f.deep - l.main.depth, put = (d: Division, stand: Stand) => k.edit({ ...o, divisions: o.divisions.map(q => (q === d ? { ...q, stand } : q)) })
  return <Panel title="Inside the case" about="A first layout for a builder to argue with. Chests are as large as their stops and pallets make them. Pipes longer than about four feet are taken off to the front, the sides and the back wall, and are not drawn. The passages are 45 cm wide.">
    <div className="row"><Segmented label="Drawing" value={view} options={[{ value: 'section', label: 'Section' }, { value: 'plan', label: 'Plan' }, { value: 'front', label: 'Front' }]} onChange={setView} /><Num label="Depth of the case" value={l.main.depth} step={0.1} min={0.6} max={9} onSet={v => k.edit({ ...o, case: { ...o.case, deep: v } })} unit="m deep" />{o.case.deep !== undefined && <Button onClick={() => k.edit({ ...o, case: { ...o.case, deep: undefined } })}>As deep as it needs</Button>}<Button aria-pressed={near} onClick={() => setNear(!near)}>Closer</Button></div>
    {lack > 0.05 && <Notice>The chests stand {lack.toFixed(1)} m beyond the back of the case. Deepen it, or move a chest.</Notice>}{f.over > 0.05 && <Notice>One row of chests is {f.over.toFixed(1)} m wider than the case.</Notice>}
    <div className={near ? 'paper near' : 'paper'} onClick={() => setNear(!near)}>{view === 'section' ? <SectionSheet o={o} l={l} f={f} /> : view === 'plan' ? <PlanSheet o={o} l={l} f={f} /> : <FrontSheet o={o} l={l} />}</div>
    <div className="scroll"><table><thead><tr><th>Chest</th><th>Where it stands</th><th>Length, m</th><th>Depth, m</th><th>Top at, m</th><th>Tallest pipe on it, m</th></tr></thead><tbody>{o.divisions.filter(d => d.stops.length).map(d => { const p = f.placed.find(q => q.division === d)!; return <tr key={d.id}><th>{d.name}</th><td><Pick label={`Where the ${d.name} stands`} value={standOf(o, d, !!l.back)} options={STANDS.filter(v => v !== 'rail' || l.back).map(v => ({ value: v, label: WHERE[v] }))} onChange={v => put(d, v)} /></td><td>{p.chest.length.toFixed(2)}</td><td>{p.chest.depth.toFixed(2)}</td><td>{p.y.toFixed(2)}</td><td>{p.chest.tall.toFixed(2)}</td></tr> })}</tbody></table></div>
  </Panel>
}
