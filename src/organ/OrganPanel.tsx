import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { Button, Chips, Dials, DialSheet, Disclosure, Facts, Heading, Hint, IconButton, Menu, Notice, OptionCard, Panel, Pick, Popover, Row, Segmented, Slider, SwitchRow, TextField } from '../ui/kit'
import { DEFAULT_SPACE, type Sound, type SpaceAt } from '../sound'
import { checkOrgan } from './check'
import { clampOrgan, pipesOf, RANGE, stop as newStop, STYLES, temperOf, windOf, type Division, type DivisionId, type Measure, type OrganDesign, type StyleId } from './design'
import { Elevation, PipeSheet, ScaleChart } from './Drawing'
import { settle } from './layout'
import { placeIn, SEATS, standAt, type Seat } from './listen'
import { midiActs, plugIn } from './midi'
import './organ.css'
import { Keys, NOTES, noteName, tonnes } from './parts'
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
const TABS: { value: Tab; label: string }[] = [{ value: 'begin', label: 'Begin' }, { value: 'stops', label: 'Stops' }, { value: 'voice', label: 'Pipes' }, { value: 'wind', label: 'Wind' }, { value: 'case', label: 'Case' }]
const FAMILIES: Record<Family, string> = { principal: 'Principals', flute: 'Flutes', string: 'Strings', reed: 'Reeds', mixture: 'Several ranks' }
/** What each slider is called, and what it does. */
const DIAL: Partial<Record<Measure, { label: string; about: string }>> = {
  a: { label: 'Pitch in hertz', about: 'The note A. Old organs stood anywhere from a tone below today’s 440 to nearly a third above it. A higher pitch makes shorter pipes.' },
  wind: { label: 'Wind pressure in mm', about: 'More is louder and keener. Italians kept near 50, and French reeds want 100 and over.' },
  bellows: { label: 'Number of bellows', about: '' },
  bellowsArea: { label: 'Size of each in m²', about: 'Wedges of oak and leather, trodden by hand.' },
  give: { label: 'Give of the wind', about: 'At 0 the wind is steady as a wall. Higher, it breathes: great chords sag and come back, and the pitch leans with them.' },
  front: { label: 'Longest front pipe in feet', about: 'Its speaking length. The case grows round it.' },
  gilding: { label: 'Gilding', about: '' }, carving: { label: 'Carving', about: '' },
  scale: { label: 'Width in half tones', about: 'Wider is rounder and fuller, narrower is keener. Each half tone is about half a decibel.' },
  voice: { label: 'Voicing', about: 'Ising’s number. Near 1 the mouth is cut high and the pipe is smooth. At 2 it speaks quickest. Near 3 it is about to jump to its octave.' },
  loud: { label: 'Loudness in decibels', about: 'How far the voicer opens the toe.' },
  ranks: { label: 'Ranks', about: '' }, every: { label: 'Keys between breaks', about: 'After so many keys the mixture falls back to longer pipes, because still shorter ones could not be made or heard.' },
}

type Values = Partial<Record<Measure, number>>
function Sliders({ id, name, values, onChange }: { id: string; name: string; values: Values; onChange: (p: Values) => void }) {
  const keys = Object.keys(values) as Measure[], about = keys.filter(k => DIAL[k]!.about).map(k => `${DIAL[k]!.label}: ${DIAL[k]!.about}`).join(' ')
  return <><Heading hint={about}>{name}</Heading><Dials section={{ id: `organ-${id}`, name, controls: keys.map(k => ({ key: k, label: DIAL[k]!.label, kind: k === 'bellows' || k === 'ranks' || k === 'every' ? 'count' : 'number', range: RANGE[k] })) }} design={values} onChange={p => onChange(Object.fromEntries((Object.entries(p) as [Measure, number][]).map(([k, v]) => [k, clampOrgan(k, v)])))} /><DialSheet /></>
}

export interface OrganPanelProps { value: OrganDesign | null; church: BayDesign; /** How many sing in the nave, where the seating has been laid out. */ souls?: number; onChange: (o: OrganDesign | null) => void; sound: Sound | null; space: () => SpaceAt | null; onSee?: () => void }

