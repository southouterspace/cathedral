import { DialRoot, useDialKit } from 'dialkit'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { useEffect, useRef, useState } from 'react'
import type { BayDesign, Soil } from '../model/params'
import { symbolsOf } from '../model/symbols'
import { Reading } from '../ui/Meanings'
import { Hand, latest } from '../work/client'
import { isLevel, LAND_DEFAULT, SPAN, type Edge, type Form, type LandDesign } from './design'
import { RealPlace } from './RealPlace'
import type { Ledger } from './ledger'
import { STANDS } from './site'
import { FORCE, SIZE, type Hold, type Tool } from './tools'
import './land.css'

const LIES: [Form, string, string][] = [
  ['level', 'Level', 'Open, level ground.'],
  ['slope', 'Slope', 'One long fall across the whole site.'],
  ['bank', 'Edge', 'Level ground that drops away on one side, as at Bourges, where the choir was carried out past the old Roman wall and the ground there falls about six metres.'],
  ['spur', 'Spur', 'A tongue of high ground that falls on three sides.'],
  ['hill', 'Hill', 'High ground that falls all round.'],
  ['real', 'Real', 'Ground measured at a real place, out to the horizon.'],
]
const WINDS = [['north', '↑'], ['north-east', '↗'], ['east', '→'], ['south-east', '↘'], ['south', '↓'], ['south-west', '↙'], ['west', '←'], ['north-west', '↖']]
const TOOLS: [Tool, string, string][] = [
  ['raise', 'Raise', 'Heaps earth up for as long as you press. Hold Option to dig instead.'],
  ['lower', 'Dig', 'Takes earth away for as long as you press. Hold Option to raise instead.'],
  ['level', 'Level', 'Brings the ground to the height at which you pressed.'],
  ['smooth', 'Smooth', 'Softens bumps and edges. Shift does this with any tool but the ramp.'],
  ['ramp', 'Ramp', 'Press at one end and draw to the other. The way between them becomes one even grade.'],
  ['terrace', 'Terrace', 'Cuts a slope into level shelves 3 m apart, counted from where you pressed.'],
  ['settle', 'Let it slide', 'Earth that is too steep for its soil slides down until it can rest.'],
]
const SOILS: Record<Soil, string> = { rock: 'rock', gravel: 'dense gravel', sand: 'sand', clay: 'clay' }
const ICONS: Record<Tool, string> = { raise: 'M2 15h3c2 0 3-8 5-8s3 8 5 8h3M10 5V1M8 3l2-2 2 2', lower: 'M2 7h3c2 0 3 8 5 8s3-8 5-8h3M10 2v6M8 6l2 2 2-2', level: 'M2 11h16M5 7l-2 4M15 7l2 4', smooth: 'M2 13c4 0 4-5 8-5s4 5 8 5', ramp: 'M2 15h3L15 6h3M2 15h16', terrace: 'M2 16h4v-4h5V8h4V4h3', settle: 'M3 4h4v5l8 7h3M9 7l1 2M12 10l1 2' }

type Sizes = Pick<LandDesign, 'height' | 'from' | 'run' | 'rolling' | 'floor' | 'apron'>
/** DialKit writes each label from its name. */
function Shape({ value, onChange }: { value: LandDesign; onChange: (p: Partial<Sizes>) => void }) {
  const real = value.form === 'real', falls = value.form !== 'level' && !real, part = value.form === 'bank' || value.form === 'spur' || value.form === 'hill'
  const got = useDialKit('Lie of the land', { ...(falls ? { heightOfTheFall: [value.height, ...SPAN.height] } : {}), ...(part ? { whereItBegins: [value.from, ...SPAN.from], lengthOfTheFall: [value.run, ...SPAN.run] } : {}), ...(real ? {} : { rollingGround: [value.rolling, ...SPAN.rolling] }), churchFloor: [value.floor, ...SPAN.floor], clearGround: [value.apron, ...SPAN.apron] } as never) as Record<string, number>, first = useRef(true)
  const next = { height: got.heightOfTheFall ?? value.height, from: got.whereItBegins ?? value.from, run: got.lengthOfTheFall ?? value.run, rolling: got.rollingGround ?? value.rolling, floor: got.churchFloor, apron: got.clearGround }
  useEffect(() => { if (first.current) { first.current = false; return } onChange(next) }, Object.values(next)) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
function Brush({ value, onChange }: { value: Hold; onChange: (p: Partial<Hold>) => void }) {
  const got = useDialKit('The tool', { width: [value.size, ...SIZE], strength: [value.force, ...FORCE] }) as { width: number; strength: number }, first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } onChange({ size: got.width, force: got.strength }) }, [got.width, got.strength]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

