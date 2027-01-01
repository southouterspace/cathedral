import { useEffect, useMemo, useRef, useState } from 'react'
import { BORDERS } from './draw'
import { designById, DESIGNS, GROUND_NAMES, place, SHELVES, type Design, type Placement, type ShelfId } from './library'
import './mosaic.css'
import { Button, Dials, DialSheet, Disclosure, Panel, Pick, quiet, Quote, Row, Tile, Tiles, type Dial } from '../ui/kit'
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

const num = (key: string, label: string, ...range: [number, number, number]): Dial => ({ key, label, kind: 'number', range })
const pick = (key: string, label: string, names: Record<string, string>): Dial => ({ key, label, kind: 'choice', options: Object.entries(names).map(([value, label]) => ({ value, label })) })
const SIZE = num('scale', 'Size', 0.3, 2, 0.05), MOVE = [num('x', 'Move across', -4, 4, 0.05), num('y', 'Move up', -4, 4, 0.05)]
const STONES = [num('tessera', 'Width of a stone mm', 6, 30, 1), num('variety', 'Variety of colour', 0, 1, 0.05), num('joint', 'Width of the joints', 0, 0.2, 0.01), num('tilt', 'Lean of the stones', 0, 20, 1), num('borderWidth', 'Width of the border', 0.1, 1, 0.02)]
/** What may be changed in a mosaic, which depends on the kind of work it is. */
function dialsOf({ art: { floor, pattern } }: Design) {
  const moves = !floor && (pattern === 'cross' || !pattern)
  const controls = floor ? [SIZE] : [...(pattern === 'plain' ? [] : [SIZE]), ...(moves ? MOVE : []), ...STONES, pick('border', 'Border', BORDERS), ...(moves || pattern === 'plain' ? [pick('ground', 'Ground', GROUND_NAMES)] : [])]
  return { id: 'mosaic', name: 'Mosaic', controls }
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
  if (!target) return <Panel name="mosaic" title="Mosaic"><p className="fact">There is no surface here to lay mosaic on.</p></Panel>

  const own = value.find(p => p.surface === target.id), group = surfaces.find(s => s.id === target.id)?.group, shared = own ? undefined : value.find(p => p.surface === group)
  const now = own ?? shared, design = now && designById(now.design)
  const open = shelf ?? design?.shelf ?? (target.kind === 'floor' ? 'floors' : 'works')
  const put = (p: Placement) => onChange([...value.filter(v => v.surface !== target.id), p])
  const fits = (d: Design) => Number(!d.suits.includes(target.kind)), shown = DESIGNS.filter(d => d.shelf === open).sort((a, b) => fits(a) - fits(b))
  const remove = () => onChange(value.filter(v => v.surface !== target.id)), reading = design && <><Quote title={design.name} text={design.text} quote={design.quote} source={design.source} /><p className="after">After: {design.after}.{design.credit && ` Made ${design.credit.startsWith('from') ? '' : 'from a photograph by '}${design.credit}.`}</p><p className="note">{design.note}</p></>
  return (
    <Panel name="mosaic" title="Mosaic" about="Choose a surface, then a mosaic. Each stone is laid by itself and leans its own way, so gold wakes as you walk past.">
      <Row label="Surface"><Pick label="Surface" value={target.id} options={list.map(t => ({ value: t.id, label: t.name, note: `${t.note}${value.some(p => p.surface === t.id) ? ', has mosaic' : ''}` }))} onChange={v => { setPicked(v); setShelf(null) }} /></Row>

      {now && design && <>
        {quiet ? <div className="laid"><b>{design.name}</b>{!shared && <Button onClick={remove}>Remove</Button>}</div> : reading}
        {quiet && <Disclosure label="About this mosaic">{reading}</Disclosure>}
        {shared ? <p className="note">This surface shares its group’s mosaic. Choose one below to give it its own.</p> : !quiet && <Button onClick={remove}>Remove</Button>}
      </>}

      <Row label="Library"><Pick label="Library" value={open} options={SHELVES.map(s => ({ value: s.id, label: s.name }))} onChange={setShelf} /></Row>
      <Tiles label="Mosaics" columns={3}>{shown.map(d => <Tile key={d.id} aria-pressed={now?.design === d.id} onClick={() => put(place(target.id, d, own))} picture={<img src={picture(d)} alt="" loading="lazy" width="84" height="84" />}>{d.name}</Tile>)}</Tiles>

      {own && design && <><Dials key={`${own.surface} ${own.design}`} section={dialsOf(design)} design={own} onChange={p => put({ ...own, ...p })} /><DialSheet /></>}
    </Panel>
  )
}
