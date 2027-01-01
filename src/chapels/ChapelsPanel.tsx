import { DialRoot, useDialKit } from 'dialkit'
import { Switch } from '@ui-sdk/react/switch'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { symbolsOf } from '../model/symbols'
import { Reading } from '../ui/Meanings'
import type { Side } from './beside'
import { MATERIALS } from '../structure/materials'
import { carried, SHALLOW } from '../structure/crypt'
import type { Check } from '../structure/analyse'
import { layCrypt, type Crypt, type CryptKind } from './crypt'
import { CHAPELS_DEFAULT, COLUMNS, commonOf, fitOf, SPAN, type ChapelsDesign, type Fit } from './design'
import { besides, missing } from './room'
import './chapels.css'

const HOLDS: { key: 'arcade' | 'piscina' | 'aumbry' | 'tomb'; name: string; about: string }[] = [
  { key: 'arcade', name: 'Arches along the wall', about: 'Over a stone bench, below the windows.' },
  { key: 'piscina', name: 'Piscina', about: 'Two basins south of the altar, for washing the hands and the cup.' },
  { key: 'aumbry', name: 'Aumbry', about: 'An oak-doored cupboard facing them, for the vessels.' },
  { key: 'tomb', name: 'Tomb', about: 'Under an arch in the north wall of a chapel behind the altar, where the wall is long enough. The dead lie with their feet to the east, and the chapels between the buttresses have a window on that wall.' },
]
type Key = 'statues' | 'head' | 'back'
const PICK: { key: Key; name: string; options: [string, string][]; about: string }[] = [
  { key: 'statues', name: 'Saints on the walls', options: [['framed', 'In a frame'], ['cut', 'In a hollow'], ['none', 'None']], about: 'Until about 1300 they stood in frames built out from the wall. Hollows cut into it came after, says Viollet-le-Duc, and a figure was seldom left alone.' },
  { key: 'head', name: 'Arches', options: [['cusped', 'Cusped'], ['pointed', 'Pointed'], ['round', 'Round']], about: 'Shapes the niches, the arches along the wall and the tomb.' },
  { key: 'back', name: 'Behind the saint', options: [['stone', 'Stone'], ['blue', 'Blue and stars'], ['gold', 'Gold']], about: '' },
]

const CRYPT: [CryptKind, string][] = [['none', 'None'], ['shrine', 'Shrine'], ['hall', 'Hall'], ['ring', 'Galleries']]
const ABOUT: Record<CryptKind, string> = {
  none: 'A room under the choir, for relics and quiet prayer.',
  shrine: 'A small vaulted chamber under the high altar, with a stair down on either side of the altar steps. The floor of the church stays as it is.',
  hall: 'Vaults on rows of short columns under the whole choir, which is raised to give them height. Stairs go down on either side of the steps up.',
  ring: 'Two long vaulted galleries under the aisles, joined by a bend under the walk round the altar, with three deep chapels at the east. Bishop Fulbert built one like it at Chartres from 1020 to 1024, and the present cathedral stands on it. The floor of the church stays as it is.',
}
/** What stands below, in figures. */
function Below({ c, design }: { c: Crypt; design: BayDesign }) {
  const stone = MATERIALS[design.pierStone === 'oak' ? 'limestone' : design.pierStone], b = carried(c, design, stone), high = (c.crown - c.floor).toFixed(1), deep = (-c.floor).toFixed(1)
  if (c.ring) return <p className="fact">{(2 * (c.west - c.east - c.ring.ro) + (Math.PI * (c.ring.ri + c.ring.ro)) / 2).toFixed(0)} m from end to end, {(c.half * 2).toFixed(1)} m wide and {high} m high. The floor is {deep} m down, by {c.down} steps, which is below the usual footings of the piers beside it. Those at Chartres are about 5 m wide and over 220 m long.</p>
  if (c.kind !== 'hall') return <p className="fact">{(c.half * 2).toFixed(1)} m square and {high} m high, its floor {deep} m down.</p>
  return <p className="fact">{c.columns.length} columns in {c.aisles} aisles, {high} m from floor to vault. The choir stands {c.raise.toFixed(1)} m above the nave, up {c.count} steps, and the floor below is {deep} m down. Each column carries {(b.load / 9810).toFixed(0)} tonnes, and its {stone.name.toLowerCase()} could bear {b.columns.toFixed(1)} times as much.</p>
}

const WHERE: [Side, string][] = [['none', 'None'], ['nave', 'Nave'], ['choir', 'Choir'], ['both', 'Both']]

