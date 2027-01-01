import { DialRoot, useDialKit, type DialConfig } from 'dialkit'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { Switch } from '@ui-sdk/react/switch'
import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { DEFAULT_SPACE, type Sound, type SpaceAt } from '../sound'
import { checkOrgan } from './check'
import { clampOrgan, pipesOf, RANGE, stop as newStop, STYLES, temperOf, windOf, type Division, type DivisionId, type Measure, type OrganDesign, type StyleId } from './design'
import { Elevation, PipeSheet, ScaleChart } from './Drawing'
import { settle } from './layout'
import { placeIn, SEATS, standAt, type Seat } from './listen'
import { midiActs, plugIn } from './midi'
import './organ.css'
import { Keys, NOTES, noteName, Pick, tonnes } from './parts'
import { rankHz, settings, sheet } from './pipes'
import { PIECES, type Piece } from './pieces'
import { OrganPlayer, suits } from './player'
import { blend, BLENDS, whole, type Blend, type Drawn } from './registrations'
import { COMPOUND, feetName, KINDS, stopName, type Family, type Kind, type KindId, type Stop } from './stops'
import { fifthOff, TEMPERS, thirdOff, type TemperId } from './tuning'
import type { Tell } from './worklet'

const Office = lazy(() => import('./office/Office').then(m => ({ default: m.Office })))
const Guide = lazy(() => import('./guide/Guide').then(m => ({ default: m.Guide })))
type Tab = 'begin' | 'stops' | 'voice' | 'wind' | 'case'
const TABS: { id: Tab; name: string }[] = [{ id: 'begin', name: 'Begin' }, { id: 'stops', name: 'Stops' }, { id: 'voice', name: 'Pipes' }, { id: 'wind', name: 'Wind' }, { id: 'case', name: 'Case' }]
const WORD = { stands: 'Good', risk: 'Take care', fails: 'Will not do' } as const
const FAMILIES: Record<Family, string> = { principal: 'Principals', flute: 'Flutes', string: 'Strings', reed: 'Reeds', mixture: 'Several ranks' }
/** DialKit writes each label from its name. */
const DIAL: Partial<Record<Measure, { name: string; label: string; unit: string; about: string }>> = {
  a: { name: 'pitchOfTheNoteA', label: 'Pitch of the note A', unit: 'Hz', about: 'Old organs stood anywhere from a tone below today’s 440 to nearly a third above it. A higher pitch makes shorter pipes.' },
  wind: { name: 'windPressure', label: 'Wind pressure', unit: 'mm of water', about: 'More is louder and keener. Italians kept near 50, and French reeds want 100 and over.' },
  bellows: { name: 'numberOfBellows', label: 'Number of bellows', unit: '', about: '' },
  bellowsArea: { name: 'sizeOfEachBellows', label: 'Size of each bellows', unit: 'm²', about: 'Wedges of oak and leather, trodden by hand.' },
  give: { name: 'giveOfTheWind', label: 'Give of the wind', unit: '', about: 'At 0 the wind is steady as a wall. Higher, it breathes: great chords sag and come back, and the pitch leans with them.' },
  front: { name: 'longestFrontPipe', label: 'Longest front pipe', unit: 'feet', about: 'Its speaking length. The case grows round it.' },
  gilding: { name: 'gilding', label: 'Gilding', unit: '', about: '' }, carving: { name: 'carving', label: 'Carving', unit: '', about: '' },
  scale: { name: 'widthInHalfTones', label: 'Width, in half tones from the Normalmensur', unit: '', about: 'Wider is rounder and fuller, narrower is keener. Each half tone is about half a decibel.' },
  voice: { name: 'voicing', label: 'Voicing', unit: '', about: 'Ising’s number. Near 1 the mouth is cut high and the pipe is smooth. At 2 it speaks quickest. Near 3 it is about to jump to its octave.' },
  loud: { name: 'loudness', label: 'Loudness', unit: 'dB', about: 'How far the voicer opens the toe.' },
  ranks: { name: 'ranks', label: 'Ranks', unit: '', about: '' }, every: { name: 'keysBetweenBreaks', label: 'Keys between breaks', unit: '', about: 'After so many keys the mixture falls back to longer pipes, because still shorter ones could not be made or heard.' },
}