const DOORS: Record<string, string> = { west: 'the west doors', north: 'the north door', south: 'the south door' }
const doors = (ids: string[]) => ids.map(i => DOORS[i] ?? i).join(' and ')
function Facts({ l, land }: { l: Ledger; land: LandDesign }) {
  const earth = (v: number) => (Math.round(v / 10) * 10).toLocaleString('en')
  return <div className="facts">
    <p className="fact">To seat the church, {earth(l.cut)} m³ of earth is dug away and {earth(l.fill)} m³ is brought in{Math.abs(l.cut - l.fill) < 0.1 * Math.max(l.cut, l.fill, 1) ? ', which is nearly even' : ''}.</p>
    {l.most > 0.5 && <p className="fact">At its lowest the ground lies {l.most.toFixed(1)} m below the floor.{l.thick > 0 && land.edge === 'walls' ? ` By a hand estimate the wall there should be at least ${l.thick.toFixed(1)} m thick at its foot to hold the earth behind it.` : ''}</p>}
    {l.steps.length > 0 && <p className="fact">Steps: {l.steps.map(s => `${s.n} at ${DOORS[s.id] ?? s.id}`).join(', ')}.</p>}
    {l.stranded.length > 0 && <p className="missing" role="status">There is no room for steps at {doors(l.stranded)}. Raise the ground there, or lower the floor of the church.</p>}
    {l.slips > 30 && <p className="missing" role="status">About {earth(l.slips)} m² of ground is too steep for this soil and would slide. Let it slide, or make the fall longer.</p>}
  </div>
}