/** DialKit writes each label from its name. */
function Sliders({ value, onChange }: { value: Fit; onChange: (p: Partial<Fit>) => void }) {
  const got = useDialKit('Shape of a niche', { width: [value.width, ...SPAN.width], height: [value.height, ...SPAN.height], depth: [value.depth, ...SPAN.depth], heightFromTheFloor: [value.foot, ...SPAN.foot], shafts: [value.shafts, ...SPAN.shafts], gable: [value.gable, ...SPAN.gable], leafHooks: [value.leaves, ...SPAN.leaves] }) as Record<'width' | 'height' | 'depth' | 'heightFromTheFloor' | 'shafts' | 'gable' | 'leafHooks', number>, first = useRef(true)
  const next = { width: got.width, height: got.height, depth: got.depth, foot: got.heightFromTheFloor, shafts: got.shafts, gable: got.gable, leaves: got.leafHooks }
  useEffect(() => { if (first.current) { first.current = false; return } onChange(next) }, Object.values(next)) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** What the chapels hold and how their niches are shaped, all together or one by one. */
export function ChapelsPanel({ value, design: church, checks = [], onChange, onSaints, onCrypt }: { value: ChapelsDesign; design: BayDesign; /** How the crypt and the hollowed walls stand, from the strength check. */ checks?: Check[]; onChange: (f: (v: ChapelsDesign) => ChapelsDesign) => void; onSaints: () => void; onCrypt?: () => void }) {
  // The church comes without its chapels, whose choices are kept apart from it.
  const design = useMemo(() => ({ ...church, chapels: value }), [church, value]), l = useMemo(() => lay(design), [design]), [picked, setPicked] = useState(''), rooms = useMemo(() => besides(l), [l]), apse = l.chapels ? Array.from({ length: l.sides }, (_, i) => ({ key: `${i + 1}`, name: i ? `Chapel ${i + 1}` : 'The Lady chapel' })) : [], one = [...apse, ...rooms].some(x => x.key === picked) ? picked : '', beside = rooms.some(x => x.key === one), { alone } = value, fit: Fit = one ? fitOf(value, one) : commonOf(value)
  // What a chapel shares with the others is not written down for it, so that it still follows them.
  const set = (p: Partial<Fit>) => onChange(v => {
    if (!one) return { ...v, ...p }
    const { alone } = v, all = commonOf(v), mine = Object.fromEntries(Object.entries({ ...alone[one], ...p }).filter(([k, x]) => x !== all[k as keyof Fit])), rest = { ...alone }; delete rest[one]
    return { ...v, alone: Object.keys(mine).length ? { ...rest, [one]: mine } : rest }
  })
  const notes = useMemo(() => missing(l, value, layCrypt(design, l)), [l, value, design]), meanings = [...symbolsOf('piscina'), ...symbolsOf('burial'), ...(value.crypt === 'none' ? [] : symbolsOf('crypt'))], [reset, setReset] = useState(0)
  const named = (x: { key: string; name: string }) => <option key={x.key} value={x.key}>{x.name}{alone[x.key] ? ', on its own' : ''}</option>
  return <section className="chapels">
    <div className="lead"><h2>Chapels and niches</h2><p>Where the chapels stand, the saints on their walls, the basin and the cupboard beside each altar, and tombs.</p></div>
    <div className="turn"><span>Between the buttresses</span>
      <SegmentedControl value={value.side} onValueChange={v => v && onChange(c => ({ ...c, side: v as Side }))} aria-label="Chapels between the buttresses"><SegmentedControlIndicator />{WHERE.map(([id, name]) => <SegmentedControlItem key={id} value={id}>{name}</SegmentedControlItem>)}</SegmentedControl>
      <p className="fact">{l.beside ? `${rooms.length} chapels, each ${(l.beside.half * 2).toFixed(1)} m by ${(l.beside.x1 - l.beside.x0).toFixed(1)} m. ` : ''}The outer wall of the aisle opens, and a new one stands at the face of the buttresses. Notre-Dame in Paris gained its nave chapels this way in the 13th century.</p></div>
    {l.chapels && <div className="turn"><span>The Lady chapel</span>
      <SegmentedControl value={`${value.lady}`} onValueChange={v => v && onChange(c => ({ ...c, lady: Number(v) }))} aria-label="Length of the Lady chapel"><SegmentedControlIndicator />{['As the rest', '+1 bay', '+2 bays', '+3 bays'].map((name, i) => <SegmentedControlItem key={i} value={`${i}`}>{name}</SegmentedControlItem>)}</SegmentedControl></div>}
    <div className="turn"><span>Crypt</span>
      <SegmentedControl value={value.crypt} onValueChange={v => v && onChange(c => ({ ...c, crypt: v as CryptKind }))} aria-label="Crypt"><SegmentedControlIndicator />{CRYPT.map(([id, name]) => <SegmentedControlItem key={id} value={id}>{name}</SegmentedControlItem>)}</SegmentedControl>
      <p className="fact">{ABOUT[value.crypt]}</p>{l.crypt && <Below c={l.crypt} design={design} />}</div>
    {checks.length > 0 && <ul className="stands" aria-label="How they stand">{checks.map(c => <li key={c.part}><i data-status={c.status} /><span><b>{c.label}: margin {c.safety > 9.9 ? 'over 10' : c.safety.toFixed(1)}</b><small>{c.why}{c.status !== 'stands' && ` ${c.fix}`}</small></span></li>)}</ul>}
    {l.crypt?.kind === 'hall' && <div className="turn"><span>Heads of its columns</span>
      <SegmentedControl value={value.heads} onValueChange={v => v && onChange(c => ({ ...c, heads: v as ChapelsDesign['heads'] }))} aria-label="Heads of its columns"><SegmentedControlIndicator />{[['block', 'Rounded blocks'], ['leaves', 'Leaves']].map(([id, name]) => <SegmentedControlItem key={id} value={id}>{name}</SegmentedControlItem>)}</SegmentedControl></div>}
    {l.crypt?.kind === 'hall' && <label className="thick"><span>Thickness of its columns <b>{Math.round(value.column * 100)} cm</b></span><input type="range" min={COLUMNS.least} max={COLUMNS.most} step={COLUMNS.step} value={value.column} onChange={e => { const column = Number(e.target.value); onChange(c => ({ ...c, column })) }} /></label>}
    {l.crypt && design.foundation !== 'piles' && <div className="turn"><span>Footings of the piers beside it</span>
      <SegmentedControl value={value.footings} onValueChange={v => v && onChange(c => ({ ...c, footings: v as ChapelsDesign['footings'] }))} aria-label="Footings of the piers beside it"><SegmentedControlIndicator />{[['deep', 'Down to its floor'], ['shallow', 'As they were']].map(([id, name]) => <SegmentedControlItem key={id} value={id}>{name}</SegmentedControlItem>)}</SegmentedControl>
      <p className="fact">Without a crypt they go about {SHALLOW} m down. Soil left under a footing leans on the wall of the room dug beside it.</p></div>}
    {l.crypt?.kind === 'ring' && <div className="turn"><span>Length of the galleries</span>
      <SegmentedControl value={value.gallery} onValueChange={v => v && onChange(c => ({ ...c, gallery: v as ChapelsDesign['gallery'] }))} aria-label="Length of the galleries"><SegmentedControlIndicator />{[['choir', 'Under the choir'], ['whole', 'Under the nave too']].map(([id, name]) => <SegmentedControlItem key={id} value={id}>{name}</SegmentedControlItem>)}</SegmentedControl></div>}
    {l.crypt && onCrypt && <button className="more" onClick={onCrypt}>Go down into it</button>}
    {value.crypt !== 'none' && <p className="fact">Out of period in a wholly new Gothic church, says Viollet-le-Duc: from the late 12th century the saints were moved up beside the altars. Older crypts were kept, as at Chartres. Pilgrims went down by one stair and came up by the other.</p>}
    {!l.chapels && !rooms.length ? <p className="fact">No chapels stand yet. Choose some above, or give those behind the altar some depth under Plan.</p> : <>
    <label className="which">Shape<select value={one} onChange={e => setPicked(e.target.value)}>
      <option value="">All the chapels</option>{apse.length > 0 && <optgroup label="Behind the altar">{apse.map(named)}</optgroup>}{rooms.length > 0 && <optgroup label="Between the buttresses">{rooms.map(named)}</optgroup>}
    </select></label>
    {one && alone[one] && <button className="more" onClick={() => { onChange(v => { const rest = { ...v.alone }; delete rest[one]; return { ...v, alone: rest } }); setReset(r => r + 1) }}>Make it like the others</button>}
    {HOLDS.filter(h => h.key !== 'tomb' || !beside).map(h => <label key={h.key} className="way"><Switch checked={fit[h.key] === 'yes'} onCheckedChange={on => set({ [h.key]: on ? 'yes' : 'no' })} /><span><b>{h.name}</b><small>{h.about}</small></span></label>)}
    {PICK.filter(c => c.key !== 'back' || fit.statues !== 'none' || (fit.tomb === 'yes' && !beside)).map(c => <div className="turn" key={c.key}><span>{c.name}</span>
      <SegmentedControl value={fit[c.key]} onValueChange={v => v && set({ [c.key]: v })} aria-label={c.name}><SegmentedControlIndicator />{c.options.map(([id, name]) => <SegmentedControlItem key={id} value={id}>{name}</SegmentedControlItem>)}</SegmentedControl>
      {c.about && <p className="fact">{c.about}</p>}</div>)}
    {fit.statues !== 'none' && <>
      <Sliders key={`${one} ${reset}`} value={fit} onChange={set} />
      <DialRoot mode="inline" theme="dark" productionEnabled />
      <p className="fact">In metres. A saint is up to 2.2 m tall, and grows or shrinks with the niche.</p>
      <label className="way"><Switch checked={fit.candle === 'yes'} onCheckedChange={on => set({ candle: on ? 'yes' : 'no' })} /><span><b>A candle before each saint</b><small>On an iron bracket.</small></span></label>
      <button className="more" onClick={onSaints}>Choose who stands in each niche</button>
    </>}
    </>}
    {notes.map(m => <p key={m} className="missing" role="status">{m}</p>)}
    {JSON.stringify(value) !== JSON.stringify(CHAPELS_DEFAULT) && <button className="more" onClick={() => { onChange(() => CHAPELS_DEFAULT); setReset(r => r + 1) }}>As it was at first</button>}
    <h3>What it has meant</h3>{meanings.map(s => <Reading key={s.part + s.title} s={s} />)}
  </section>
}
