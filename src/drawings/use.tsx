import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Plan } from '../model/plan'
import { PIED, type BayDesign } from '../model/params'
import { download } from '../model/store'
import { Button, Disclosure, Facts, IconButton, NumberField, Panel, quiet, Segmented, Slider, SwitchRow, TextField } from '../ui/kit'
import type { Cutting, Sheet, View, Viewer } from '../view/viewer'
import { angle, another, anotherLevel, baysAt, describe, facing, heightAt, letter, met, metresAt, MOST, square, storeyAt, storeyName, type Cut, type DrawingsDesign, type Level } from './design'
import { KeyPlan, KeySection } from './Key'
import { Marks } from './Marks'
import { picture } from './picture'
import './drawings.css'

/** What the hand may do with the cuts that are drawn on a sheet. */
export interface Hands { cuts: Cut[]; levels: Level[]; now?: string; onCut: (c: Cut) => void; onLevel: (v: Level) => void; onDone: () => void; onPick: (id: string) => void; onOpen: (id: string) => void }
const SIDES = [{ value: '0', label: 'West' }, { value: '270', label: 'South' }, { value: '180', label: 'East' }, { value: '90', label: 'North' }] as const
const MOVING = 'Drag the line to move it, or one of its letters to turn it. It settles on the bays and on even angles; hold Option to move freely, and press Esc to put it back.', RAISING = 'Drag a line up or down to cut the plan at another height.'
/** The furthest that the slider reaches. Beyond it, everything is drawn. */
const FAR = 80

