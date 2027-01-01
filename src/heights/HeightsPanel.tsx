import { useMemo } from 'react'
import type { BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { symbolsOf } from '../model/symbols'
import { SPAN, type HeightsDesign } from './design'
import { STOP_NAMES } from './ascent'
import { Button, Dials, DialSheet, Disclosure, Facts, Notice, Panel, Quote, quiet, Row, Segmented, SwitchRow } from '../ui/kit'
import { upper } from './walk'
import './heights.css'

const WAYS: { key: 'triforium' | 'ledge' | 'gutter' | 'boards'; name: string; about: string }[] = [
  { key: 'triforium', name: 'Passage in the triforium', about: 'Runs inside the wall behind the small arches.' },
  { key: 'ledge', name: 'Walk below the high windows', about: 'Outside, behind the heads of the flyers. Glass is mended from here.' },
  { key: 'gutter', name: 'Walk at the edge of the roof', about: 'A lead gutter behind a pierced parapet.' },
  { key: 'boards', name: 'Boards above the vaults', about: 'A path under the oak of the great roof, with a treadwheel over the crossing.' },
]

const STEPS = { id: 'heights', name: 'Ways up', controls: [{ key: 'width', label: 'Width of a step', kind: 'number', range: SPAN.width }, { key: 'riser', label: 'Height of a step', kind: 'number', range: SPAN.riser }] }
const SIZES = 'In metres. The early spiral stairs left at most 0.8 m for the step, says Viollet-le-Duc, and later ones run from 0.5 to 2 m. Steps measured in castles are usually about 20 cm high.'
const TURNS = [{ value: 'clockwise', label: 'Clockwise' }, { value: 'anticlockwise', label: 'Anticlockwise' }] as const

/** How people climb: the size of the stairs, which ways they lead to, and what this church has no room for. */
export function HeightsPanel({ value, design, onChange, onWalk }: { value: HeightsDesign; design: BayDesign; onChange: (f: (v: HeightsDesign) => HeightsDesign) => void; onWalk: () => void }) {
  const set = (p: Partial<HeightsDesign>) => onChange(v => ({ ...v, ...p }))
  const u = useMemo(() => upper(design, lay(design)), [design]), meaning = symbolsOf('stair')[0], stops = u.climb?.stops ?? []
  const climb = <ol>{stops.map(s => <li key={s.id}><span>{STOP_NAMES[s.id]}</span><small>{u.climb!.points[s.at][1].toFixed(0)} m</small></li>)}</ol>
  return <Panel name="heights" title="Ways up" about={`Stairs hidden in the stone, and every way they lead to. ${quiet ? SIZES : ''}`} meaning={<Quote title={meaning.title} quote={meaning.quote} source={meaning.source} />}>
    <Dials section={STEPS} design={value} onChange={set} />
    <DialSheet />
    {!quiet && <p className="fact">{SIZES}</p>}
    <Row label="Going up, you turn" hint="Most turned clockwise. In castles the other way grew more common towards 1500."><Segmented label="Which way the stairs turn" value={value.turn} options={TURNS} onChange={turn => set({ turn })} /></Row>
    {WAYS.map(w => <SwitchRow key={w.key} label={w.name} hint={w.about} checked={value[w.key] === 'yes'} onChange={on => set({ [w.key]: on ? 'yes' : 'no' })} />)}
    {u.missing.map(m => <Notice key={m}>{m}</Notice>)}
    {stops.length > 0 && <>{quiet ? <><Facts items={[['Steps to the top', u.steps]]} /><Disclosure label="The climb" count={stops.length} hint="In the walk, choose Take me up, or find the small doors in the arms and beside the west doors.">{climb}</Disclosure></> : <><h3>The climb</h3>{climb}<p className="fact">{u.steps} steps from the floor to the top. In the walk, choose Take me up, or find the small doors in the arms and beside the west doors.</p></>}
      <Button variant="primary" onClick={onWalk}>Walk there</Button></>}
  </Panel>
}
