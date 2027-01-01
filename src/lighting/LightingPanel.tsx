import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Button, Chips, Dials, DialSheet, Disclosure, Facts, Heading, IconButton, Menu, Notice, Panel, Pick, Quote, Row, Segmented, Slider, SwitchRow } from '../ui/kit'
import { sunDirection, type SkyTime } from '../view/sun'
import type { Viewer } from '../view/viewer'
import { FIXTURE, isHung, isOutside, levelOf, nameOf, SCHEMES, sceneOf, SPAN, STATION, type Fixture, type Group, type LightingDesign } from './design'
import { Legend } from './Drawings'
import { balance, glareAt, levelOn, loadOf, notes } from './figures'
import './lighting.css'
import { readIes } from './photometry'
import { keepPast, past } from './past'
import type { Lights } from './rig'

const Guide = lazy(() => import('./guide/Guide').then(m => ({ default: m.Guide }))), Office = lazy(() => import('./office/Office').then(m => ({ default: m.Office })))
/** The hour after noon at which the sun stands this low. In a white night, midnight. */
export const hourWhen = (t: SkyTime, up: number) => { for (let h = 12; h < 24; h += 0.05) if (sunDirection({ ...t, hour: h }).y <= up) return Math.round(h * 20) / 20; return 23.95 }
const DIAL = { beam: 'Beam', wide: 'Beam along it', lumens: 'Lumens', kelvin: 'Kelvin', tilt: 'Tilt', pan: 'Turn', lift: 'Higher or lower', every: 'One in every', rows: 'Side by side', louvre: 'Louvre' } as const
export interface PanelProps { value: LightingDesign; lights: Lights | null; viewer: Viewer | null; time: SkyTime; group: string; lamp: string | null; aiming: boolean; meter: boolean; onGroup: (id: string) => void; onLamp: (id: string | null) => void; onAiming: (on: boolean) => void; onMeter: (on: boolean) => void; onHour: (hour: number) => void; onModel: () => void; onChange: (x: LightingDesign) => void }

