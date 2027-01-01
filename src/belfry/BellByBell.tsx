import { useState } from 'react'
import { clampBelfry, type BellOwn, type Tower } from './design'
import { BellPortrait, FramePlan } from './Drawing'
import { layout } from './layout'
import { castRing } from './ring'
import type { Whole } from './whole'
import { Button, Chips, Heading, NumberField, OptionCard, quiet, Row, TextField } from '../ui/kit'

/** Words that old founders cast. */
const WORDS: { text: string; about: string }[] = [
  { text: 'O rex gloriae veni cum pace', about: 'O King of glory, come with peace. Among the oldest and most widespread of all.' },
  { text: 'Ave Maria gratia plena', about: 'Hail Mary, full of grace. The angel’s greeting, for the bell of the Angelus.' },
  { text: 'Missi de coelis nomen habeo Gabrielis', about: 'I bear the name of Gabriel, sent from heaven. Also for the Angelus.' },
]
/** Puts new widths to the bells, greatest first, and lets each keep what is its own. */
export function resize(w: Whole, widths: number[]): Partial<Whole> {
  const list = widths.map((d, i) => ({ d, own: w.bells[i] ?? {} })).sort((a, b) => b.d - a.d)
  return { tuning: 'own', own: list.map(x => x.d), bells: list.map(x => x.own) }
}
const trim = (b: BellOwn[]) => { const out = [...b]; while (out.length && !Object.keys(out[out.length - 1]).length) out.pop(); return out }