function Sliders({ id, values, onChange }: { id: string; values: Partial<Record<Measure, number>>; onChange: (p: Partial<Record<Measure, number>>) => void }) {
  const keys = Object.keys(values) as Measure[], config: DialConfig = {}
  for (const k of keys) { const [a, b, s] = RANGE[k], v = values[k]!; config[DIAL[k]!.name] = k === 'bellows' || k === 'ranks' || k === 'every' ? { type: 'stepper', default: v, min: Math.min(a, v), max: Math.max(b, v) } : [v, Math.min(a, v), Math.max(b, v), s] }
  const got = useDialKit('Organ', config, { id: `organ-${id}` }) as Record<string, number>, packed = JSON.stringify(got), first = useRef(packed), seen = useRef(values)
  useEffect(() => { seen.current = values })
  useEffect(() => {
    if (packed === first.current) return
    const p: Partial<Record<Measure, number>> = {}; for (const k of keys) { const v = got[DIAL[k]!.name]; if (typeof v === 'number' && Math.abs(v - seen.current[k]!) > 1e-9) p[k] = clampOrgan(k, v) }
    if (Object.keys(p).length) onChange(p)
  }, [packed]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
const About = ({ of }: { of: Measure[] }) => <dl className="about">{of.filter(k => DIAL[k]?.about).map(k => <div key={k}><dt>{DIAL[k]!.label}{DIAL[k]!.unit && `, in ${DIAL[k]!.unit}`}</dt><dd>{DIAL[k]!.about}</dd></div>)}</dl>

export interface OrganPanelProps { value: OrganDesign | null; church: BayDesign; onChange: (o: OrganDesign | null) => void; sound: Sound | null; space: () => SpaceAt | null; onSee?: () => void }

/** Everything about the organ: stops to draw, pipes to scale and voice, wind, pitch and case, all heard in the church as it stands. */
export function OrganPanel({ value, church, onChange, sound, space, onSee }: OrganPanelProps) {
  const [guided, setGuided] = useState(false), [draft, setDraft] = useState(false), [round, setRound] = useState(0), [was, setWas] = useState<OrganDesign | null>(null)
  const open = <button className="draft" onClick={() => setGuided(true)}><b>New to organs?</b><small>Hear how one works, then build yours step by step</small></button>
  const guide = guided && <Suspense fallback={null}><Guide church={church} sound={sound} space={space} canSee={!!onSee} onClose={() => setGuided(false)} onTake={(o, then) => { setWas(value); onChange(o); setRound(r => r + 1); setGuided(false); setDraft(then === 'office'); if (then === 'see') onSee?.() }} /></Suspense>
  if (!value) return <section className="organ"><div className="lead"><h2>Organ</h2></div>{open}{guide}<p>Or begin with one on record.</p><Styles church={church} now={null} onPick={onChange} /></section>
  return <>{guide}<Workshop key={round} value={value} church={church} onChange={onChange} sound={sound} space={space} onSee={onSee} guide={open} draft={draft} was={was} /></>
}

function Styles({ church, now, onPick }: { church: BayDesign; now: StyleId | null; onPick: (o: OrganDesign) => void }) {
  return <div className="choice" role="group" aria-label="Begin from">{(Object.keys(STYLES) as StyleId[]).map(id => { const s = STYLES[id]; return <div className="card" key={id}>
    <button className="option" aria-pressed={now === id} onClick={() => onPick(settle(s.build(), church))}><b>{s.name}<span>{s.year}</span></b><small>{s.place}</small><small>{s.text}</small></button>
    <cite>{s.source.text} <a href={s.source.url} target="_blank" rel="noreferrer">Source</a></cite>
  </div> })}</div>
}

function Workshop({ value: o, church, onChange, sound, space, onSee, guide, draft, was }: OrganPanelProps & { was: OrganDesign | null; value: OrganDesign; guide: ReactNode; draft: boolean }) {
  const [tab, setTab] = useState<Tab>('begin'), [turn, setTurn] = useState(0), [past, setPast] = useState<OrganDesign[]>(was ? [was] : []), [hand, setHand] = useState<DivisionId>('great')
  const [picked, setPicked] = useState(''), [note, setNote] = useState(48), [seat, setSeat] = useState<Seat>('nave'), [piece, setPiece] = useState(''), [own, setOwn] = useState(false), [playing, setPlaying] = useState(''), [fetched, setFetched] = useState(1), [trouble, setTrouble] = useState('')
  const [drawn, setDrawn] = useState<Drawn>(() => whole(o, 'plenum')), [box, setBox] = useState(1), [told, setTold] = useState<Tell | null>(null), [plugged, setPlugged] = useState<string[] | null>(null)
  const plan = useMemo(() => lay(church), [church]), later = useDeferredValue(o), look = useMemo(() => checkOrgan(later, church, plan), [later, church, plan]), l = look.layout
  const player = useRef<OrganPlayer | null>(null), file = useRef<HTMLInputElement>(null), unplug = useRef<(() => void) | null>(null), now = useRef(o), run = useRef(0); useEffect(() => { now.current = o })
  const allStops = o.divisions.flatMap(d => d.stops.map(s => ({ d, s }))), chosen = allStops.find(x => `${x.d.id}/${x.s.id}` === picked) ?? allStops[0]
  const division = o.divisions.find(d => d.id === hand) ?? o.divisions[0]

  // The player belongs to the sound it was made for.
  useEffect(() => () => { unplug.current?.(); player.current?.dispose(); player.current = null }, [sound])
  const make = () => { if (!sound) return null; if (!player.current) { const p = (player.current = new OrganPlayer(sound, now.current)); p.onTell = setTold; p.onFetch = setFetched; p.draw(drawn); p.box(box) } return player.current }
  const wake = async () => { const p = make(); if (!p || !sound) throw new Error('no sound'); placeIn(sound, space(), seat, l, plan); await sound.start(); return p }
  useEffect(() => { player.current?.setOrgan(o) }, [o])
  useEffect(() => { player.current?.draw(drawn) }, [drawn])
  useEffect(() => { player.current?.box(box) }, [box])
  useEffect(() => { if (sound && player.current) placeIn(sound, space(), seat, l, plan) }, [seat, l]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Changes made outside the sliders, which must then be redrawn. */
  const choose = (n: OrganDesign, draw?: Drawn) => { setPast(p => [...p.slice(-19), o]); onChange(n); setTurn(t => t + 1); if (draw) setDrawn(draw) }
  const undo = () => { const b = past.at(-1); if (!b) return; setPast(p => p.slice(0, -1)); onChange(b); setTurn(t => t + 1); if (b.style !== o.style) setDrawn(whole(b, 'plenum')) }
  const begin = (n: OrganDesign) => { halt(); choose(n, whole(n, 'plenum')); setPicked(''); setPiece(''); setHand(n.divisions[0].id) }
  const withDivision = (id: DivisionId, f: (d: Division) => Division) => ({ ...o, divisions: o.divisions.map(d => (d.id === id ? f(d) : d)) })
  const withStop = (id: DivisionId, s: string, p: Partial<Stop>) => withDivision(id, d => ({ ...d, stops: d.stops.map(x => (x.id === s ? { ...x, ...p } : x)) }))

  const good = PIECES.filter(p => suits(p, o)), current: Piece | undefined = PIECES.find(p => p.id === piece && suits(p, o)) ?? good.find(p => p.for === o.style) ?? good[0]
  const halt = () => { run.current++; player.current?.stop(); setPlaying(''); player.current?.draw(drawn); player.current?.box(box) }
  const hear = async (what: string, f: (p: OrganPlayer) => Promise<void>) => {
    if (playing) { halt(); if (playing === what && what !== 'try') return }
    const mine = ++run.current; setTrouble(''); setPlaying(what)
    try { await f(await wake()) } catch (e) { console.error(e); if (mine === run.current) setTrouble(what === 'file' ? 'That file is not a MIDI file with notes in it.' : 'The organ could not be sounded.') }
    if (mine === run.current) { setPlaying(''); player.current?.draw(drawn); player.current?.box(box) }
  }
  /** A pipe may be tried at once: the stop is drawn alone until it is let go. */
  const [trying, setTrying] = useState(false)
  const press = async (k: number, div: DivisionId = division.id) => { try { const p = await wake(); await p.ready(); if (downs.current.has(`${div}:${k}`)) p.press(div, k) } catch (e) { console.error(e); setTrouble('The organ could not be sounded.') } }
  const downs = useRef(new Set<string>()), down = (k: number, div: DivisionId = division.id) => { if (downs.current.has(`${div}:${k}`)) return; downs.current.add(`${div}:${k}`); void press(k, div) }, up = (k: number, div: DivisionId = division.id) => { downs.current.delete(`${div}:${k}`); player.current?.lift(div, k) }
  const live = useRef({ down, up }); useEffect(() => { live.current = { down, up } })
  const plug = async () => {
    if (plugged) { unplug.current?.(); unplug.current = null; setPlugged(null); return }
    try { await wake(); unplug.current = await plugIn((on, ch, k) => { const ds = now.current.divisions, manuals = ds.filter(d => d.id !== 'pedal'), d = ch === 15 || ch === 9 ? ds.find(x => x.id === 'pedal') : ch === 0 ? ds.find(x => x.id === hands.current) : manuals[Math.min(ch, manuals.length - 1)]; if (!d) return; if (on) live.current.down(k, d.id); else live.current.up(k, d.id) }, setPlugged) } catch (e) { console.error(e); setTrouble('This browser gave no way to a MIDI keyboard. Chrome and Edge do.') }
  }
  const hands = useRef(hand); useEffect(() => { hands.current = hand }, [hand])

  const shown = playing && !trying && told ? { stops: new Set(told.stops), couplers: new Set(told.couplers) } : { stops: new Set(drawn.stops), couplers: new Set(drawn.couplers) }, lit = new Set((told?.keys ?? []).filter(k => k.startsWith(`${division.id}:`)).map(k => Number(k.split(':')[1])))
  /** Keys of the drawing office, which may try a stop by itself. */
  const office = (on: boolean, k: number, d: DivisionId, only: string[] | null) => {
    if (on) { if (playing) halt(); if (only) { setTrying(true); make()?.draw({ stops: only, couplers: [], tremble: [] }) } down(k, d); return }
    up(k, d); if (only && !downs.current.size) { setTrying(false); player.current?.draw(drawn) }
  }
  const [drafting, setDrafting] = useState(draft), ear = standAt(seat, l, plan), far = Math.hypot(l.spot.x - ear.x, l.spot.y - 1.65, l.spot.z - ear.z), air = useMemo(() => (drafting ? space() : null) ?? DEFAULT_SPACE, [drafting, church]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: string) => setDrawn(d => ({ ...d, stops: d.stops.includes(id) ? d.stops.filter(s => s !== id) : [...d.stops, id] }))
  const bad = look.findings.filter(f => f.status !== 'stands'), fine = look.findings.filter(f => f.status === 'stands')
  const ready = !!sound

  return <section className="organ">
    <div className="lead"><h2>Organ</h2><button onClick={() => { halt(); choose(o); onChange(null) }}>Take it out</button></div>
    <figure className="view">
      <Elevation o={o} l={l} label={`The organ from the nave: ${o.case.towers} towers, the longest pipe ${o.case.front} feet`} />
      <figcaption><b><i data-status={look.status} />{look.sum.count} {look.sum.count === 1 ? 'stop' : 'stops'}, {look.sum.pipes.toLocaleString('en')} pipes</b><p>{l.main.crowned.toFixed(1)} m high and {l.main.width.toFixed(1)} m wide, about {tonnes(look.weight)}.{told && told.pipes > 0 ? ` ${told.pipes} pipes are sounding${told.wind > 0.03 ? `, and the wind gives ${Math.round(told.wind * 100)}%` : ''}.` : ''}</p></figcaption>
    </figure>

    <div className="play">
      <div className="row">{current && <Pick label="Piece" value={current.id} options={good.map(p => ({ value: p.id, label: p.title }))} onPick={v => { halt(); setPiece(v) }} />}
        <button className="primary" disabled={!ready || !current} aria-pressed={playing === 'piece'} onClick={() => void hear('piece', p => p.play(current!, own))}>{playing === 'piece' ? 'Stop' : 'Play'}</button></div>
      <div className="row"><Pick label="Where you listen" value={seat} options={(Object.keys(SEATS) as Seat[]).map(v => ({ value: v, label: SEATS[v] }))} onPick={setSeat} />
        <label><Switch checked={own} onCheckedChange={v => { halt(); setOwn(v) }} />My stops</label></div>
      {current && <p>{current.by}, {current.year}. {current.text}</p>}
      {fetched < 1 && <p role="status">Fetching the pipes, {Math.round(fetched * 100)}%</p>}{trouble && <p role="alert">{trouble}</p>}
    </div>
    <div style={{ display: 'grid' }} onClickCapture={() => { if (playing) halt() }}>{guide}</div>
    <button className="draft" onClick={() => { halt(); setDrafting(true) }}><b>Open the drawing office</b><small>Scales, mixtures, tuning, wind, chests, drawings and pipe lists</small></button>
    {drafting && <Suspense fallback={null}><Office o={o} l={l} look={look} picked={chosen ? `${chosen.d.id}/${chosen.s.id}` : ''} note={note} onPick={setPicked} onNote={setNote} edit={n => choose(n, { ...drawn, stops: drawn.stops.filter(id => n.divisions.some(d => d.stops.some(s => s.id === id))), couplers: drawn.couplers.filter(i => i < n.couplers.length) })} put={onChange} mark={() => setPast(p => [...p.slice(-19), o])}
      undo={past.length ? undo : undefined} lit={d => new Set((told?.keys ?? []).filter(k => k.startsWith(`${d}:`)).map(k => Number(k.split(':')[1])))} playing={!!playing} ready={ready && !!current} onPlay={() => (playing ? halt() : void hear('piece', p => p.play(current!, own)))} perform={acts => { void hear('try', p => p.perform(acts)) }} trouble={trouble}
      key_={office} space={air} seat={seat} setSeat={setSeat} far={far} drawn={drawn.stops} onClose={() => { halt(); setDrafting(false) }} /></Suspense>}
    <div className="acts">{onSee && <button onClick={onSee}>See it in the church</button>}<button onClick={() => file.current?.click()} disabled={!ready} aria-pressed={playing === 'file'}>Play a MIDI file</button><button onClick={() => void plug()} disabled={!ready} aria-pressed={!!plugged}>MIDI keyboard</button><button className="undo" onClick={undo} disabled={!past.length}>Undo</button>
      <input ref={file} type="file" accept=".mid,.midi,audio/midi" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f && f.size < 4e6) void hear('file', async p => { const { acts } = midiActs(await f.arrayBuffer(), o); await p.perform(acts) }) }} /></div>
    {plugged && <p role="status">{plugged.length ? `Listening to ${plugged.join(', ')}. Channel 1 plays the keyboard chosen under Stops.` : 'No keyboard is plugged in yet.'}</p>}

    {bad.map(f => <div className="check" key={f.id} data-status={f.status}><b><i data-status={f.status} />{f.label}: {WORD[f.status].toLowerCase()}</b><p>{f.text}</p>{f.fixes.length > 0 && <div>{f.fixes.map(x => <button key={x.say} onClick={() => choose(x.organ)}>{x.say}</button>)}</div>}</div>)}

    <SegmentedControl value={tab} onValueChange={v => v && setTab(v as Tab)} aria-label="Part of the organ"><SegmentedControlIndicator />{TABS.map(t => <SegmentedControlItem key={t.id} value={t.id}>{t.name}</SegmentedControlItem>)}</SegmentedControl>

    {tab === 'begin' && <><p className="intro">Six organs that are on record. Each is fitted to this church, and every part of it can be changed. Where the sources are silent, pitch, wind and scales are our choice.</p><Styles church={church} now={o.named ? null : o.style} onPick={begin} /></>}

    {tab === 'stops' && <>
      <p className="intro">Click a stop to draw it, even while a piece is playing with your stops. Its name opens it under Pipes.</p>
      <div className="blends" role="group" aria-label="Registrations">{(Object.keys(BLENDS) as Exclude<Blend, 'none'>[]).map(b => <button key={b} title={BLENDS[b].about} onClick={() => { if (!own) halt(); setDrawn(whole(o, b)) }}>{BLENDS[b].name}</button>)}<button onClick={() => setDrawn({ stops: [], couplers: [], tremble: [] })}>None</button></div>
      {o.divisions.map(d => <div className="division" key={d.id} data-hand={d.id === division.id}>
        <h3><button aria-pressed={d.id === division.id} onClick={() => setHand(d.id)} title="Play this keyboard below">{d.name}</button><small>{noteName(d.from)} to {noteName(d.to)}{d.boxed ? ', in a box with shutters' : ''}</small></h3>
        <div className="knobs">{d.stops.map(s => <span key={s.id} data-family={KINDS[s.kind].family}><button className="knob" aria-pressed={shown.stops.has(s.id)} onClick={() => toggle(s.id)} aria-label={`Draw ${stopName(s)}`}><em>{COMPOUND.includes(s.kind) ? stopName(s).split(' ').at(-1) : feetName(s.feet)}</em></button><button className="name" onClick={() => { setPicked(`${d.id}/${s.id}`); setNote(n => Math.min(d.to, Math.max(d.from, n))); setTab('voice') }}>{s.name}</button></span>)}
          <Adder d={d} onAdd={s => { choose(withDivision(d.id, x => ({ ...x, stops: [...x.stops, s] }))); setDrawn(q => ({ ...q, stops: [...q.stops, s.id] })) }} /></div>
        <div className="row tools">{d.id !== 'pedal' && <label><Switch checked={drawn.tremble.includes(d.id)} onCheckedChange={v => setDrawn(q => ({ ...q, tremble: v ? [...q.tremble, d.id] : q.tremble.filter(x => x !== d.id) }))} />Tremulant</label>}{d.id !== 'pedal' && <label><Switch checked={!!d.boxed} onCheckedChange={v => choose(withDivision(d.id, x => ({ ...x, boxed: v || undefined })))} />Swell box</label>}{d.boxed && <label>Shutters<input type="range" min={0} max={1} step={0.02} value={playing && told ? told.box : box} onChange={e => setBox(Number(e.target.value))} aria-label={`Shutters of the ${d.name}, from shut to open`} /></label>}</div>
      </div>)}
      <div className="couplers" role="group" aria-label="Couplers"><h3>Couplers</h3>{o.divisions.flatMap(a => o.divisions.filter(b => b !== a && b.id !== 'pedal').map(b => { const i = o.couplers.findIndex(c => c.on === a.id && c.adds === b.id && !c.up), on = i >= 0 && shown.couplers.has(i); return <button key={a.id + b.id} aria-pressed={on} title={`Playing the ${a.name} sounds the ${b.name} too`} onClick={() => { if (i >= 0) setDrawn(q => ({ ...q, couplers: on ? q.couplers.filter(x => x !== i) : [...q.couplers, i] })); else { const n = o.couplers.length; choose({ ...o, couplers: [...o.couplers, { on: a.id, adds: b.id }] }); setDrawn(q => ({ ...q, couplers: [...q.couplers, n] })) } }}>{b.name} to {a.name}</button> }))}</div>
      <Divisions o={o} onChange={choose} />
      <div className="desk"><h3>{division.name}</h3><Keys key={division.id} from={division.from} to={division.to} lit={lit} press={k => down(k)} lift={k => up(k)} /></div>
    </>}

    {tab === 'voice' && chosen && <Voicing key={`${chosen.d.id}/${chosen.s.id}/${turn}`} o={o} d={chosen.d} s={chosen.s} note={Math.min(chosen.d.to, Math.max(chosen.s.from ?? chosen.d.from, note))} onNote={setNote} onPick={setPicked}
      onStop={p => onChange(withStop(chosen.d.id, chosen.s.id, p))} onSettle={p => choose(withStop(chosen.d.id, chosen.s.id, p))}
      onRemove={() => { choose(withDivision(chosen.d.id, d => ({ ...d, stops: d.stops.filter(x => x.id !== chosen.s.id) }))); setPicked('') }} canRemove={allStops.length > 1}
      hear={ready ? on => { const k = Math.min(chosen.d.to, Math.max(chosen.s.from ?? chosen.d.from, note)); if (on) { if (playing) halt(); setTrying(true); make()?.draw({ stops: [chosen.s.id], couplers: [], tremble: [] }); down(k, chosen.d.id) } else { up(k, chosen.d.id); setTrying(false); player.current?.draw(drawn) } } : undefined} />}

    {tab === 'wind' && <>
      <Sliders key={`wind-${turn}`} id="wind" values={{ a: o.a, wind: o.wind, bellows: o.bellows, bellowsArea: o.bellowsArea, give: o.give }} onChange={p => onChange({ ...o, ...p })} />
      <DialRoot mode="inline" theme="dark" productionEnabled />
      <About of={['a', 'wind', 'bellowsArea', 'give']} />
      <h3>Tuning</h3><div className="choice" role="group" aria-label="Tuning">{(Object.keys(TEMPERS) as TemperId[]).map(t => <button key={t} className="option" aria-pressed={!o.own && o.temper === t} onClick={() => choose({ ...o, temper: t, own: undefined })}><b>{TEMPERS[t].name}<span>c. {TEMPERS[t].since}</span></b><small>{TEMPERS[t].about}</small></button>)}</div>
      <table><caption>How far each key is from pure, in cents</caption><thead><tr><th>Key</th>{[3, 10, 5, 0, 7, 2, 9, 4].map(k => <th key={k}>{NOTES[k]}</th>)}</tr></thead><tbody><tr><th>Third</th>{[3, 10, 5, 0, 7, 2, 9, 4].map(k => { const v = thirdOff(temperOf(o), k); return <td key={k} data-wide={v > 18}>{Math.round(v) || 0}</td> })}</tr><tr><th>Fifth</th>{[3, 10, 5, 0, 7, 2, 9, 4].map(k => { const v = fifthOff(temperOf(o), k); return <td key={k} data-wide={Math.abs(v) > 7}>{Math.round(v) || 0}</td> })}</tr></tbody></table>
    </>}

    {tab === 'case' && <>
      <Choice label="Where it stands" value={o.place} options={[{ value: 'west', label: 'West gallery', about: 'On a stone gallery over the doors, sounding down the whole nave.' }, { value: 'nest', label: 'Swallow’s nest', about: 'Hung on the wall of the nave, near the singers.' }, { value: 'choir', label: 'In the choir', about: 'Under an arch beside the stalls.' }]} onPick={place => choose(settle({ ...o, place, case: { ...o.case, back: place === 'west' && o.case.back } }, church))} />
      <Choice label="Towers" value={String(o.case.towers)} options={[3, 5, 7].map(v => ({ value: String(v), label: String(v) }))} onPick={v => choose({ ...o, case: { ...o.case, towers: Number(v) as 3 | 5 | 7 } })} />
      <Choice label="Middle tower" value={o.case.middle} options={[{ value: 'high', label: 'Tallest' }, { value: 'low', label: 'Lowest, to open the rose' }]} onPick={middle => choose({ ...o, case: { ...o.case, middle } })} />
      <Choice label="Crown" value={o.case.crown} options={[{ value: 'pinnacles', label: 'Pinnacles' }, { value: 'pediment', label: 'Urns and scrolls' }, { value: 'lantern', label: 'Small domes' }]} onPick={crown => choose({ ...o, case: { ...o.case, crown } })} />
      <Sliders key={`case-${turn}`} id="case" values={{ front: o.case.front, gilding: o.case.gilding, carving: o.case.carving }} onChange={p => onChange({ ...o, case: { ...o.case, ...p } })} />
      <DialRoot mode="inline" theme="dark" productionEnabled />
      <About of={['front']} />
      <div className="row tools"><label><Switch checked={o.case.wings} onCheckedChange={wings => choose({ ...o, case: { ...o.case, wings } })} />Painted shutters</label>{o.place === 'west' && <label><Switch checked={o.case.back} onCheckedChange={back => choose({ ...o, case: { ...o.case, back } })} />Case behind the player</label>}</div>
    </>}

    {fine.length > 0 && <details><summary>{bad.length ? `${fine.length} other checks are good` : `All ${fine.length} checks are good`}</summary>{fine.map(f => <p key={f.id}><b><i data-status="stands" />{f.label}</b> {f.text}</p>)}</details>}
    <details><summary>Where the sound comes from</summary><p>Every pipe is a recording of a real one, from two Swedish organs recorded by Lars Palo and others: the baroque-style organ of Norrfjärden church, and the Studio Acusticum organ in Piteå. Your scales, voicing, wind and tuning then bend each pipe as the published rules of organ building say they would. It is played through the echo of this church.</p><p>Widths follow the <a href="https://en.wikipedia.org/wiki/Organ_flue_pipe_scaling" target="_blank" rel="noreferrer">Normalmensur</a>. Voicing follows Ising’s number as explained by <a href="https://www.thediapason.com/content/art-voicing-part-1" target="_blank" rel="noreferrer">Michael McNeil</a>.</p>{current && <p>Edition played: {current.edition}. {current.licence}.{current.source && <> <a href={current.source} target="_blank" rel="noreferrer">Source</a></>}</p>}</details>
    <p className="limits">Sizes, weights and wind are a guide for design. An organ builder would go on from here.</p>
  </section>
}