/** Everything about the organ: stops to draw, pipes to scale and voice, wind, pitch and case, all heard in the church as it stands. */
export function OrganPanel({ value, church, souls, onChange, sound, space, onSee }: OrganPanelProps) {
  const [guided, setGuided] = useState(false), [draft, setDraft] = useState(false), [round, setRound] = useState(0), [was, setWas] = useState<OrganDesign | null>(null)
  const open = (halt?: () => void) => <Button onClick={() => { halt?.(); setGuided(true) }}>Guide</Button>
  const guide = guided && <Suspense fallback={null}><Guide church={church} souls={souls} sound={sound} space={space} canSee={!!onSee} onClose={() => setGuided(false)} onTake={(o, then) => { setWas(value); onChange(o); setRound(r => r + 1); setGuided(false); setDraft(then === 'office'); if (then === 'see') onSee?.() }} /></Suspense>
  if (!value) return <>{guide}<Panel name="organ" title="Organ" about="Begin with one that is on record, or let the guide lead you."><div className="acts"><Button variant="primary" onClick={() => setGuided(true)}>New to organs? Begin here</Button></div><Heading>Organs on record</Heading><Styles church={church} now={null} onPick={onChange} /></Panel></>
  return <>{guide}<Workshop key={round} value={value} church={church} onChange={onChange} sound={sound} space={space} onSee={onSee} guide={open} draft={draft} was={was} /></>
}

function Styles({ church, now, onPick }: { church: BayDesign; now: StyleId | null; onPick: (o: OrganDesign) => void }) {
  const all = (Object.keys(STYLES) as StyleId[]).map(id => ({ id, ...STYLES[id] }))
  return <><div className="styles" role="group" aria-label="Begin from">{all.map(s => <OptionCard key={s.id} title={s.name} note={`${s.place}, ${s.year}`} aria-pressed={now === s.id} onClick={() => onPick(settle(s.build(), church))} tool={<Hint about={s.name}>{s.text}</Hint>} />)}</div>
    <Disclosure label="Sources"><p>Each is fitted to this church. Where the sources are silent, pitch, wind and scales are our choice.</p>{all.map(s => <p key={s.id}><a href={s.source.url} target="_blank" rel="noreferrer">{s.name}</a>. {s.source.text}</p>)}</Disclosure></>
}

