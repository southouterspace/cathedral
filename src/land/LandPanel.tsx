import { useEffect, useRef, useState } from 'react'
import type { BayDesign, Soil } from '../model/params'
import { symbolsOf } from '../model/symbols'
import { Reading } from '../ui/Meanings'
import { Hand, latest } from '../work/client'
import { isLevel, LAND_DEFAULT, SPAN, type Form, type LandDesign } from './design'
import { RealPlace } from './RealPlace'
import type { Ledger } from './ledger'
import { STANDS } from './site'
import { FORCE, SIZE, type Hold, type Tool } from './tools'
import { Button, Chips, Dials, DialSheet, Facts as Figures, Heading, Hint, IconButton, Notice, Panel, quiet, Row, Segmented, Tile, Tiles } from '../ui/kit'
import './land.css'

const LIES: [Form, string, string][] = [
  ['level', 'Level', 'Open, level ground.'],
  ['slope', 'Slope', 'One long fall across the whole site.'],
  ['bank', 'Edge', 'Level ground that drops away on one side, as at Bourges, where the choir was carried out past the old Roman wall and the ground there falls about six metres.'],
  ['spur', 'Spur', 'A tongue of high ground that falls on three sides.'],
  ['hill', 'Hill', 'High ground that falls all round.'],
  ['real', 'Real place', 'Ground measured at a real place, out to the horizon.'],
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
const size = (key: keyof Sizes, label: string) => ({ key, label, kind: 'number', range: SPAN[key] })
const FALL = size('height', 'Height of the fall'), PART = [size('from', 'Where it begins'), size('run', 'Length of the fall')], ROLLING = size('rolling', 'Rolling ground'), ALWAYS = [size('floor', 'Church floor'), size('apron', 'Clear ground')]
const lie = (form: Form) => ({ id: 'land', name: 'Lie of the land', controls: [...(form === 'level' || form === 'real' ? [] : [FALL]), ...(form === 'bank' || form === 'spur' || form === 'hill' ? PART : []), ...(form === 'real' ? [] : [ROLLING]), ...ALWAYS] })
const BRUSH = { id: 'brush', name: 'The tool', controls: [{ key: 'size', label: 'Width', kind: 'number', range: SIZE }, { key: 'force', label: 'Strength', kind: 'number', range: FORCE }] }
const EDGES = [{ value: 'walls', label: 'Stone walls' }, { value: 'earth', label: 'Banked earth' }] as const
const SCALE = 'In metres. The church floor is counted from the ground at the crossing, and the clear ground is kept level all round the walls.'
const LIMITS = 'The walls and banks are hand estimates. They are not part of the test of the church, which takes the earth round it as level.'

const DOORS: Record<string, string> = { west: 'the west doors', north: 'the north door', south: 'the south door' }
const doors = (ids: string[]) => ids.map(i => DOORS[i] ?? i).join(' and ')
function Facts({ l, land }: { l: Ledger; land: LandDesign }) {
  const earth = (v: number) => (Math.round(v / 10) * 10).toLocaleString('en')
  return <>
    <Figures items={[['Earth dug away', `${earth(l.cut)} m³`], ['Earth brought in', `${earth(l.fill)} m³`], l.most > 0.5 && ['Lowest ground', `${l.most.toFixed(1)} m below the floor`], l.most > 0.5 && l.thick > 0 && land.edge === 'walls' && ['Wall at its foot, at least', `${l.thick.toFixed(1)} m thick`], ...l.steps.map(s => [`Steps at ${DOORS[s.id] ?? s.id}`, s.n] as const)]} />
    {l.stranded.length > 0 && <Notice>There is no room for steps at {doors(l.stranded)}. Raise the ground there, or lower the floor of the church.</Notice>}
    {l.slips > 30 && <Notice>About {earth(l.slips)} m² of ground is too steep for this soil and would slide. Let it slide, or make the fall longer.</Notice>}
  </>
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
  const held = TOOLS.find(t => t[0] === hold.tool)!
  return <Panel name="land" title="Shape of the land" about={`The ground the church stands on. Choose how it lies, then shape it by hand.${quiet ? ` ${LIMITS}` : ''}`}
    tools={<><IconButton icon="undo" label="Undo" onClick={undo} disabled={!undo} /><IconButton icon="redo" label="Redo" onClick={redo} disabled={!redo} /></>}
    meaning={<>{!quiet && <h3>What it has meant</h3>}{symbolsOf('site').map(s => <Reading key={s.title} s={s} />)}</>}>
    <Row label="How it lies" hint={LIES.find(l => l[0] === value.form)![2]}><Chips label="How the land lies" value={value.form} options={LIES.map(([value, label]) => ({ value, label }))} onChange={form => { if (form === 'real' && !value.real) setSeeking(true); else onChange({ form }) }} /></Row>
    <RealPlace value={value.form === 'real' ? value.real : undefined} open={seeking} onOpen={setSeeking} onChange={(real, what) => { onChange({ real, form: 'real', ...(what ? {} : { moved: '', floor: 0 }) }, what); if (!what) setReset(r => r + 1) }} />
    {value.form !== 'level' && value.form !== 'hill' && value.form !== 'real' && <Row label={`It falls to the ${WINDS[at][0]}`}>
      <Chips even label="Which way it falls" value={String(at)} options={WINDS.map(([title, label], i) => ({ value: String(i), label, title }))} onChange={i => onChange({ toward: Number(i) * 45 })} /></Row>}

    <div className="k-row"><span className="k-label">Shape it by hand{quiet && <Hint about="the tools">Take up a tool, then press on the ground. Lines show each metre of height, and heavier ones every five.</Hint>}</span>
      <Tiles label="Tools" columns={4}>{TOOLS.map(([id, name, about]) => <Tile key={id} aria-pressed={using && hold.tool === id} title={about} onClick={() => { const same = using && hold.tool === id; onHold({ ...hold, tool: id }); onUse(!same) }} picture={<svg viewBox="0 0 20 20" aria-hidden><path d={ICONS[id]} /></svg>}>{name}</Tile>)}</Tiles>
      {/* With a tool in hand, what it does is said at once. */ (using || !quiet) && <p className="fact">{using ? `${held[2]} Turn the view with the right button. Esc puts the tool down.` : 'Take up a tool, then press on the ground. Lines show each metre of height, and heavier ones every five.'}</p>}</div>

    <Dials key={`b${brushes}`} section={BRUSH} design={hold} onChange={p => onHold({ ...hold, ...p })} />
    <Dials key={`s${revision} ${reset} ${value.form}`} section={lie(value.form)} design={value} onChange={p => onChange(p, 'sliders')} />
    {quiet && <Heading hint={SCALE}>Sizes</Heading>}
    <DialSheet />
    {!quiet && <p className="fact">{SCALE}</p>}

    <Row label="Where the ground falls away" hint={value.edge === 'walls' ? 'The church stands on a stone platform that goes down to the ground.' : 'Earth is heaped up to the floor, and its banks run out into the land.'}><Segmented label="Where the ground falls away" value={value.edge} options={EDGES} onChange={edge => onChange({ edge })} /></Row>
    {!level && <div className="row2"><Button disabled={busy} title="Finds the floor height at which the earth dug away fills the hollows" onClick={() => void work(async h => ({ floor: await h.run('evenFloor', design, value) }))}>{quiet ? 'Balance the earth' : 'Balance digging and filling'}</Button>
      {value.form !== 'real' && <Button disabled={busy} onClick={() => void work(async h => ({ moved: await h.run('settleLand', design, value) }))}>Let it all slide</Button>}</div>}
    {ledger && !level && <Facts l={ledger} land={value} />}
    <div className="soil"><span>{quiet ? `Steepest cut in ${SOILS[soil]}, ${STANDS[soil]}°` : `A cut in ${SOILS[soil]} stands at up to about ${STANDS[soil]}°.`}</span><Button onClick={onSoil}>{quiet ? 'Soil' : 'Change the soil'}</Button></div>
    {value.moved && <Button onClick={() => onChange({ moved: '' })}>Clear what was shaped by hand</Button>}
    {!level && <Button onClick={() => { onChange(LAND_DEFAULT); setReset(r => r + 1) }}>Open, level ground again</Button>}
    {!quiet && <p className="fact">{LIMITS}</p>}
  </Panel>
}
