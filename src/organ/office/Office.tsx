import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { OrganCheck } from '../check'
import type { DivisionId, OrganDesign } from '../design'
import type { Act } from '../engine'
import { Keys, noteName, Pick } from '../parts'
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

export interface OfficeProps extends Omit<Desk, 'd' | 's' | 'pick' | 'note' | 'setNote' | 'stop' | 'sweep' | 'mark'> {
  look: OrganCheck; picked: string; note: number; onPick: (id: string) => void; onNote: (n: number) => void; mark: () => void
  undo?: () => void; lit: (d: DivisionId) => Set<number>; playing: boolean; ready: boolean; onPlay: () => void; trouble: string
  /** Presses and lifts a key, with only these stops or, with null, those that are drawn. */
  key_: (on: boolean, key: number, d: DivisionId, stops: string[] | null) => void
  onClose: () => void
}
/** The drawing office: a whole screen for the one who designs the organ, beside the console for the one who plays it. */
export function Office(p: OfficeProps) {
  const { o } = p, [page, setPage] = useState<Page>('stops'), [alone, setAlone] = useState(true), [other, setOther] = useState<OrganDesign | null>(null), box = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null), close = useRef(p.onClose); useEffect(() => { close.current = p.onClose })
  const all = o.divisions.flatMap(d => d.stops.map(s => ({ d, s }))), now = all.find(x => `${x.d.id}/${x.s.id}` === p.picked) ?? all[0], { d, s } = now, note = Math.min(d.to, s.to ?? 127, Math.max(d.from, s.from ?? 0, p.note))
  useEffect(() => { const was = document.activeElement as HTMLElement | null; box.current?.focus(); const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && !(e.target instanceof HTMLSelectElement)) close.current() }; addEventListener('keydown', esc); return () => { removeEventListener('keydown', esc); was?.focus?.() } }, [])
  useEffect(() => { body.current?.scrollTo(0, 0) }, [page])
  const desk: Desk = {
    ...p, d, s, note, pick: (q, t) => { p.onPick(`${q}/${t}`); if (page === 'stops') setPage('scales') }, setNote: p.onNote,
    stop: (c, settle = true) => { const n = { ...o, divisions: o.divisions.map(q => (q === d ? { ...q, stops: q.stops.map(t => (t === s ? clean({ ...t, ...c }) : t)) } : q)) }; if (settle) p.edit(n); else p.put(n) },
    sweep: () => { const low = Math.max(d.from, s.from ?? 0), high = Math.min(d.to, s.to ?? 127), keys = AT_C.filter(c => c >= low && c <= high), acts: Act[] = [{ at: 0, do: 'draw', stops: [s.id], couplers: [] }]; keys.forEach((key, i) => acts.push({ at: 0.1 + i * 1.5, do: 'on', div: d.id, key }, { at: 1.35 + i * 1.5, do: 'off', div: d.id, key })); p.perform(acts) },
  }
  const Show = PAGES[page].show, lit = p.lit(d.id), items = useMemo(() => o.divisions.flatMap(q => q.stops.map(t => ({ value: `${q.id}/${t.id}`, label: `${q.name}: ${stopName(t)}` }))), [o]), bad = p.look.findings.filter(f => f.status !== 'stands')
  return createPortal(<div className="office" role="dialog" aria-modal="true" aria-label="Drawing office" tabIndex={-1} ref={box}>
    <div className="top"><h1>Drawing office</h1><p><b>{p.look.sum.count} stops, {p.look.sum.pipes.toLocaleString('en')} pipes</b>{bad.length ? ` ${bad.length} ${bad.length === 1 ? 'thing wants' : 'things want'} care` : ' Every check is good'}</p>
      <div className="row"><button onClick={p.undo} disabled={!p.undo}>Undo</button>{other ? <><button onClick={() => { const q = o; p.edit(other); setOther(q) }} title="Change places with the design you set aside, and hear the difference">Swap with the other</button><button onClick={() => setOther(null)}>Forget the other</button></> : <button onClick={() => setOther(o)} title="Keeps this design beside the one you go on with, to compare them by ear">Set aside to compare</button>}<button className="primary" disabled={!p.ready} onClick={p.onPlay}>{p.playing ? 'Stop' : 'Play the piece'}</button><button onClick={p.onClose}>Close</button></div></div>
    <nav aria-label="Pages">{(Object.keys(PAGES) as Page[]).map(q => <button key={q} aria-current={page === q ? 'page' : undefined} onClick={() => setPage(q)}>{PAGES[q].name}</button>)}</nav>
    <div className="body" ref={body}><div className="leaf">{bad.length > 0 && <details className="bad"><summary>{bad.map(f => f.label).join(', ')}</summary>{bad.map(f => <div key={f.id}><p><i data-status={f.status} /><b>{f.label}.</b> {f.text}</p><div className="row">{f.fixes.map(x => <button key={x.say} onClick={() => p.edit(x.organ)}>{x.say}</button>)}</div></div>)}</details>}<Show k={desk} /></div></div>
    <div className="dock"><div className="row"><Pick label="Stop in hand" value={`${d.id}/${s.id}`} options={items} onPick={p.onPick} /><div className="tabs" role="group" aria-label="What the keys play"><button aria-pressed={alone} onClick={() => setAlone(true)}>This stop alone</button><button aria-pressed={!alone} onClick={() => setAlone(false)}>All that is drawn</button></div><small>{noteName(note)}</small>{p.trouble && <p className="warn" role="alert">{p.trouble}</p>}</div>
      <div className="organ"><Keys key={d.id + alone} whole from={d.from} to={d.to} lit={lit} press={q => { p.onNote(q); p.key_(true, q, d.id, alone ? [s.id] : null) }} lift={q => p.key_(false, q, d.id, alone ? [s.id] : null)} /></div></div>
  </div>, document.body)
}
/** Leaves out what is no longer set, so that an organ put back as it was is the same organ. */
function clean(s: Stop): Stop { const out = { ...s }; if (out.curve) { const c = Object.fromEntries(Object.entries(out.curve).filter(([, v]) => v?.some(x => Math.abs(x) > 1e-6))); if (Object.keys(c).length) out.curve = c; else delete out.curve } for (const k of Object.keys(out) as (keyof Stop)[]) if (out[k] === undefined) delete out[k]; return out }
