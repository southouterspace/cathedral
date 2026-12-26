import { DialRoot, useDialKit, type DialConfig } from 'dialkit'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BORDERS } from './draw'
import { designById, DESIGNS, GROUND_NAMES, place, SHELVES, type Design, type Placement, type ShelfId } from './library'
import './mosaic.css'
import type { Surface } from './skin'

const KIND: Record<Surface['kind'], string> = { apse: 'Apse', dome: 'Dome', vault: 'Vaults', wall: 'Walls', floor: 'Floor' }
const ORDER = Object.keys(KIND) as Surface['kind'][]
interface Target { id: string; name: string; kind: Surface['kind']; note: string }

/** What can be chosen: each group of surfaces that share a mosaic, then every surface by itself. */
export function targets(surfaces: readonly Surface[]): Target[] {
  const groups = new Map<string, Surface[]>()
  for (const s of surfaces) if (s.group) groups.set(s.group, [...(groups.get(s.group) ?? []), s])
  const all: Target[] = [...[...groups].filter(([, l]) => l.length > 1).map(([id, l]) => ({ id, name: l[0].groupName ?? `All ${KIND[l[0].kind].toLowerCase()}`, kind: l[0].kind, note: `${l.length} together` })), ...surfaces.map(s => ({ id: s.id, name: s.name, kind: s.kind, note: KIND[s.kind] }))]
  return all.map((t, i) => ({ t, i })).sort((a, b) => ORDER.indexOf(a.t.kind) - ORDER.indexOf(b.t.kind) || a.i - b.i).map(x => x.t)
}

const picture = (d: Design) => `${import.meta.env.BASE_URL}mosaics/${d.id.replace(':', '-')}.webp`

type Knob = 'scale' | 'x' | 'y' | 'tessera' | 'variety' | 'joint' | 'tilt' | 'borderWidth'
/** DialKit writes each label from its name. */
const KNOBS: Record<Knob, { name: string; range: [number, number, number] }> = {
  scale: { name: 'size', range: [0.3, 2, 0.05] },
  x: { name: 'moveAcross', range: [-4, 4, 0.05] },
  y: { name: 'moveUp', range: [-4, 4, 0.05] },
  tessera: { name: 'widthOfAStoneMm', range: [6, 30, 1] },
  variety: { name: 'varietyOfColour', range: [0, 1, 0.05] },
  joint: { name: 'widthOfTheJoints', range: [0, 0.2, 0.01] },
  tilt: { name: 'leanOfTheStones', range: [0, 20, 1] },
  borderWidth: { name: 'widthOfTheBorder', range: [0.1, 1, 0.02] },
}

