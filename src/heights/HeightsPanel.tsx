import { DialRoot, useDialKit } from 'dialkit'
import { Switch } from '@ui-sdk/react/switch'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { useEffect, useMemo, useRef } from 'react'
import type { BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { symbolsOf } from '../model/symbols'
import { SPAN, type HeightsDesign } from './design'
import { STOP_NAMES } from './ascent'
import { upper } from './walk'
import './heights.css'

const WAYS: { key: 'triforium' | 'ledge' | 'gutter' | 'boards'; name: string; about: string }[] = [
  { key: 'triforium', name: 'Passage in the triforium', about: 'Runs inside the wall behind the small arches.' },
  { key: 'ledge', name: 'Walk below the high windows', about: 'Outside, behind the heads of the flyers. Glass is mended from here.' },
  { key: 'gutter', name: 'Walk at the edge of the roof', about: 'A lead gutter behind a pierced parapet.' },
  { key: 'boards', name: 'Boards above the vaults', about: 'A path under the oak of the great roof, with a treadwheel over the crossing.' },
]

/** DialKit writes each label from its name. */
function Sliders({ value, onChange }: { value: HeightsDesign; onChange: (p: Partial<HeightsDesign>) => void }) {
  const got = useDialKit('Ways up', { widthOfAStep: [value.width, ...SPAN.width], heightOfAStep: [value.riser, ...SPAN.riser] }) as { widthOfAStep: number; heightOfAStep: number }, first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } onChange({ width: got.widthOfAStep, riser: got.heightOfAStep }) }, [got.widthOfAStep, got.heightOfAStep]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** How people climb: the size of the stairs, which ways they lead to, and what this church has no room for. */
export function HeightsPanel({ value, design, onChange, onWalk }: { value: HeightsDesign; design: BayDesign; onChange: (f: (v: HeightsDesign) => HeightsDesign) => void; onWalk: () => void }) {
  const set = (p: Partial<HeightsDesign>) => onChange(v => ({ ...v, ...p }))
  const u = useMemo(() => upper(design, lay(design)), [design]), meaning = symbolsOf('stair')[0], stops = u.climb?.stops ?? []
  return <section className="heights">
    <div className="lead"><h2>Ways up</h2><p>Stairs hidden in the stone, and every way they lead to.</p></div>
    <Sliders value={value} onChange={set} />
    <DialRoot mode="inline" theme="dark" productionEnabled />
    <p className="fact">In metres. The early spiral stairs left at most 0.8 m for the step, says Viollet-le-Duc, and later ones run from 0.5 to 2 m. Steps measured in castles are usually about 20 cm high.</p>
    <div className="turn"><span>Going up, you turn</span>
      <SegmentedControl value={value.turn} onValueChange={t => t && set({ turn: t as HeightsDesign['turn'] })} aria-label="Which way the stairs turn">
        <SegmentedControlIndicator /><SegmentedControlItem value="clockwise">Clockwise</SegmentedControlItem><SegmentedControlItem value="anticlockwise">Anticlockwise</SegmentedControlItem>
      </SegmentedControl></div>
    <p className="fact">Most turned clockwise. In castles the other way grew more common towards 1500.</p>
    {WAYS.map(w => <label key={w.key} className="way"><Switch checked={value[w.key] === 'yes'} onCheckedChange={on => set({ [w.key]: on ? 'yes' : 'no' })} /><span><b>{w.name}</b><small>{w.about}</small></span></label>)}
    {u.missing.map(m => <p key={m} className="missing" role="status">{m}</p>)}
    {stops.length > 0 && <><h3>The climb</h3><ol>{stops.map(s => <li key={s.id}><span>{STOP_NAMES[s.id]}</span><small>{u.climb!.points[s.at][1].toFixed(0)} m</small></li>)}</ol>
      <p className="fact">{u.steps} steps from the floor to the top. In the walk, choose Take me up, or find the small doors in the arms and beside the west doors.</p>
      <button className="primary" onClick={onWalk}>Walk there</button></>}
    <blockquote><q>{meaning.quote}</q><cite>{meaning.source}</cite></blockquote>
  </section>
}