function Workshop({ value: o, church, onChange, sound, space, onSee, guide, draft, was }: OrganPanelProps & { was: OrganDesign | null; value: OrganDesign; guide: (halt?: () => void) => ReactNode; draft: boolean }) {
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
  const ready = !!sound, pairs = o.divisions.flatMap(a => o.divisions.filter(b => b !== a && b.id !== 'pedal').map(b => [a, b] as const))

  return <>
    {drafting && <Suspense fallback={null}><Office o={o} l={l} look={look} picked={chosen ? `${chosen.d.id}/${chosen.s.id}` : ''} note={note} onPick={setPicked} onNote={setNote} edit={n => choose(n, { ...drawn, stops: drawn.stops.filter(id => n.divisions.some(d => d.stops.some(s => s.id === id))), couplers: drawn.couplers.filter(i => i < n.couplers.length) })} put={onChange} mark={() => setPast(p => [...p.slice(-19), o])}
      undo={past.length ? undo : undefined} lit={d => new Set((told?.keys ?? []).filter(k => k.startsWith(`${d}:`)).map(k => Number(k.split(':')[1])))} playing={!!playing} ready={ready && !!current} onPlay={() => (playing ? halt() : void hear('piece', p => p.play(current!, own)))} perform={acts => { void hear('try', p => p.perform(acts)) }} trouble={trouble}
      key_={office} space={air} seat={seat} setSeat={setSeat} far={far} drawn={drawn.stops} onClose={() => { halt(); setDrafting(false) }} /></Suspense>}
  <Panel name="organ" title="Organ" about="Sizes, weights and wind are a guide for design. An organ builder would go on from here."
    tools={<><IconButton icon="undo" label="Undo" onClick={undo} disabled={!past.length} /><Menu label="More" items={[...(onSee ? [{ id: 'see', label: 'See it in the church', act: onSee }] : []), { id: 'file', label: 'Play a MIDI file', disabled: !ready, act: () => file.current?.click() }, { id: 'midi', label: plugged ? 'Let go of the MIDI keyboard' : 'Use a MIDI keyboard', disabled: !ready, act: () => void plug() }, { id: 'out', label: 'Take the organ out', act: () => { halt(); choose(o); onChange(null) } }]} /></>}>
    <figure className="view">
      <Elevation o={o} l={l} label={`The organ from the nave: ${o.case.towers} towers, the longest pipe ${o.case.front} feet`} />
      <figcaption><b>{look.sum.count} {look.sum.count === 1 ? 'stop' : 'stops'}, {look.sum.pipes.toLocaleString('en')} pipes</b><span>{told && told.pipes > 0 ? `${told.pipes} sounding${told.wind > 0.03 ? `, wind down ${Math.round(told.wind * 100)}%` : ''}` : `${l.main.crowned.toFixed(1)} m high, ${tonnes(look.weight)}`}</span></figcaption>
    </figure>
    <div className="acts">{guide(() => { if (playing) halt() })}<Button onClick={() => { halt(); setDrafting(true) }}>Drawing office</Button></div>

    {current && <Row label="Piece" hint={`${current.by}, ${current.year}. ${current.text}`}><div className="play"><Pick label="Piece" value={current.id} options={good.map(p => ({ value: p.id, label: p.title }))} onChange={v => { halt(); setPiece(v) }} /><Button variant="primary" icon={playing ? 'stop' : 'play'} disabled={!ready} onClick={() => (playing ? halt() : void hear('piece', p => p.play(current, own)))}>{playing ? 'Stop' : 'Play'}</Button></div></Row>}
    <Row label="Listen from"><Pick label="Listen from" value={seat} options={(Object.keys(SEATS) as Seat[]).map(v => ({ value: v, label: SEATS[v] }))} onChange={setSeat} /></Row>
    <SwitchRow label="Play with my stops" hint="Uses the stops you have drawn, not those written for the piece." checked={own} onChange={v => { halt(); setOwn(v) }} />
    {fetched < 1 && <p role="status">Fetching the pipes, {Math.round(fetched * 100)}%</p>}{trouble && <Notice>{trouble}</Notice>}{plugged && <p role="status">{plugged.length ? `Listening to ${plugged.join(', ')}. Channel 1 plays the ${division.name}.` : 'No keyboard is plugged in yet.'}</p>}
    <input ref={file} type="file" accept=".mid,.midi,audio/midi" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f && f.size < 4e6) void hear('file', async p => { const { acts } = midiActs(await f.arrayBuffer(), o); await p.perform(acts) }) }} />

    {bad.map(f => <Notice key={f.id} state={f.status} title={f.label} actions={f.fixes.length > 0 && f.fixes.map(x => <Button key={x.say} onClick={() => choose(x.organ)}>{x.say}</Button>)}>{f.text}</Notice>)}
    <Segmented label="Part of the organ" value={tab} options={TABS} onChange={setTab} />

    {tab === 'begin' && <Styles church={church} now={o.named ? null : o.style} onPick={begin} />}

    {tab === 'stops' && <>
      <Row label="Draw" hint="Ready mixtures of stops. Press a knob to draw or put away one stop, and its name to shape its pipes."><Chips label="Registrations" value={null} options={[...(Object.keys(BLENDS) as Exclude<Blend, 'none'>[]).map(b => ({ value: b as Blend, label: BLENDS[b].name, title: BLENDS[b].about })), { value: 'none', label: 'None' }]} onChange={b => { if (b === 'none') setDrawn({ stops: [], couplers: [], tremble: [] }); else { if (!own) halt(); setDrawn(whole(o, b)) } }} /></Row>
      {o.divisions.map(d => <div className="division" key={d.id} data-hand={d.id === division.id}>
        <div className="head"><Button variant="ghost" aria-pressed={d.id === division.id} onClick={() => setHand(d.id)} title="Play this keyboard below">{d.name}</Button><Popover label="Options">
          <Facts items={[['Keys', `${noteName(d.from)} to ${noteName(d.to)}`]]} />
          {d.id !== 'pedal' && <><SwitchRow label="Tremulant" checked={drawn.tremble.includes(d.id)} onChange={v => setDrawn(q => ({ ...q, tremble: v ? [...q.tremble, d.id] : q.tremble.filter(x => x !== d.id) }))} /><SwitchRow label="Swell box" hint="Closes the pipes in behind shutters that open and shut." checked={!!d.boxed} onChange={v => choose(withDivision(d.id, x => ({ ...x, boxed: v || undefined })))} /></>}
          {o.divisions.length > 1 && <Button onClick={() => choose({ ...o, divisions: o.divisions.filter(x => x !== d), couplers: o.couplers.filter(c => c.on !== d.id && c.adds !== d.id) }, whole({ ...o, divisions: o.divisions.filter(x => x !== d), couplers: o.couplers.filter(c => c.on !== d.id && c.adds !== d.id) }, 'plenum'))}>Take this keyboard away</Button>}
        </Popover></div>
        <div className="knobs">{d.stops.map(s => <span key={s.id} data-family={KINDS[s.kind].family}><button className="knob" aria-pressed={shown.stops.has(s.id)} onClick={() => toggle(s.id)} aria-label={`Draw ${stopName(s)}`}><em>{COMPOUND.includes(s.kind) ? stopName(s).split(' ').at(-1) : feetName(s.feet)}</em></button><button className="name" onClick={() => { setPicked(`${d.id}/${s.id}`); setNote(n => Math.min(d.to, Math.max(d.from, n))); setTab('voice') }}>{s.name}</button></span>)}</div>
        {d.boxed && <Slider label="Shutters" min={0} max={1} step={0.02} value={playing && told ? told.box : box} onChange={setBox} />}
        <Pick label={`Add a stop to the ${d.name}`} placeholder="Add a stop" value={null} options={ADD} onChange={kind => { const s = fresh(kind); choose(withDivision(d.id, x => ({ ...x, stops: [...x.stops, s] }))); setDrawn(q => ({ ...q, stops: [...q.stops, s.id] })) }} />
      </div>)}
      <Row label="Couplers" hint="A coupler lets one keyboard sound another as well."><Chips label="Couplers" value={null} options={pairs.map(([a, b]) => ({ value: `${a.id}/${b.id}`, label: `${b.name} to ${a.name}` }))} act={v => { const [a, b] = v.split('/') as [DivisionId, DivisionId], i = o.couplers.findIndex(c => c.on === a && c.adds === b && !c.up), on = i >= 0 && shown.couplers.has(i); return { 'aria-pressed': on, onClick: () => { if (i >= 0) setDrawn(q => ({ ...q, couplers: on ? q.couplers.filter(x => x !== i) : [...q.couplers, i] })); else { const n = o.couplers.length; choose({ ...o, couplers: [...o.couplers, { on: a, adds: b }] }); setDrawn(q => ({ ...q, couplers: [...q.couplers, n] })) } } } }} /></Row>
      <AddKeyboard o={o} onChange={choose} />
      <div className="desk"><small>{division.name}</small><Keys key={division.id} from={division.from} to={division.to} lit={lit} press={k => down(k)} lift={k => up(k)} /></div>
    </>}

    {tab === 'voice' && chosen && <Voicing key={`${chosen.d.id}/${chosen.s.id}/${turn}`} o={o} d={chosen.d} s={chosen.s} note={Math.min(chosen.d.to, Math.max(chosen.s.from ?? chosen.d.from, note))} onNote={setNote} onPick={setPicked}
      onStop={p => onChange(withStop(chosen.d.id, chosen.s.id, p))} onSettle={p => choose(withStop(chosen.d.id, chosen.s.id, p))}
      onRemove={() => { choose(withDivision(chosen.d.id, d => ({ ...d, stops: d.stops.filter(x => x.id !== chosen.s.id) }))); setPicked('') }} canRemove={allStops.length > 1}
      hear={ready ? on => { const k = Math.min(chosen.d.to, Math.max(chosen.s.from ?? chosen.d.from, note)); if (on) { if (playing) halt(); setTrying(true); make()?.draw({ stops: [chosen.s.id], couplers: [], tremble: [] }); down(k, chosen.d.id) } else { up(k, chosen.d.id); setTrying(false); player.current?.draw(drawn) } } : undefined} />}

    {tab === 'wind' && <>
      <Sliders key={`wind-${turn}`} id="wind" name="Wind and pitch" values={{ a: o.a, wind: o.wind, bellows: o.bellows, bellowsArea: o.bellowsArea, give: o.give }} onChange={p => onChange({ ...o, ...p })} />
      <Row label="Tuning" hint={o.own ? undefined : TEMPERS[o.temper].about}><Pick label="Tuning" value={o.own ? null : o.temper} placeholder={o.own?.name} options={(Object.keys(TEMPERS) as TemperId[]).map(t => ({ value: t, label: TEMPERS[t].name, note: `about ${TEMPERS[t].since}` }))} onChange={t => choose({ ...o, temper: t, own: undefined })} /></Row>
      <Disclosure label="How pure each key is"><table><caption>Cents from pure</caption><thead><tr><th>Key</th>{NEAR.map(k => <th key={k}>{NOTES[k]}</th>)}</tr></thead><tbody><tr><th>Third</th>{NEAR.map(k => { const v = thirdOff(temperOf(o), k); return <td key={k} data-wide={v > 18}>{Math.round(v) || 0}</td> })}</tr><tr><th>Fifth</th>{NEAR.map(k => { const v = fifthOff(temperOf(o), k); return <td key={k} data-wide={Math.abs(v) > 7}>{Math.round(v) || 0}</td> })}</tr></tbody></table></Disclosure>
    </>}

    {tab === 'case' && <>
      <Row label="Where it stands" hint={PLACES[o.place].about}><Segmented label="Where it stands" value={o.place} options={(Object.keys(PLACES) as OrganDesign['place'][]).map(value => ({ value, label: PLACES[value].label }))} onChange={place => choose(settle({ ...o, place, case: { ...o.case, back: place === 'west' && o.case.back } }, church))} /></Row>
      <Row label="Towers"><Segmented label="Towers" value={String(o.case.towers)} options={['3', '5', '7'].map(v => ({ value: v, label: v }))} onChange={v => choose({ ...o, case: { ...o.case, towers: Number(v) as 3 | 5 | 7 } })} /></Row>
      <Row label="Middle tower" hint="A low one opens the rose window behind."><Segmented label="Middle tower" value={o.case.middle} options={[{ value: 'high', label: 'Tallest' }, { value: 'low', label: 'Lowest' }]} onChange={middle => choose({ ...o, case: { ...o.case, middle } })} /></Row>
      <Row label="Crown"><Segmented label="Crown" value={o.case.crown} options={[{ value: 'pinnacles', label: 'Pinnacles' }, { value: 'pediment', label: 'Urns' }, { value: 'lantern', label: 'Domes' }]} onChange={crown => choose({ ...o, case: { ...o.case, crown } })} /></Row>
      <Sliders key={`case-${turn}`} id="case" name="Size and ornament" values={{ front: o.case.front, gilding: o.case.gilding, carving: o.case.carving }} onChange={p => onChange({ ...o, case: { ...o.case, ...p } })} />
      <SwitchRow label="Painted shutters" checked={o.case.wings} onChange={wings => choose({ ...o, case: { ...o.case, wings } })} />{o.place === 'west' && <SwitchRow label="Case behind the player" checked={o.case.back} onChange={back => choose({ ...o, case: { ...o.case, back } })} />}
    </>}

    {fine.length > 0 && <Disclosure label="Checks" count={fine.length}>{fine.map(f => <p key={f.id}><b>{f.label}</b> {f.text}</p>)}</Disclosure>}
    <Disclosure label="Where the sound comes from"><p>Every pipe is a recording of a real one, from two Swedish organs recorded by Lars Palo and others: the baroque-style organ of Norrfjärden church, and the Studio Acusticum organ in Piteå. Your scales, voicing, wind and tuning then bend each pipe as the published rules of organ building say they would. It is played through the echo of this church.</p><p>Widths follow the <a href="https://en.wikipedia.org/wiki/Organ_flue_pipe_scaling" target="_blank" rel="noreferrer">Normalmensur</a>. Voicing follows Ising’s number as explained by <a href="https://www.thediapason.com/content/art-voicing-part-1" target="_blank" rel="noreferrer">Michael McNeil</a>.</p>{current && <p>Edition played: {current.edition}. {current.licence}.{current.source && <> <a href={current.source} target="_blank" rel="noreferrer">Source</a></>}</p>}</Disclosure>
  </Panel></>
}