/** The lighting desk: scenes and dimmers first, then the one kind of light that is in hand. */
export function LightingPanel({ value: x, lights, viewer, time, group, lamp, aiming, meter, onGroup, onLamp, onAiming, onMeter, onHour, onModel, onChange }: PanelProps) {
  const [open, setOpen] = useState<'guide' | 'office' | null>(null), [turn, setTurn] = useState(0), [trouble, setTrouble] = useState(''), file = useRef<HTMLInputElement>(null), stamp = useRef(0)
  const edit = (n: LightingDesign, redraw = false) => { const now = Date.now(); if (now - stamp.current > 700) keepPast(x, n); stamp.current = now; onChange(n); if (redraw) setTurn(t => t + 1) }
  const undo = () => { const p = past.pop(); if (p) { stamp.current = 0; onChange(p); setTurn(t => t + 1) } }
  const q = x.groups.find(g => g.id === group) ?? x.groups[0], scene = sceneOf(x), set = (p: Partial<Group>, redraw = false) => edit({ ...x, groups: x.groups.map(g => (g.id === q.id ? { ...g, ...p } : g)) }, redraw), dim = (id: string, v: number) => edit({ ...x, scenes: x.scenes.map(s => (s.id === scene.id ? { ...s, levels: { ...s.levels, [id]: v } } : s)) })
  // By day no one can judge a lamp, so the first visit is at nightfall.
  const first = useRef(true); useEffect(() => { if (first.current) { first.current = false; if (sunDirection(time).y > 0.05) onHour(0) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const night = sunDirection(time).y, by = night > 0 ? 'day' : night > -0.16 ? 'dusk' : 'night', own = lamp ? x.own[lamp] : undefined, mine = lights?.lamps.filter(l => l.group === q.id) ?? [], index = mine.findIndex(l => l.id === lamp)
  const shape = (p: Partial<NonNullable<typeof own>> | null) => { if (!lamp) return; const o = { ...x.own }; if (p) o[lamp] = { ...o[lamp], ...p }; else delete o[lamp]; edit({ ...x, own: o }) }
  const see = (w: Parameters<Viewer['seekLight']>[0]) => { onModel(); setTimeout(() => viewer?.seekLight(w), 60) }
  const level = (p: string) => (lights ? levelOn(x, lights.results, p).mean : 0), lux = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)} lux`, load = lights && loadOf(x, lights.lamps), dull = lights && !lights.wait ? notes(x, lights.results, lights.planes, lights.eyes) : []
  const glare = lights ? Math.max(0, ...glareAt(x, lights.results, lights.eyes).filter(e => e.look[2] < 0).map(e => e.ugr)) : 0
  const bring = async (f?: File) => { if (!f) return; const text = await f.text(), r = f.size < 4e5 ? readIes(text) : { error: 'This file is too large.' }; if ('error' in r) return setTrouble(r.error); setTrouble(''); const name = f.name.slice(0, 60); edit({ ...x, files: [...x.files.filter(k => k.name !== name), { name, text }], groups: x.groups.map(g => (g.id === q.id ? { ...g, ies: name, lumens: Math.max(60, r.lumens) } : g)) }, true) }
  const hung = isHung(q.fixture) || q.fixture === 'bollard', keys = (['lumens', 'kelvin', ...(hung || q.ies ? [] : ['beam']), ...(q.fixture === 'linear' && !q.ies ? ['wide'] : []), ...(hung ? [] : ['tilt', 'pan']), ...(q.fixture === 'inground' ? [] : ['lift']), 'every', 'rows', ...(hung ? [] : ['louvre'])] as (keyof typeof DIAL)[])
  const dimmers = (out: boolean) => x.groups.filter(g => g.on && isOutside(g.station) === out).map(g => { const v = levelOf(x, g.id); return <Slider key={g.id} label={nameOf(x, g)} value={Math.round(v * 100)} min={0} max={100} step={1} show={v ? `${Math.round(v * 100)}%` : 'off'} onChange={n => dim(g.id, n / 100)} /> })
  const choose = (id: string) => { onGroup(id); onLamp(null); onAiming(false); setTurn(t => t + 1) }
  return <Panel name="lightpanel" title="Lighting" about="Every light is followed through the church, from stone to stone. The figures are for new lamps, and the walls are your walls."
    tools={<><IconButton icon="undo" label="Undo" disabled={!past.length} onClick={undo} /><Menu label="Start from" items={SCHEMES.map(s => ({ id: s.id, label: s.name, act: () => edit(s.make(), true) }))} /></>}
    meaning={<Quote title="Its lamp was the Lamb" text="In the city that Saint John saw there is no lamp but Christ. Whatever we hang in a church is there to serve his light, never to take its place." quote="The city had no need of sun or moon to shine on it, for the glory of God gave it light, and its lamp was the Lamb." source="Revelation 21:23, New American Bible" />}>
    <div className="row"><Button onClick={() => setOpen('guide')}>Guide me</Button><Button disabled={!lights} onClick={() => setOpen('office')}>Lighting office</Button></div>
    <Row label="Scene"><Pick label="Scene" value={scene.id} options={x.scenes.map(s => ({ value: s.id, label: s.name }))} onChange={id => edit({ ...x, scene: id })} /></Row>
    <div className="sights"><Segmented label="See it by" value={by} options={[{ value: 'day', label: 'Day' }, { value: 'dusk', label: 'Dusk' }, { value: 'night', label: 'Night' }]} onChange={v => onHour(v === 'day' ? 14 : v === 'dusk' ? hourWhen(time, -0.09) : 0)} />
      <Chips label="Look at" value={null} options={[{ value: 'nave', label: 'Nave' }, { value: 'vault', label: 'Vaults' }, { value: 'altar', label: 'Altar' }, { value: 'aisle', label: 'Aisle' }, { value: 'front', label: 'West front' }, { value: 'east', label: 'East end' }]} onChange={see} /></div>
    <SwitchRow label="Light meter" hint="Colours every surface by how much light lands on it, in lux." checked={meter} onChange={onMeter} />{meter && <Legend />}
    {lights && <Facts items={[['Nave', lux(level('nave'))], ['Altar', lux(level('altar'))], ['Vaults', lux(level('vault'))], ['Glare, at most', glare < 10 ? 'none' : glare.toFixed(0)], ['Power', `${((load?.watts ?? 0) / 1000).toFixed(1)} kW`], lights.wait > 0 && ['Still tracing', `${lights.wait} of ${lights.of}`]]} />}
    {dull.map(n => <Notice key={n.text} state="risk" actions={n.cure && <Button onClick={() => edit(n.cure!.do(x), true)}>{n.cure.label}</Button>}>{n.text}</Notice>)}
    <Disclosure label="Dimmers inside">{dimmers(false)}{lights && !lights.wait && scene.task === 'mass' && <Button onClick={() => edit(balance(x, lights.results))}>Balance this scene</Button>}</Disclosure>
    <Disclosure label="Dimmers outside">{dimmers(true)}</Disclosure>
    <Heading hint="Choose a kind of light here, or click a fitting in the church.">In hand</Heading>
    <Pick label="Kind of light" value={q.id} options={x.groups.map(g => ({ value: g.id, label: nameOf(x, g), note: STATION[g.station].about, group: isOutside(g.station) ? 'Outside' : 'Inside' }))} onChange={choose} />
    <SwitchRow label="Installed" hint={STATION[q.station].about} checked={q.on} onChange={on => set({ on })} />
    {q.on && <>
      {STATION[q.station].fixtures.length > 1 && <Row label="Fitting"><Pick label="Fitting" value={q.fixture} options={STATION[q.station].fixtures.map(f => ({ value: f, label: FIXTURE[f].name, note: FIXTURE[f].note }))} onChange={(f: Fixture) => set({ fixture: f, ...(f === 'linear' ? { wide: Math.max(q.wide, 90) } : {}) }, true)} /></Row>}
      {q.ies && <Row label="Beam from a file"><Button onClick={() => set({ ies: undefined }, true)}>Leave out {q.ies}</Button></Row>}
      {mine.length > 0 && <Segmented label="What is shaped" value={lamp ? 'one' : 'all'} options={[{ value: 'all', label: `All ${mine.length}` }, { value: 'one', label: 'One alone' }]} onChange={v => { onAiming(false); onLamp(v === 'one' ? mine[0].id : null) }} />}
      {lamp ? <>
        <Row label={own?.off ? 'Taken away' : `Number ${index + 1} of ${mine.length}`}><div className="row"><Button disabled={mine.length < 2} onClick={() => onLamp(mine[(Math.max(0, index) + 1) % mine.length].id)}>Next</Button>{!hung && !own?.off && <Button aria-pressed={aiming} onClick={() => { onModel(); onAiming(!aiming) }}>{aiming ? 'Click the stone' : 'Aim'}</Button>}</div></Row>
        {!own?.off && <Slider label="Its share" value={Math.round((own?.level ?? 1) * 100)} min={0} max={100} step={1} show={`${Math.round((own?.level ?? 1) * 100)}%`} onChange={v => shape({ level: v / 100 })} />}
        <div className="row"><Button onClick={() => shape(own?.off ? { off: undefined } : { off: true })}>{own?.off ? 'Put it back' : 'Take it away'}</Button><Button disabled={!own} onClick={() => shape(null)}>Like the others</Button></div>
      </> : <Dials key={`${q.id}-${q.fixture}-${turn}`} section={{ id: `lighting-${q.id}`, name: nameOf(x, q), controls: keys.map(k => ({ key: k, label: DIAL[k], kind: k === 'every' || k === 'rows' ? 'count' : 'number', range: SPAN[k] })) }} design={q} onChange={p => set(p)} />}
      {!lamp && <DialSheet />}
    </>}
    {trouble && <Notice state="risk">{trouble}</Notice>}
    <div className="row"><Button onClick={() => file.current?.click()}>Bring in an IES file</Button><Button onClick={() => { const id = `${q.station}-${Date.now().toString(36)}`; edit({ ...x, groups: x.groups.flatMap(g => (g.id === q.id ? [g, { ...g, id, lift: g.lift + 1 }] : [g])), scenes: x.scenes.map(s => ({ ...s, levels: { ...s.levels, [id]: s.levels[q.id] ?? 0 } })) }); choose(id) }}>Add another like this</Button>{x.groups.filter(g => g.station === q.station).length > 1 && <Button onClick={() => { const rest = x.groups.filter(g => g.id !== q.id); edit({ ...x, groups: rest }); choose(rest.find(g => g.station === q.station)!.id) }}>Remove</Button>}</div>
    <input ref={file} type="file" accept=".ies,.IES" hidden onChange={e => { void bring(e.target.files?.[0]); e.target.value = '' }} />
    <Suspense>{open === 'guide' && <Guide onClose={() => setOpen(null)} onTake={n => { edit(n, true); setOpen(null); see('nave') }} />}{open === 'office' && lights && <Office l={lights} group={q.id} onGroup={choose} onChange={n => edit(n, true)} onImport={() => file.current?.click()} onClose={() => setOpen(null)} />}</Suspense>
  </Panel>
}
