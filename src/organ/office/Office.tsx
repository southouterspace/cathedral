import { useMemo, useState } from 'react'
import { Button, Disclosure, IconButton, Notice, Pick, Screen, Segmented } from '../../ui/kit'
import type { OrganCheck } from '../check'
import type { DivisionId, OrganDesign } from '../design'
import type { Act } from '../engine'
import { Keys, noteName } from '../parts'
import { AT_C, stopName, type Stop } from '../stops'
import type { Desk } from './desk'
import { Mixtures } from './Mixtures'
import './office.css'
import { Papers } from './Papers'
import { Room } from './Room'
import { Scales } from './Scales'
import { Specification } from './Specification'
import { Tuning } from './Tuning'
import { Wind } from './Wind'
import { Within } from './Within'

const PAGES = { stops: { name: 'Specification', show: Specification }, scales: { name: 'Scales', show: Scales }, mixtures: { name: 'Mixtures', show: Mixtures }, tuning: { name: 'Tuning', show: Tuning }, wind: { name: 'Wind and keys', show: Wind }, within: { name: 'Inside', show: Within }, room: { name: 'In the room', show: Room }, papers: { name: 'Papers', show: Papers } }
type Page = keyof typeof PAGES

export interface OfficeProps extends Omit<Desk, 'd' | 's' | 'pick' | 'shape' | 'note' | 'setNote' | 'stop' | 'sweep' | 'mark'> {
  look: OrganCheck; picked: string; note: number; onPick: (id: string) => void; onNote: (n: number) => void; mark: () => void
  undo?: () => void; lit: (d: DivisionId) => Set<number>; playing: boolean; ready: boolean; onPlay: () => void; trouble: string
  /** Presses and lifts a key, with only these stops or, with null, those that are drawn. */
  key_: (on: boolean, key: number, d: DivisionId, stops: string[] | null) => void
  onClose: () => void
}
/** The drawing office: a whole screen for the one who designs the organ, beside the console for the one who plays it. */
export function Office(p: OfficeProps) {
  const { o } = p, [page, setPage] = useState<Page>('stops'), [alone, setAlone] = useState(true), [other, setOther] = useState<OrganDesign | null>(null)
  const all = o.divisions.flatMap(d => d.stops.map(s => ({ d, s }))), now = all.find(x => `${x.d.id}/${x.s.id}` === p.picked) ?? all[0], { d, s } = now, note = Math.min(d.to, s.to ?? 127, Math.max(d.from, s.from ?? 0, p.note))
  const desk: Desk = {
    ...p, d, s, note, pick: (q, t) => p.onPick(`${q}/${t}`), shape: () => setPage('scales'), setNote: p.onNote,
    stop: (c, settle = true) => { const n = { ...o, divisions: o.divisions.map(q => (q === d ? { ...q, stops: q.stops.map(t => (t === s ? clean({ ...t, ...c }) : t)) } : q)) }; if (settle) p.edit(n); else p.put(n) },
    sweep: () => { const low = Math.max(d.from, s.from ?? 0), high = Math.min(d.to, s.to ?? 127), keys = AT_C.filter(c => c >= low && c <= high), acts: Act[] = [{ at: 0, do: 'draw', stops: [s.id], couplers: [] }]; keys.forEach((key, i) => acts.push({ at: 0.1 + i * 1.5, do: 'on', div: d.id, key }, { at: 1.35 + i * 1.5, do: 'off', div: d.id, key })); p.perform(acts) },
  }
  const lit = p.lit(d.id), items = useMemo(() => o.divisions.flatMap(q => q.stops.map(t => ({ value: `${q.id}/${t.id}`, label: stopName(t), group: q.name }))), [o]), bad = p.look.findings.filter(f => f.status !== 'stands'), Show = PAGES[page].show
  const leaf = <div className="leaf">{bad.length > 0 && <Disclosure label="Wants care" count={bad.length}>{bad.map(f => <Notice key={f.id} state={f.status} title={f.label} actions={f.fixes.length > 0 && f.fixes.map(x => <Button key={x.say} onClick={() => p.edit(x.organ)}>{x.say}</Button>)}>{f.text}</Notice>)}</Disclosure>}<Show k={desk} /></div>
  return <Screen className="office" title="Drawing office" open onOpen={on => { if (!on) p.onClose() }} page={page} onPage={setPage} pages={(Object.keys(PAGES) as Page[]).map(id => ({ id, name: PAGES[id].name, show: id === page && leaf }))}
    tools={<><small>{p.look.sum.count} stops, {p.look.sum.pipes.toLocaleString('en')} pipes</small><IconButton icon="undo" label="Undo" onClick={p.undo} disabled={!p.undo} />{other ? <><Button onClick={() => { const q = o; p.edit(other); setOther(q) }} title="Change places with the design you set aside">Swap</Button><Button onClick={() => setOther(null)} title="Forget the design you set aside">Forget</Button></> : <Button onClick={() => setOther(o)} title="Set this design aside, to compare it by ear with the one you go on with">Compare</Button>}<Button variant="primary" icon={p.playing ? 'stop' : 'play'} disabled={!p.ready} onClick={p.onPlay}>{p.playing ? 'Stop' : 'Play'}</Button></>}
    foot={<><div className="row"><Pick label="Stop in hand" value={`${d.id}/${s.id}`} options={items} onChange={p.onPick} /><Segmented label="What the keys play" value={alone ? 'one' : 'all'} options={[{ value: 'one', label: 'This stop' }, { value: 'all', label: 'All drawn' }]} onChange={v => setAlone(v === 'one')} /><small>{noteName(note)}</small>{p.trouble && <span className="warn" role="alert">{p.trouble}</span>}</div>
      <div className="organ"><Keys key={d.id + alone} whole from={d.from} to={d.to} lit={lit} press={q => { p.onNote(q); p.key_(true, q, d.id, alone ? [s.id] : null) }} lift={q => p.key_(false, q, d.id, alone ? [s.id] : null)} /></div></>} />
}
/** Leaves out what is no longer set, so that an organ put back as it was is the same organ. */
function clean(s: Stop): Stop { const out = { ...s }; if (out.curve) { const c = Object.fromEntries(Object.entries(out.curve).filter(([, v]) => v?.some(x => Math.abs(x) > 1e-6))); if (Object.keys(c).length) out.curve = c; else delete out.curve } for (const k of Object.keys(out) as (keyof Stop)[]) if (out[k] === undefined) delete out[k]; return out }