function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: { value: T; label: string; about?: string }[]; onPick: (v: T) => void }) {
  return <div className="choice" role="group" aria-label={label}><h3>{label}</h3><div className={options.some(o => o.about) ? 'tall' : 'wide'}>{options.map(o => <button key={o.value} className="option" aria-pressed={o.value === value} onClick={() => onPick(o.value)}><b>{o.label}</b>{o.about && <small>{o.about}</small>}</button>)}</div></div>
}

const GROUPS = (Object.keys(FAMILIES) as Family[]).map(f => ({ f, kinds: (Object.keys(KINDS) as KindId[]).filter(k => KINDS[k].family === f) }))
function Adder({ d, onAdd }: { d: Division; onAdd: (s: Stop) => void }) {
  const [open, setOpen] = useState(false), [kind, setKind] = useState<KindId | null>(null)
  if (!open) return <button className="add" onClick={() => setOpen(true)} aria-label={`Add a stop to the ${d.name}`}>Add a stop</button>
  const feet = kind ? KINDS[kind].feet : [], done = () => { setOpen(false); setKind(null) }
  return <div className="adder">
    {!kind ? GROUPS.map(g => <div key={g.f}><h4>{FAMILIES[g.f]}</h4>{g.kinds.map(k => <button key={k} title={KINDS[k].about} onClick={() => setKind(k)}>{KINDS[k].name}</button>)}</div>)
      : <><p><b>{KINDS[kind].name}, from about {KINDS[kind].since}.</b> {KINDS[kind].about}</p><div>{feet.map(f => <button key={f} onClick={() => { onAdd(newStop(kind, f, undefined, { ...(kind === 'cornet' ? { ranks: 5, from: 60 } : COMPOUND.includes(kind) ? { ranks: kind === 'sesquialtera' ? 2 : kind === 'blockwerk' ? 12 : 4 } : {}), id: `${kind}-${crypto.randomUUID().slice(0, 6)}` })); done() }}>{feetName(f)}</button>)}</div></>}
    <button onClick={() => (kind ? setKind(null) : done())}>{kind ? 'Back' : 'Close'}</button>
  </div>
}