/** Everything that one bell may have of its own. */
export function BellByBell({ value, towers, guided, onChange, onLook }: { value: Whole; towers: Tower[]; guided: boolean; onChange: (w: Whole) => void; onLook: (name: string, w: Whole | null) => void }) {
  const [picked, pick] = useState(0), ring = castRing(value), i = Math.min(picked, ring.length - 1), bell = ring[i], own = value.bells[i] ?? {}
  const frames = layout(value, towers), frame = frames.find(f => f.seats.some(s => s.bell.index === i)), seat = frame?.seats.find(s => s.bell.index === i)
  const given = (p: Partial<BellOwn>): Whole => { const b = Array.from({ length: Math.max(value.bells.length, i + 1) }, (_, k) => value.bells[k] ?? {}), q = { ...b[i], ...p } as Record<string, unknown>; for (const k of Object.keys(q)) if (q[k] === undefined || q[k] === '') delete q[k]; b[i] = q as BellOwn; return { ...value, bells: trim(b) } }
  const set = (p: Partial<BellOwn>) => { onLook('', null); onChange(given(p)) }
  const wide = (v: number) => { const w = ring.map(b => Math.round(b.diameter * 100) / 100); w[i] = clampBelfry('largest', v); const next = { ...value, ...resize(value, w) }; pick(next.own.indexOf(w[i])); onChange(next) }
  /** A row of choices, the first of which is to follow the rest of the ring. */
  const row = <K extends 'shape' | 'rib' | 'hanging' | 'way' | 'tower'>({ k, label, follow, options }: { k: K; label: string; follow: string; options: [NonNullable<BellOwn[K]>, string][] }) => {
    const list = [{ value: 'follow', label: follow }, ...options.map(([v, name]) => ({ value: v as string, label: name }))], patch = (v: string) => ({ [k]: v === 'follow' ? undefined : v }) as Partial<BellOwn>, look = (v: string) => onLook(`Bell ${i + 1}: ${list.find(o => o.value === v)!.label.toLowerCase()}`, given(patch(v)))
    return <Row label={label}><Chips label={label} value={(own[k] as string | undefined) ?? 'follow'} options={list} onChange={v => set(patch(v))} act={v => ({ onPointerEnter: e => { if (e.pointerType !== 'touch') look(v) }, onPointerLeave: () => onLook('', null), onFocus: e => { if (e.target.matches(':focus-visible')) look(v) }, onBlur: () => onLook('', null) })} /></Row>
  }
  const num = ({ label, unit, v, step, min, max, put }: { label: string; unit: string; v: number; step: number; min?: number; max?: number; put: (v: number) => void }) => <NumberField label={label} unit={unit} value={v} step={step} min={min} max={max} onCommit={put} />
  const swings = seat && seat.how !== 'still' && seat.how !== 'full', r = (v: number, k = 100) => Math.round(v * k) / k
  return <div className="each">
    <Chips label="Which bell" value={String(i)} options={ring.map((b, k) => ({ value: String(k), label: String(k + 1), note: b.name || b.note }))} onChange={k => pick(Number(k))} />
    <div className="two"><BellPortrait bell={bell} text={own.text ?? ''} badge={value.badge} rules={value.rules} /><FramePlan design={value} towers={towers} chosen={i} onPick={pick} onMove={(k, x, z) => { const b = Array.from({ length: Math.max(value.bells.length, k + 1) }, (_, q) => value.bells[q] ?? {}), s = frames.flatMap(f => f.seats).find(s => s.bell.index === k); b[k] = { ...b[k], x, z, tier: s?.tier ?? 0 }; onChange({ ...value, bells: trim(b) }) }} /></div>
    {!quiet && guided && <p>On the left the bell, half whole and half cut. On the right the {frame?.tower.name.toLowerCase() ?? 'tower'} from above: drag a bell to hang it elsewhere. The faint square is the room it needs to swing.</p>}
    <TextField key={`n${i}`} label="Name" value={own.name ?? ''} maxLength={40} placeholder="Gabriel" onCommit={name => set({ name })} />
    <TextField key={`t${i}`} label="Words round the shoulder" value={own.text ?? ''} maxLength={90} placeholder="Raised in the bronze" onCommit={text => set({ text })} />
    <Heading hint={quiet ? <dl>{WORDS.map(w => <div key={w.text}><dt>{w.text}</dt><dd>{w.about}</dd></div>)}</dl> : undefined}>Words that old founders cast</Heading>
    {WORDS.map(w => <OptionCard key={w.text} title={w.text} note={!quiet && guided ? w.about : undefined} aria-pressed={own.text === w.text} onClick={() => set({ text: own.text === w.text ? '' : w.text })} />)}
    <div className="exact">
      {num({ label: 'Width', unit: `m, ${bell.note}`, v: r(bell.diameter), step: 0.01, put: wide })}
      {num({ label: 'Height', unit: 'of the usual', v: r(own.tall ?? value.tall), step: 0.01, put: v => set({ tall: clampBelfry('tall', v) }) })}
      {swings && num({ label: 'Swing to each side', unit: '°', v: Math.round((seat.hang.angle * 180) / Math.PI), step: 1, put: v => set({ swing: Math.min(150, Math.max(5, v)) }) })}
      {seat && frame && <>{num({ label: 'South of the middle', unit: 'm', v: r(seat.x - frame.tower.x), step: 0.05, put: v => set({ x: v, z: own.z ?? r(seat.z - frame.tower.z), tier: seat.tier }) })}
        {num({ label: 'West of the middle', unit: 'm', v: r(seat.z - frame.tower.z), step: 0.05, put: v => set({ z: v, x: own.x ?? r(seat.x - frame.tower.x), tier: seat.tier }) })}
        {num({ label: 'Storey of the frame', unit: `of ${frame.tiers.length}`, v: seat.tier + 1, step: 1, min: 1, max: 12, put: v => set({ tier: Math.min(11, Math.max(0, Math.round(v) - 1)) }) })}</>}
    </div>
    {row({ k: 'shape', label: 'Shape', follow: 'As the ring', options: [['gothic', 'Gothic'], ['sugarloaf', 'Sugarloaf'], ['beehive', 'Beehive']] })}
    {row({ k: 'rib', label: 'Cast', follow: 'As the ring', options: [['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy']] })}
    {row({ k: 'hanging', label: 'Hangs', follow: 'As the ring', options: [['swing', 'Free'], ['balanced', 'Balanced'], ['still', 'Still'], ['full', 'Full circle']] })}
    {row({ k: 'way', label: 'Swings', follow: 'As the ring', options: [['z', 'East and west'], ['x', 'North and south']] })}
    {towers.length > 1 && row({ k: 'tower', label: 'Tower', follow: 'As shared', options: [['north', 'North'], ['south', 'South']] })}
    {Object.keys(own).length > 0 && <div className="acts"><Button onClick={() => { onLook('', null); const b = [...value.bells]; b[i] = {}; onChange({ ...value, bells: trim(b) }) }}>Let it follow the ring again</Button></div>}
  </div>
}
