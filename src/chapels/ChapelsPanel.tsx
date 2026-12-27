import { DialRoot, useDialKit } from 'dialkit'
import { Switch } from '@ui-sdk/react/switch'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { symbolsOf } from '../model/symbols'
import { Reading } from '../ui/Meanings'
import { FIT_DEFAULT, fitOf, SPAN, type ChapelsDesign, type Fit } from './design'
import { missing } from './room'
import './chapels.css'

const HOLDS: { key: 'arcade' | 'piscina' | 'aumbry' | 'tomb'; name: string; about: string }[] = [
  { key: 'arcade', name: 'Arches along the wall', about: 'Over a stone bench, below the windows.' },
  { key: 'piscina', name: 'Piscina', about: 'Two basins south of the altar, for washing the hands and the cup.' },
  { key: 'aumbry', name: 'Aumbry', about: 'An oak-doored cupboard facing them, for the vessels.' },
  { key: 'tomb', name: 'Tomb', about: 'Under an arch in the north wall, where the wall is long enough.' },
]
type Key = 'statues' | 'head' | 'back'
const PICK: { key: Key; name: string; options: [string, string][]; about: string }[] = [
  { key: 'statues', name: 'Saints on the walls', options: [['framed', 'In a frame'], ['cut', 'In a hollow'], ['none', 'None']], about: 'Until about 1300 they stood in frames built out from the wall. Hollows cut into it came after, says Viollet-le-Duc, and a figure was seldom left alone.' },
  { key: 'head', name: 'Arches', options: [['cusped', 'Cusped'], ['pointed', 'Pointed'], ['round', 'Round']], about: 'Shapes the niches, the arches along the wall and the tomb.' },
  { key: 'back', name: 'Behind the saint', options: [['stone', 'Stone'], ['blue', 'Blue and stars'], ['gold', 'Gold']], about: '' },
]

/** DialKit writes each label from its name. */
function Sliders({ value, onChange }: { value: Fit; onChange: (p: Partial<Fit>) => void }) {
  const got = useDialKit('Shape of a niche', { width: [value.width, ...SPAN.width], height: [value.height, ...SPAN.height], depth: [value.depth, ...SPAN.depth], heightFromTheFloor: [value.foot, ...SPAN.foot], shafts: [value.shafts, ...SPAN.shafts], gable: [value.gable, ...SPAN.gable], leafHooks: [value.leaves, ...SPAN.leaves] }) as Record<'width' | 'height' | 'depth' | 'heightFromTheFloor' | 'shafts' | 'gable' | 'leafHooks', number>, first = useRef(true)
  const next = { width: got.width, height: got.height, depth: got.depth, foot: got.heightFromTheFloor, shafts: got.shafts, gable: got.gable, leaves: got.leafHooks }
  useEffect(() => { if (first.current) { first.current = false; return } onChange(next) }, Object.values(next)) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** What the chapels hold and how their niches are shaped, all together or one by one. */
export function ChapelsPanel({ value, design, onChange, onSaints }: { value: ChapelsDesign; design: BayDesign; onChange: (f: (v: ChapelsDesign) => ChapelsDesign) => void; onSaints: () => void }) {
  const l = useMemo(() => lay(design), [design]), [picked, setPicked] = useState(0), one = picked > l.sides ? 0 : picked, { alone, ...common } = value, fit: Fit = one ? fitOf(value, one) : common
  // What a chapel shares with the others is not written down for it, so that it still follows them.
  const set = (p: Partial<Fit>) => onChange(v => {
    if (!one) return { ...v, ...p }
    const { alone, ...all } = v, mine = Object.fromEntries(Object.entries({ ...alone[one], ...p }).filter(([k, x]) => x !== all[k as keyof Fit])), rest = { ...alone }; delete rest[one]
    return { ...all, alone: Object.keys(mine).length ? { ...rest, [one]: mine } : rest }
  })
  const notes = useMemo(() => missing(l, value), [l, value]), meanings = [...symbolsOf('piscina'), ...symbolsOf('burial')], [reset, setReset] = useState(0)
  if (!l.chapels) return <section className="chapels"><div className="lead"><h2>Chapels and niches</h2><p>This church has no chapels. Give them some depth under Plan, and they open behind the altar.</p></div></section>
  return <section className="chapels">
    <div className="lead"><h2>Chapels and niches</h2><p>Saints on the walls, the basin and the cupboard beside each altar, and tombs.</p></div>
    <label className="which">Shape<select value={one} onChange={e => setPicked(Number(e.target.value))}>
      <option value={0}>All the chapels</option>{Array.from({ length: l.sides }, (_, i) => <option key={i} value={i + 1}>{i ? `Chapel ${i + 1}` : 'The Lady chapel'}{alone[i + 1] ? ', on its own' : ''}</option>)}
    </select></label>
    {one > 0 && alone[one] && <button className="more" onClick={() => { onChange(v => { const rest = { ...v.alone }; delete rest[one]; return { ...v, alone: rest } }); setReset(r => r + 1) }}>Make it like the others</button>}
    {HOLDS.map(h => <label key={h.key} className="way"><Switch checked={fit[h.key] === 'yes'} onCheckedChange={on => set({ [h.key]: on ? 'yes' : 'no' })} /><span><b>{h.name}</b><small>{h.about}</small></span></label>)}
    {PICK.filter(c => c.key !== 'back' || fit.statues !== 'none' || fit.tomb === 'yes').map(c => <div className="turn" key={c.key}><span>{c.name}</span>
      <SegmentedControl value={fit[c.key]} onValueChange={v => v && set({ [c.key]: v })} aria-label={c.name}><SegmentedControlIndicator />{c.options.map(([id, name]) => <SegmentedControlItem key={id} value={id}>{name}</SegmentedControlItem>)}</SegmentedControl>
      {c.about && <p className="fact">{c.about}</p>}</div>)}
    {fit.statues !== 'none' && <>
      <Sliders key={`${one} ${reset}`} value={fit} onChange={set} />
      <DialRoot mode="inline" theme="dark" productionEnabled />
      <p className="fact">In metres. A saint is up to 2.2 m tall, and grows or shrinks with the niche.</p>
      <label className="way"><Switch checked={fit.candle === 'yes'} onCheckedChange={on => set({ candle: on ? 'yes' : 'no' })} /><span><b>A candle before each saint</b><small>On an iron bracket.</small></span></label>
      <button className="more" onClick={onSaints}>Choose who stands in each niche</button>
    </>}
    {notes.map(m => <p key={m} className="missing" role="status">{m}</p>)}
    {JSON.stringify(value) !== JSON.stringify({ ...FIT_DEFAULT, alone: {} }) && <button className="more" onClick={() => { onChange(() => ({ ...FIT_DEFAULT, alone: {} })); setReset(r => r + 1) }}>As it was at first</button>}
    <h3>What it has meant</h3>{meanings.map(s => <Reading key={s.part + s.title} s={s} />)}
  </section>
}