const MORE: { id: DivisionId; name: string; from: number; to: number; about: string }[] = [
  { id: 'great', name: 'Great', from: 36, to: 84, about: 'the chief keyboard' }, { id: 'back', name: 'Positive', from: 36, to: 84, about: 'behind the player' }, { id: 'upper', name: 'Upper work', from: 36, to: 84, about: 'high in the case' }, { id: 'breast', name: 'Breast work', from: 36, to: 84, about: 'just above the desk' },
  { id: 'swell', name: 'Swell', from: 36, to: 91, about: 'behind shutters' }, { id: 'echo', name: 'Echo', from: 55, to: 86, about: 'for solos' }, { id: 'pedal', name: 'Pedal', from: 36, to: 62, about: 'for the feet' },
]
function Divisions({ o, onChange }: { o: OrganDesign; onChange: (o: OrganDesign) => void }) {
  const free = MORE.filter(m => !o.divisions.some(d => d.id === m.id)), has = o.divisions
  return <details><summary>Add or take away a keyboard</summary><div className="blends">{free.map(m => <button key={m.id} title={m.about} onClick={() => { const { about: _, ...d } = m, made: Division = { ...d, stops: [m.id === 'pedal' ? newStop('bourdon', 16) : newStop('principal', 8)], ...(m.id === 'swell' ? { boxed: true } : {}) }, at = has.findIndex(x => x.id === 'pedal'); onChange({ ...o, divisions: m.id === 'pedal' || at < 0 ? [...has, made] : [...has.slice(0, at), made, ...has.slice(at)] }) }}>Add a {m.name.toLowerCase()}</button>)}
    {has.length > 1 && has.map(d => <button key={d.id} onClick={() => { const keep = o.couplers.filter(c => c.on !== d.id && c.adds !== d.id); onChange({ ...o, divisions: has.filter(x => x !== d), couplers: keep }) }}>Take away the {d.name}</button>)}</div></details>
}