function Dials({ value, design, onChange }: { value: Placement; design: Design; onChange: (p: Partial<Placement>) => void }) {
  const { floor, pattern } = design.art, moves = !floor && (pattern === 'cross' || !pattern), ground = moves || pattern === 'plain'
  const knobs: Knob[] = floor ? ['scale'] : [...(pattern === 'plain' ? [] : ['scale' as const]), ...(moves ? ['x' as const, 'y' as const] : []), 'tessera', 'variety', 'joint', 'tilt', 'borderWidth']
  const config: DialConfig = {}
  for (const k of knobs) { const { name, range: [a, b, s] } = KNOBS[k], v = value[k]; config[name] = [v, Math.min(a, v), Math.max(b, v), s] }
  if (!floor) config.border = { type: 'select', options: Object.entries(BORDERS).map(([value, label]) => ({ value, label })), default: value.border }
  if (ground) config.ground = { type: 'select', options: Object.entries(GROUND_NAMES).map(([value, label]) => ({ value, label })), default: value.ground }
  const got = useDialKit('Mosaic', config, { id: 'mosaic' }) as Record<string, number | string>, packed = JSON.stringify(got), first = useRef(packed), seen = useRef(value)
  useEffect(() => { seen.current = value }, [value])
  useEffect(() => {
    if (packed === first.current) return
    const p: Record<string, number | string> = {}
    for (const k of knobs) { const v = got[KNOBS[k].name]; if (typeof v === 'number' && Math.abs(v - seen.current[k]) > 1e-9) p[k] = v }
    for (const k of ['border', 'ground'] as const) if (got[k] !== undefined && got[k] !== seen.current[k]) p[k] = got[k]
    if (Object.keys(p).length) onChange(p as Partial<Placement>)
  }, [packed]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export interface MosaicPanelProps {
  surfaces: readonly Surface[]; value: readonly Placement[]
  onChange: (value: Placement[]) => void
  /** The surface or group being looked at, to be pointed out in the model. */
  onPoint?: (id: string | null) => void
  /** The surface to open with, such as one clicked in the model. */
  at?: string
}

/** Choose a surface, choose a mosaic, adjust it. */
export function MosaicPanel({ surfaces, value, onChange, onPoint, at }: MosaicPanelProps) {
  const list = useMemo(() => targets(surfaces), [surfaces])
  const [picked, setPicked] = useState(at ?? value[0]?.surface), [shelf, setShelf] = useState<ShelfId | null>(null)
  useEffect(() => { if (at) { setPicked(at); setShelf(null) } }, [at])
  const point = useRef(onPoint); useEffect(() => { point.current = onPoint }, [onPoint])
  const target = list.find(t => t.id === picked) ?? list[0], id = target?.id
  useEffect(() => { point.current?.(id ?? null); return () => point.current?.(null) }, [id])
  if (!target) return <section className="mosaic"><div className="lead"><h2>Mosaic</h2><p>There is no surface here to lay mosaic on.</p></div></section>

  const own = value.find(p => p.surface === target.id), group = surfaces.find(s => s.id === target.id)?.group, shared = own ? undefined : value.find(p => p.surface === group)
  const now = own ?? shared, design = now && designById(now.design)
  const open = shelf ?? design?.shelf ?? (target.kind === 'floor' ? 'floors' : 'patterns')
  const put = (p: Placement) => onChange([...value.filter(v => v.surface !== target.id), p])
  const fits = (d: Design) => Number(!d.suits.includes(target.kind)), shown = DESIGNS.filter(d => d.shelf === open).sort((a, b) => fits(a) - fits(b))
  return (
    <section className="mosaic">
      <div className="lead"><h2>Mosaic</h2><p>Choose a surface, then a mosaic. Each stone is laid by itself and leans its own way, so gold wakes as you walk past.</p></div>
      <Field><FieldLabel>Surface</FieldLabel>
        <Select items={list.map(t => ({ value: t.id, label: t.name }))} value={target.id} onValueChange={v => { if (v) { setPicked(v); setShelf(null) } }}>
          <SelectTrigger><SelectValue /><span aria-hidden>▾</span></SelectTrigger>
          <SelectContent>{list.map(t => <SelectItem key={t.id} value={t.id}><b>{t.name}</b><small>{t.note}{value.some(p => p.surface === t.id) ? ', has mosaic' : ''}</small></SelectItem>)}</SelectContent>
        </Select>
      </Field>

      {now && design && <>
        <blockquote><b>{design.name}</b><span>{design.text}</span>{design.quote && <q>{design.quote}</q>}<cite>{design.source}</cite></blockquote>
        <p className="after">After: {design.after}.</p>
        <p className="note">{design.note}</p>
        {shared ? <p className="note">This surface shares its group’s mosaic. Choose one below to give it its own.</p> : <button onClick={() => onChange(value.filter(v => v.surface !== target.id))}>Remove</button>}
      </>}

      <Field><FieldLabel>Library</FieldLabel>
        <Select items={SHELVES.map(s => ({ value: s.id, label: s.name }))} value={open} onValueChange={v => { if (v) setShelf(v as ShelfId) }}>
          <SelectTrigger><SelectValue /><span aria-hidden>▾</span></SelectTrigger>
          <SelectContent>{SHELVES.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
      <div className="works" role="group" aria-label="Mosaics">{shown.map(d => <button key={d.id} aria-pressed={now?.design === d.id} onClick={() => put(place(target.id, d, own))}><img src={picture(d)} alt="" loading="lazy" width="84" height="84" /><span>{d.name}</span></button>)}</div>

      {own && design && <><Dials key={`${own.surface} ${own.design}`} value={own} design={design} onChange={p => put({ ...own, ...p })} /><DialRoot mode="inline" theme="dark" productionEnabled /></>}
    </section>
  )
}
