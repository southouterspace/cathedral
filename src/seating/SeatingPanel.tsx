import { useMemo, useState } from 'react'
import type { BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { symbolsOf } from '../model/symbols'
import { Reading } from '../ui/Meanings'
import { Button, Chips, Disclosure, Facts, Heading, Notice, Panel, Pick, quiet, Row, Segmented, Slider, Status, SwitchRow } from '../ui/kit'
import { checkSeats } from './check'
import { MOST_WHEELS, SEATING_DEFAULT, SPAN, type Kind, type SeatingDesign } from './design'
import { Floor, type Spot } from './Drawing'
import type { Seats } from './layout'
import './seating.css'

const PEOPLE: { value: Kind; label: string }[] = [{ value: 'open', label: 'Open floor' }, { value: 'benches', label: 'Oak benches' }, { value: 'chairs', label: 'Rush chairs' }]
const LATER = ' Out of period in France, where Viollet-le-Duc finds no chairs or benches set out in churches before the end of the 16th century. In England wooden benches came in from the 14th.'
const ABOUT: Record<Kind, string> = {
  open: 'As the period had it. People stood, and knelt on the flags. Those who could not had the stone bench along the wall.',
  benches: `Long oak seats with shaped ends, which stay where they are put.${LATER}`,
  chairs: `As in Chartres and Paris today. They can be cleared away, so that the labyrinth can be walked.${LATER}`,
}
type Yes = 'arms' | 'aisles' | 'crossing' | 'ledge' | 'kneel' | 'sedilia' | 'throne'
const WHERE: { key: Yes; name: string; about?: string }[] = [{ key: 'arms', name: 'In the arms of the cross', about: 'They face the crossing. Few of them see the high altar.' }, { key: 'crossing', name: 'Under the crossing', about: 'The best places, close to the altar.' }, { key: 'aisles', name: 'In the aisles', about: 'The piers hide the altar from many of them.' }]
const CLERGY: { key: Yes; name: string; about: string }[] = [
  { key: 'sedilia', name: 'Three seats for the ministers', about: 'Stone, under gables, south of the altar: for the priest, the deacon and the subdeacon. The priest’s is nearest the altar and highest.' },
  { key: 'throne', name: 'The bishop’s seat', about: 'Oak on three steps, north of the altar. In Greek and Latin it is the cathedra, from which a cathedral has its name.' },
]
type Size = 'each' | 'pitch' | 'middle' | 'side'
const SIZES: { key: Size; name: string; rows?: true }[] = [{ key: 'middle', name: 'Way down the middle' }, { key: 'side', name: 'Ways beside the piers' }, { key: 'pitch', name: 'Row to row', rows: true }, { key: 'each', name: 'Width for each person', rows: true }]

export interface SeatingPanelProps { value: SeatingDesign; church: BayDesign; seats: Seats; /** A block clicked in the church itself. */ at?: string; onChange: (f: (v: SeatingDesign) => SeatingDesign) => void; onChurch: (p: Partial<BayDesign>) => void; onSit?: (x: number, z: number, sitting: boolean) => void }

/** Where everyone sits or stands, how many that makes, and what they can see. */
export function SeatingPanel({ value, church, seats, at, onChange, onChurch, onSit }: SeatingPanelProps) {
  const l = useMemo(() => lay(church), [church]), [spot, setSpot] = useState<Spot | null>(null), [named, setNamed] = useState(at ?? ''), [was, setWas] = useState(at)
  if (at !== was) { setWas(at); if (at) { setNamed(at); setSpot(null) } }
  const block = seats.blocks.find(b => b.id === named), findings = useMemo(() => checkSeats(value, seats, church), [value, seats, church]), trouble = findings.filter(f => f.state !== 'stands'), put = (p: Partial<SeatingDesign>) => onChange(v => ({ ...v, ...p }))
  const rows = seats.seats > 0, all = [...seats.blocks.flatMap(b => b.rows.flatMap(r => r.seats)), ...seats.blocks.flatMap(b => b.wheels)], here = spot?.sitting ? all.find(s => s.x === spot.x && s.z === spot.z) : null
  const shape = (k: string) => onChange(v => { const alone = { ...v.alone }; if (k === 'same') delete alone[named]; else alone[named] = k as Kind; return { ...v, alone } })
  const toggle = ({ key, name, about }: { key: Yes; name: string; about?: string }) => <SwitchRow key={key} label={name} hint={about} checked={value[key] === 'yes'} onChange={on => put({ [key]: on ? 'yes' : 'no' })} />
  return <Panel name="seating" title="Seating" about="Where the people, the singers and the clergy sit or stand, and how many the church holds."
    meaning={<>{!quiet && <h3>What it has meant</h3>}{[...symbolsOf('seats'), ...symbolsOf('stalls')].map(s => <Reading key={s.part + s.title} s={s} />)}</>}>
    <Row label="The people" hint={ABOUT[value.people]}><Segmented label="How the people take their places" value={value.people} options={PEOPLE} onChange={people => put({ people })} /></Row>
    <Facts items={[
      ['Holds', <b key="all">{seats.all.toLocaleString('en')}</b>], rows && ['Seats', seats.seats.toLocaleString('en')], seats.standing > 0 && ['Standing', `up to ${seats.standing.toLocaleString('en')}`], seats.ledge > 0 && ['On the stone bench', seats.ledge],
      seats.wheels > 0 && ['Wheelchairs', seats.wheels], seats.stalls > 0 && ['Singers in the choir', seats.stalls], seats.clergy > 0 && ['Clergy', seats.clergy], rows && ['See the altar', `${Math.round((seats.sees / (seats.seats + seats.wheels)) * 100)}%`], rows && ['Furthest seat', `${seats.furthest.toFixed(0)} m`],
    ]} />
    <Floor d={church} l={l} seats={seats} chosen={named} spot={spot?.block === named ? spot : null} onChoose={s => { setNamed(s.block); setSpot(s) }} />
    <Row label="Part of the floor" hint="Click the plan to choose one, and a seat in it. Bright seats see the high altar, and dim ones do not. People in front are not counted."><Pick label="Part of the floor" value={block ? named : ''} options={[{ value: '', label: 'All of it' }, ...seats.blocks.map(b => ({ value: b.id, label: `${b.name}${value.alone[b.id] ? ', on its own' : ''}` }))]} onChange={v => { setNamed(v); setSpot(null) }} /></Row>
    {block && <>
      <Chips label={block.name} value={value.alone[named] ?? 'same'} options={[{ value: 'same', label: 'As the rest' }, { value: 'open', label: 'Open' }, { value: 'benches', label: 'Benches' }, { value: 'chairs', label: 'Chairs' }, { value: 'clear', label: 'Empty' }]} onChange={shape} />
      <Facts items={[block.standing > 0 && ['Standing', `up to ${block.standing}`], block.rows.length > 0 && ['Seats', block.rows.reduce((t, r) => t + r.count, 0)], block.wheels.length > 0 && ['Wheelchairs', block.wheels.length], here && ['From this seat', `${here.far.toFixed(0)} m, altar ${here.sees ? 'in sight' : 'hidden'}`]]} />
      {onSit && spot && <Button onClick={() => onSit(spot.x, spot.z, spot.sitting)}>{spot.sitting ? 'Sit here' : 'Stand here'}</Button>}
    </>}
    {trouble.map(f => <Notice key={f.id} state={f.state} title={f.label} actions={f.fix && <Button onClick={() => { put(f.fix!.patch); if (f.fix!.church) onChurch(f.fix!.church) }}>{f.fix.label}</Button>}>{f.say}</Notice>)}
    <Disclosure label="What is asked of it" count={findings.length} hint="Asked by building codes of today and by guides for churches. The sources are in src/seating/sources.md. This is a help in design, and no substitute for an official’s approval."><ul className="asked">{findings.map(f => <li key={f.id}><Status state={f.state} /><span><b>{f.label}</b><small>{f.say}</small></span></li>)}</ul></Disclosure>
    <Heading>Where they are</Heading>
    {WHERE.map(toggle)}
    {toggle({ key: 'ledge', name: 'Stone bench along the walls', about: 'For the old and the sick. Poitiers has had such benches since the end of the 12th century.' })}
    {church.labyrinth === 'yes' && rows && <SwitchRow label="Seats over the labyrinth" hint="At Chartres the chairs cover it, and are taken away on Fridays from Lent to All Saints." checked={value.maze === 'covered'} onChange={on => put({ maze: on ? 'covered' : 'clear' })} />}
    {seats.maze > 0 && <Facts items={[['Given up for the labyrinth', `${seats.maze} seats`]]} />}
    <Heading>Sizes</Heading>
    {SIZES.filter(s => !s.rows || rows).map(({ key, name }) => <Slider key={key} label={name} show={key === 'each' || key === 'pitch' ? `${Math.round(value[key] * 100)} cm` : `${value[key].toFixed(2)} m`} min={SPAN[key][0]} max={SPAN[key][1]} step={SPAN[key][2]} value={value[key]} onChange={v => put({ [key]: Number(v.toFixed(2)) })} />)}
    <Slider label="Cross ways" show={value.cross === 1 ? 'every bay' : `every ${value.cross} bays`} min={SPAN.cross[0]} max={SPAN.cross[1]} step={1} value={value.cross} onChange={cross => put({ cross })} />
    {rows && <>{toggle({ key: 'kneel', name: 'Boards to kneel on' })}
      <SwitchRow label="As many wheelchairs as advised" hint="By the table of the American accessibility standards of 2010, each beside a seat for a companion." checked={value.wheels === null} onChange={on => put({ wheels: on ? null : seats.wheels })} />
      {value.wheels !== null && <Slider label="Wheelchair places" show={`${value.wheels}`} min={0} max={MOST_WHEELS} step={1} value={value.wheels} onChange={wheels => put({ wheels })} />}</>}
    <Heading>By the altar</Heading>
    {CLERGY.map(toggle)}
    {JSON.stringify(value) !== JSON.stringify(SEATING_DEFAULT) && <Button onClick={() => { onChange(() => SEATING_DEFAULT); setNamed(''); setSpot(null) }}>As it was at first</Button>}
  </Panel>
}