function Voicing({ o, d, s, note, onNote, onPick, onStop, onSettle, onRemove, canRemove, hear }: { o: OrganDesign; d: Division; s: Stop; note: number; onNote: (n: number) => void; onPick: (id: string) => void; onStop: (p: Partial<Stop>) => void; onSettle: (p: Partial<Stop>) => void; onRemove: () => void; canRemove: boolean; hear?: (on: boolean) => void }) {
  const k = KINDS[s.kind] as Kind, set = settings(s), many = COMPOUND.includes(s.kind), sum = useMemo(() => sheet(o, d, s), [o, d, s]), ranks = pipesOf(d, s, note), feet = ranks[0]?.feet ?? s.feet
  const values: Partial<Record<Measure, number>> = { scale: set.scale, ...(k.family === 'reed' ? {} : { voice: set.voice }), loud: s.loud ?? 0, ...(many ? { ranks: s.ranks ?? 1 } : {}), ...(s.kind === 'mixture' || s.kind === 'cymbale' ? { every: s.every ?? (s.kind === 'cymbale' ? 6 : 12) } : {}) }
  const breaks = many && s.kind !== 'cornet' ? Array.from({ length: d.to - d.from + 1 }, (_, i) => d.from + i).filter((q, i, a) => i === 0 || JSON.stringify(pipesOf(d, s, q)) !== JSON.stringify(pipesOf(d, s, a[i - 1]))) : []
  const items = o.divisions.flatMap(q => q.stops.map(x => ({ value: `${q.id}/${x.id}`, label: `${q.name}: ${stopName(x)}` })))
  return <>
    <Pick label="Stop" value={`${d.id}/${s.id}`} options={items} onPick={onPick} />
    <p className="intro">{k.about}</p>
    <PipeSheet o={o} stop={s} hz={rankHz(o, note, feet)} at={note} wind={windOf(o, d)} />
    <div className="row tools"><label className="note">Key {noteName(note)}<input type="range" min={Math.max(d.from, s.from ?? 0)} max={d.to} value={note} onChange={e => onNote(Number(e.target.value))} aria-label="Key" /></label>
      {hear && <button className="primary" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hear(true) }} onPointerUp={() => hear(false)} onPointerCancel={() => hear(false)} onKeyDown={e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) hear(true) }} onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') hear(false) }}>Hold to hear</button>}</div>
    {many && ranks.length > 0 && <p>On this key: {ranks.map(r => `${r.count > 1 ? `${r.count} × ` : ''}${feetName(r.feet)}`).join(', ')}.</p>}
    <Sliders key={s.id} id={`voice-${d.id}-${s.id}`} values={values} onChange={onStop} />
    <DialRoot mode="inline" theme="dark" productionEnabled />
    <About of={Object.keys(values) as Measure[]} />
    <ScaleChart o={o} stop={s} from={d.from} to={d.to} at={note} />{k.family !== 'reed' && <p className="key"><i className="mine" /> this stop <i className="norm" /> Normalmensur</p>}
    {breaks.length > 1 && <table><caption>Composition, and where it breaks back</caption><tbody>{breaks.slice(0, 14).map(q => <tr key={q}><th>{noteName(q)}</th><td>{pipesOf(d, s, q).map(r => `${r.count > 1 ? `${r.count}×` : ''}${feetName(r.feet)}`).join('  ')}</td></tr>)}</tbody></table>}
    <p>{sum.pipes} pipes, {tonnes(sum.mass)} of {k.tin === null ? 'wood' : 'metal'}{sum.longest ? `, the longest ${(sum.longest.length + sum.longest.foot).toFixed(2)} m with its foot` : ''}.</p>
    <div className="row tools"><label className="note">Name<input type="text" maxLength={40} defaultValue={s.name} onBlur={e => { const name = e.target.value.trim(); if (name && name !== s.name) onSettle({ name }) }} /></label>{k.feet.length > 1 && <Pick label="Length" value={String(s.feet)} options={[...new Set([...k.feet, s.feet])].map(f => ({ value: String(f), label: feetName(f) }))} onPick={f => onSettle({ feet: Number(f) })} />}</div>
    <div className="row tools"><button onClick={() => onSettle({ scale: undefined, voice: undefined, loud: undefined, curve: undefined, mouth: undefined })}>As is usual for its kind</button><button onClick={onRemove} disabled={!canRemove}>Take it out</button></div>
  </>
}