export interface LandPanelProps {
  value: LandDesign; design: BayDesign; hold: Hold; using: boolean
  /** Counts up when a key has changed the width, so that its slider follows. */
  brushes: number
  /** `what` names a slider, so that one pull of it is undone as one. */
  onChange: (p: Partial<LandDesign>, what?: string) => void
  onHold: (h: Hold) => void; onUse: (on: boolean) => void
  undo?: () => void; redo?: () => void; revision: number; onSoil: () => void
}
/** The ground the church stands on: how it lies, the tools that shape it, and what it asks of the builders. */
export function LandPanel({ value, design, hold, using, brushes, onChange, onHold, onUse, undo, redo, revision, onSoil }: LandPanelProps) {
  const [ledger, setLedger] = useState<Ledger | null>(null), [busy, setBusy] = useState(false), hand = useRef<Hand | null>(null), ask = useRef<((a: { l: LandDesign; d: BayDesign }) => void) | null>(null), now = useRef(value), [reset, setReset] = useState(0), [seeking, setSeeking] = useState(false), level = isLevel(value)
  useEffect(() => { now.current = value }, [value])
  useEffect(() => { const h = new Hand(); hand.current = h; ask.current = latest((a: { l: LandDesign; d: BayDesign }) => h.run('reckon', a.d, a.l), setLedger); return () => h.end() }, [])
  useEffect(() => { ask.current?.({ l: value, d: design }) }, [value, design])
  const work = async (f: (h: Hand) => Promise<Partial<LandDesign>>) => { const was = value; if (!hand.current || busy) return; setBusy(true); try { const p = await f(hand.current); if (now.current === was) { onChange(p); setReset(r => r + 1) } } catch (e) { console.error(e) } finally { setBusy(false) } }
  const at = Math.round(value.toward / 45) % 8, soil = design.soil
  return <section className="land">
    <div className="lead"><h2>Shape of the land</h2><p>The ground the church stands on. Choose how it lies, then shape it by hand.</p></div>
    <div className="row2"><button onClick={undo} disabled={!undo}>Undo</button><button onClick={redo} disabled={!redo}>Redo</button></div>
    <div className="turn"><span>How it lies</span>
      <SegmentedControl value={value.form} onValueChange={(v, how) => { if (v === 'real' && !value.real) { how.cancel(); setSeeking(true) } else if (v) onChange({ form: v as Form }) }} aria-label="How the land lies"><SegmentedControlIndicator />{LIES.map(([id, name]) => <SegmentedControlItem key={id} value={id}>{name}</SegmentedControlItem>)}</SegmentedControl>
      <p className="fact">{LIES.find(l => l[0] === value.form)![2]}</p></div>
    <RealPlace value={value.form === 'real' ? value.real : undefined} open={seeking} onOpen={setSeeking} onChange={(real, what) => { onChange({ real, form: 'real', ...(what ? {} : { moved: '', floor: 0 }) }, what); if (!what) setReset(r => r + 1) }} />
    {value.form !== 'level' && value.form !== 'hill' && value.form !== 'real' && <div className="turn"><span>It falls to the {WINDS[at][0]}</span>
      <div className="winds" role="group" aria-label="Which way it falls">{WINDS.map(([name, mark], i) => <button key={name} aria-pressed={i === at} aria-label={name} title={name} onClick={() => onChange({ toward: i * 45 })}>{mark}</button>)}</div></div>}

    <h3>Shape it by hand</h3>
    <div className="tools" role="group" aria-label="Tools">{TOOLS.map(([id, name, about]) => <button key={id} aria-pressed={using && hold.tool === id} title={about} onClick={() => { const same = using && hold.tool === id; onHold({ ...hold, tool: id }); onUse(!same) }}><svg viewBox="0 0 20 20" aria-hidden><path d={ICONS[id]} /></svg>{name}</button>)}</div>
    <p className="fact">{using ? `${TOOLS.find(t => t[0] === hold.tool)![2]} Turn the view with the right button. Esc puts the tool down.` : 'Take up a tool, then press on the ground. Lines show each metre of height, and heavier ones every five.'}</p>

    <Brush key={`b${brushes}`} value={hold} onChange={p => onHold({ ...hold, ...p })} />
    <Shape key={`s${revision} ${reset} ${value.form}`} value={value} onChange={p => onChange(p, 'sliders')} />
    <DialRoot mode="inline" theme="dark" productionEnabled />
    <p className="fact">In metres. The church floor is counted from the ground at the crossing, and the clear ground is kept level all round the walls.</p>

    <div className="turn"><span>Where the ground falls away</span>
      <SegmentedControl value={value.edge} onValueChange={v => v && onChange({ edge: v as Edge })} aria-label="Where the ground falls away"><SegmentedControlIndicator /><SegmentedControlItem value="walls">Stone walls</SegmentedControlItem><SegmentedControlItem value="earth">Banked earth</SegmentedControlItem></SegmentedControl>
      <p className="fact">{value.edge === 'walls' ? 'The church stands on a stone platform that goes down to the ground.' : 'Earth is heaped up to the floor, and its banks run out into the land.'}</p></div>
    {!level && <div className="row2"><button disabled={busy} title="Finds the floor height at which the earth dug away fills the hollows" onClick={() => void work(async h => ({ floor: await h.run('evenFloor', design, value) }))}>Balance digging and filling</button>
      {value.form !== 'real' && <button disabled={busy} onClick={() => void work(async h => ({ moved: await h.run('settleLand', design, value) }))}>Let it all slide</button>}</div>}
    {ledger && !level && <Facts l={ledger} land={value} />}
    <p className="fact">A cut in {SOILS[soil]} stands at up to about {STANDS[soil]}°. <button onClick={onSoil}>Change the soil</button></p>
    {value.moved && <button className="more" onClick={() => onChange({ moved: '' })}>Clear what was shaped by hand</button>}
    {!level && <button className="more" onClick={() => { onChange(LAND_DEFAULT); setReset(r => r + 1) }}>Open, level ground again</button>}
    <p className="fact">The walls and banks are hand estimates. They are not part of the test of the church, which takes the earth round it as level.</p>
    <h3>What it has meant</h3>{symbolsOf('site').map(s => <Reading key={s.title} s={s} />)}
  </section>
}