const NEAR = [3, 10, 5, 0, 7, 2, 9, 4]
const PLACES: Record<OrganDesign['place'], { label: string; about: string }> = { west: { label: 'West gallery', about: 'Over the doors, sounding down the whole nave.' }, nest: { label: 'Nave wall', about: 'A swallow’s nest, hung near the singers.' }, choir: { label: 'Choir', about: 'Under an arch beside the stalls.' } }
const ADD = (Object.keys(FAMILIES) as Family[]).flatMap(f => (Object.keys(KINDS) as KindId[]).filter(k => KINDS[k].family === f).map(k => ({ value: k, label: KINDS[k].name, group: FAMILIES[f] })))
/** A new stop at the length most usual for its kind. */
const fresh = (kind: KindId) => { const feet: readonly number[] = KINDS[kind].feet; return newStop(kind, feet.includes(8) ? 8 : feet[0], undefined, { ...(kind === 'cornet' ? { ranks: 5, from: 60 } : COMPOUND.includes(kind) ? { ranks: kind === 'sesquialtera' ? 2 : kind === 'blockwerk' ? 12 : 4 } : {}), id: `${kind}-${crypto.randomUUID().slice(0, 6)}` }) }

const MORE: { id: DivisionId; name: string; from: number; to: number; about: string }[] = [
  { id: 'great', name: 'Great', from: 36, to: 84, about: 'the chief keyboard' }, { id: 'back', name: 'Positive', from: 36, to: 84, about: 'behind the player' }, { id: 'upper', name: 'Upper work', from: 36, to: 84, about: 'high in the case' }, { id: 'breast', name: 'Breast work', from: 36, to: 84, about: 'just above the desk' },
  { id: 'swell', name: 'Swell', from: 36, to: 91, about: 'behind shutters' }, { id: 'echo', name: 'Echo', from: 55, to: 86, about: 'for solos' }, { id: 'pedal', name: 'Pedal', from: 36, to: 62, about: 'for the feet' },
]
function AddKeyboard({ o, onChange }: { o: OrganDesign; onChange: (o: OrganDesign) => void }) {
  const has = o.divisions, free = MORE.filter(m => !has.some(d => d.id === m.id)); if (!free.length) return null
  return <Pick label="Add a keyboard" placeholder="Add a keyboard" value={null} options={free.map(m => ({ value: m.id, label: m.name, note: m.about }))} onChange={id => { const { about: _, ...d } = MORE.find(m => m.id === id)!, made: Division = { ...d, stops: [id === 'pedal' ? newStop('bourdon', 16) : newStop('principal', 8)], ...(id === 'swell' ? { boxed: true } : {}) }, at = has.findIndex(x => x.id === 'pedal'); onChange({ ...o, divisions: id === 'pedal' || at < 0 ? [...has, made] : [...has.slice(0, at), made, ...has.slice(at)] }) }} />
}