/** Plans, sections and elevations: their tabs, their panel, and the marks on the sheet. All are null where the church is not being drawn. */
export function useDrawings({ viewer, on, view, l, design, value, onChange, onView, north, tools }: { viewer: Viewer | null; on: boolean; view: View; l: Plan; design: BayDesign; value: DrawingsDesign; onChange: (f: (d: DrawingsDesign) => DrawingsDesign) => void; onView: (v: View) => void; north: number; tools?: ReactNode }): { bar: ReactNode; card: ReactNode; marks: ReactNode } {
  const { cuts, levels, white } = value, [cutId, setCutId] = useState<string>(), [levelId, setLevelId] = useState<string>(), [turn, setTurn] = useState('0'), [sheet, setSheet] = useState<Sheet | null>(null), [busy, setBusy] = useState(false)
  const cut = cuts.find(c => c.id === cutId) ?? cuts[0], level = levels.find(v => v.id === levelId) ?? levels[0], svg = useRef<SVGSVGElement>(null)
  const drawn = on && (view === 'section' || view === 'plan' || view === 'elevation')
  const cutting = useMemo((): Cutting | null => (!drawn ? null : view === 'section' ? { id: `section ${cut.id}`, view, cut } : view === 'plan' ? { id: `plan ${level.id}`, view, y: level.y } : { id: `side ${turn}`, view: 'elevation', turn: +turn }), [drawn, view, cut, level.id, level.y, turn])
  useEffect(() => { if (!viewer || !on) return; viewer.onSheet = setSheet; return () => { viewer.onSheet = undefined; setSheet(null) } }, [viewer, on])
  useEffect(() => { viewer?.setCutting(cutting, white) }, [viewer, cutting, white])
  const [size, setSize] = useState([innerWidth, innerHeight]); useEffect(() => { const f = () => setSize([innerWidth, innerHeight]); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])

  const onCut = (c: Cut) => onChange(d => ({ ...d, cuts: d.cuts.map(q => (q.id === c.id ? c : q)) })), onLevel = (v: Level) => onChange(d => ({ ...d, levels: d.levels.map(q => (q.id === v.id ? v : q)) }))
  // Once a cut is let go, a drawing that has become much longer or shorter is fitted to the window again.
  const fitted = useRef(0), span = (c: Cut) => { const m = met(l, metresAt(c.x, l), metresAt(c.z, l), c.turn); return m ? m.to - m.from : 0 }, newest = useRef(cut); newest.current = cut
  useEffect(() => { fitted.current = span(newest.current) }, [cut.id, view]) // eslint-disable-line react-hooks/exhaustive-deps
  const onDone = () => requestAnimationFrame(() => { const now = span(newest.current); if (view === 'section' && Math.abs(now / (fitted.current || 1) - 1) > 0.15) { fitted.current = now; viewer?.refit() } })
  const change = (c: Cut) => { onCut(c); onDone() }
  const hands: Hands = { cuts, levels, now: cut.id, onCut, onLevel, onDone, onPick: setCutId, onOpen: id => { setCutId(id); onView('section') } }
  if (!drawn || !cutting) return { bar: null, card: null, marks: null }

  const fresh = () => crypto.randomUUID().slice(0, 8), name = letter(cuts.indexOf(cut))
  const title = view === 'section' ? [`Section ${name}, looking ${facing(cut.turn)}`, cut.name ?? describe(cut, l)] : view === 'plan' ? [storeyName(level) === 'From above' ? 'Plan from above' : `Plan: ${storeyName(level)}`, level.y < 5 ? `Cut at ${heightAt(level.y, l).toFixed(1)} m` : ''] : [`${SIDES.find(s => s.value === turn)!.label} elevation`, '']
  const room = size[0] < 900 ? { x0: 0, x1: size[0], y0: 100, y1: size[1] - 90 } : quiet ? { x0: 212, x1: size[0] - 324, y0: 96, y1: size[1] - 8 } : { x0: 232, x1: size[0] - 328, y0: 116, y1: size[1] - 84 }
  const save = async () => {
    if (!viewer || !svg.current || busy) return; setBusy(true)
    try { download(`${title.filter(Boolean).join(' ').replace(/[^\w]+/g, '-').toLowerCase()}.png`, await picture(viewer, svg.current, room)) } catch (e) { console.error(e) } finally { setBusy(false) }
  }
  const saving = <><SwitchRow label="White paper" checked={!!white} onChange={w => onChange(({ white: _, ...d }) => (w ? { ...d, white: true } : d))} /><Button onClick={() => void save()} disabled={busy || !sheet}>{busy ? 'Saving' : 'Save picture'}</Button></>
  const twins = (v: Level) => levels.filter(q => storeyName(q) === storeyName(v)).length > 1

  const bar = <div className="faces drawings">
    {view === 'section' ? <><Segmented label="Which section" value={cut.id} options={cuts.map((c, i) => ({ value: c.id, label: letter(i) }))} onChange={setCutId} />
      <IconButton icon="plus" label="Add a section" disabled={cuts.length >= MOST} onClick={() => { const c = another(cuts, cut, l, fresh()); onChange(d => ({ ...d, cuts: [...d.cuts, c] })); setCutId(c.id) }} /></>
      : view === 'plan' ? <><Segmented label="Which plan" value={level.id} options={levels.map(v => ({ value: v.id, label: twins(v) ? `${storeyName(v)} ${heightAt(v.y, l).toFixed(0)} m` : storeyName(v) }))} onChange={setLevelId} />
        <IconButton icon="plus" label="Add a plan" disabled={levels.length >= MOST} onClick={() => { const v = anotherLevel(levels, l, fresh()); onChange(d => ({ ...d, levels: [...d.levels, v].sort((a, b) => a.y - b.y) })); setLevelId(v.id) }} /></>
        : <Segmented label="Which side" value={turn} options={SIDES} onChange={setTurn} />}
    {tools}
  </div>

  const along = square(cut.turn) ? (angle(cut.turn) % 180 > 45 && angle(cut.turn) % 180 < 135 ? 'along' : 'across') : 'aslant', key = along === 'along' ? 'x' : 'z', at = metresAt(cut[key], l), deep = cut.deep ?? FAR
  const card = <div className="drawing-card">{view === 'section' ? <Panel title={`Section ${name}`} about={quiet ? MOVING : undefined} tools={<><IconButton icon="flip" label="Look the other way" onClick={() => onCut({ ...cut, turn: angle(cut.turn + 180) })} /><IconButton icon="bin" label="Remove this section" disabled={cuts.length < 2} onClick={() => { const i = cuts.indexOf(cut), next = cuts[i + 1] ?? cuts[i - 1]; onChange(d => ({ ...d, cuts: d.cuts.filter(c => c.id !== cut.id) })); setCutId(next.id) }} /></>}>
      <div className="beside"><KeyPlan design={design} l={l} {...hands} /><div>
        <TextField label="Name" value={cut.name ?? ''} placeholder={describe(cut, l)} maxLength={40} onCommit={v => onCut({ ...cut, name: v || undefined })} />
        <Segmented label="Which way it runs" value={along} options={[{ value: 'across', label: 'Across' }, { value: 'along', label: 'Along' }]} onChange={v => change({ ...cut, turn: v === 'along' ? 90 : 0, ...(v === 'along' ? { x: 0 } : { z: Math.abs(cut.z) < 0.01 ? 3.5 : cut.z }) })} />
        <Facts items={[['Looks', facing(cut.turn)], along !== 'aslant' && [along === 'along' ? 'From the middle' : 'From the crossing', Math.abs(at) < 0.05 ? '0 m' : `${Math.abs(at).toFixed(1)} m ${key === 'x' ? (at > 0 ? 'south' : 'north') : at > 0 ? 'west' : 'east'}`]]} />
      </div></div>
      {!quiet && <p className="fact">{MOVING}</p>}
      <Slider label="Show beyond the cut" value={Math.min(FAR, deep)} min={1} max={FAR} step={1} show={deep >= FAR ? 'Everything' : `${deep} m`} onChange={v => onCut({ ...cut, deep: v >= FAR ? undefined : v })} />
      <Disclosure label="Exact place"><div className="exact">
        {along !== 'aslant' && <NumberField label={key === 'x' ? 'South of the middle' : 'West of the crossing'} value={Math.round(at * 100) / 100} step={0.1} unit="m" onCommit={v => change({ ...cut, [key]: Math.max(-60, Math.min(60, baysAt(v, l))) })} />}
        <NumberField label="Turned from east" value={Math.round(angle(cut.turn) * 10) / 10} step={1} unit="degrees" onCommit={v => change({ ...cut, turn: angle(v) })} />
      </div></Disclosure>{saving}</Panel>
    : view === 'plan' ? <Panel title={`Plan: ${storeyName(level).toLowerCase()}`} about={quiet ? `${RAISING} The lines of the sections lie on the plan: ${MOVING.toLowerCase()} Press a letter twice to see its section.` : undefined} tools={<IconButton icon="bin" label="Remove this plan" disabled={levels.length < 2} onClick={() => { const i = levels.indexOf(level), next = levels[i + 1] ?? levels[i - 1]; onChange(d => ({ ...d, levels: d.levels.filter(v => v.id !== level.id) })); setLevelId(next.id) }} />}>
      <div className="beside"><KeySection l={l} levels={levels} now={level.id} onLevel={onLevel} onDone={onDone} onPick={setLevelId} /><div>
        <TextField label="Name" value={level.name ?? ''} placeholder={storeyName({ ...level, name: undefined })} maxLength={40} onCommit={v => onLevel({ ...level, name: v || undefined })} />
        <div className="exact"><NumberField label="Cut at" value={Math.round(heightAt(level.y, l) * 100) / 100} step={0.1} unit="m" onCommit={v => onLevel({ ...level, y: Math.max(-40, storeyAt(v, l)) })} /></div>
        <Facts items={[['In pieds', (heightAt(level.y, l) / PIED).toFixed(1)]]} />
      </div></div>{!quiet && <p className="fact">{RAISING}</p>}{saving}</Panel>
    : <Panel title={`${SIDES.find(s => s.value === turn)!.label} elevation`}>{saving}</Panel>}</div>
  const marks = viewer && sheet && <Marks sheet={sheet} cutting={cutting} l={l} title={title} north={north} room={room} white={white} hands={hands} svg={svg} />
  return { bar, card, marks }
}