function Voicing({ o, d, s, note, onNote, onPick, onStop, onSettle, onRemove, canRemove, hear }: { o: OrganDesign; d: Division; s: Stop; note: number; onNote: (n: number) => void; onPick: (id: string) => void; onStop: (p: Partial<Stop>) => void; onSettle: (p: Partial<Stop>) => void; onRemove: () => void; canRemove: boolean; hear?: (on: boolean) => void }) {
  const k = KINDS[s.kind] as Kind, set = settings(s), many = COMPOUND.includes(s.kind), sum = useMemo(() => sheet(o, d, s), [o, d, s]), ranks = pipesOf(d, s, note), feet = ranks[0]?.feet ?? s.feet
  const values: Values = { scale: set.scale, ...(k.family === 'reed' ? {} : { voice: set.voice }), loud: s.loud ?? 0, ...(many ? { ranks: s.ranks ?? 1 } : {}), ...(s.kind === 'mixture' || s.kind === 'cymbale' ? { every: s.every ?? (s.kind === 'cymbale' ? 6 : 12) } : {}) }
  const breaks = many && s.kind !== 'cornet' ? Array.from({ length: d.to - d.from + 1 }, (_, i) => d.from + i).filter((q, i, a) => i === 0 || JSON.stringify(pipesOf(d, s, q)) !== JSON.stringify(pipesOf(d, s, a[i - 1]))) : []
  const items = o.divisions.flatMap(q => q.stops.map(x => ({ value: `${q.id}/${x.id}`, label: `${q.name}: ${stopName(x)}` })))
  return <>
    <Row label="Stop" hint={k.about}><Pick label="Stop" value={`${d.id}/${s.id}`} options={items} onChange={onPick} /></Row>
    <PipeSheet o={o} stop={s} hz={rankHz(o, note, feet)} at={note} wind={windOf(o, d)} />
    <Slider label="Key" show={noteName(note)} min={Math.max(d.from, s.from ?? 0)} max={d.to} step={1} value={note} onChange={onNote} />
    {hear && <Button icon="play" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hear(true) }} onPointerUp={() => hear(false)} onPointerCancel={() => hear(false)} onKeyDown={e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) hear(true) }} onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') hear(false) }}>Hold to hear</Button>}
    <Sliders key={s.id} id={`voice-${d.id}-${s.id}`} name="Shape and voice" values={values} onChange={onStop} />
    {k.family !== 'reed' && <><Heading hint="Gold is this stop. The dashed line is the Normalmensur, the usual width.">Width over the keys</Heading><ScaleChart o={o} stop={s} from={d.from} to={d.to} at={note} /></>}
    {breaks.length > 1 && <Disclosure label="Ranks on each key"><table><tbody>{breaks.slice(0, 14).map(q => <tr key={q}><th>{noteName(q)}</th><td>{pipesOf(d, s, q).map(r => `${r.count > 1 ? `${r.count}×` : ''}${feetName(r.feet)}`).join('  ')}</td></tr>)}</tbody></table></Disclosure>}
    <Facts items={[['Pipes', sum.pipes], ['Weight', tonnes(sum.mass)], sum.longest && ['Longest pipe', `${(sum.longest.length + sum.longest.foot).toFixed(2)} m`]]} />
    <TextField label="Name" maxLength={40} value={s.name} onCommit={name => { if (name) onSettle({ name }) }} />{k.feet.length > 1 && <Row label="Length"><Pick label="Length" value={String(s.feet)} options={[...new Set([...k.feet, s.feet])].map(f => ({ value: String(f), label: feetName(f) }))} onChange={f => onSettle({ feet: Number(f) })} /></Row>}
    <div className="acts"><Button onClick={() => onSettle({ scale: undefined, voice: undefined, loud: undefined, curve: undefined, mouth: undefined })}>Reset its shape</Button><Button onClick={onRemove} disabled={!canRemove}>Take it out</Button></div>
  </>
}
