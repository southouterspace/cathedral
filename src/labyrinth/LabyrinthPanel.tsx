import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import type { BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { Button, Facts, Notice, Panel, Row, Segmented, Slider, SwitchRow } from '../ui/kit'
import { sameWay, writeMaze, type Maze } from './design'
import { MODELS } from './library'
import { labyrinthAt } from './place'
import { Plan } from './Plan'
import { draw, lengthOf } from './shape'
import { PACE } from './walk'
import { unbroken } from './way'
import './labyrinth.css'

const Designer = lazy(() => import('./Designer').then(m => ({ default: m.Designer })))
/** The labyrinth in the floor: whether there is one, where it lies, and the door to the drawing board. */
export function LabyrinthPanel({ design: d, covered, meaning, onChange, onSee, onWalk }: { design: BayDesign; /** Seats stand on it. */ covered: boolean; meaning?: ReactNode; onChange: (p: Partial<BayDesign>) => void; onSee: () => void; onWalk: () => void }) {
  const [open, setOpen] = useState<'begin' | 'draw' | null>(null), l = useMemo(() => lay(d), [d]), on = d.labyrinth === 'yes', at = useMemo(() => labyrinthAt({ ...d, labyrinth: 'yes' }, l), [d, l]), z = at.maze, t = useMemo(() => draw(z, Math.max(1, at.r)), [z, at.r]), long = lengthOf(t.walked), one = unbroken(z), model = MODELS.find(m => sameWay(m.maze, z)), put = (p: Partial<Maze>) => onChange({ maze: writeMaze({ ...z, ...p }) })
  const wide = z.size ?? Math.min(12.9, at.most), most = Math.max(2.5, Math.floor(at.most * 10) / 10), slot = at.to > at.from ? z.along ?? Math.min(1, Math.max(0, (at.z - at.from) / (at.to - at.from))) : 0
  return <Panel name="labyrinth" title="Labyrinth" about="One way in the floor of the nave, turning back again and again until it comes to the middle. Begin from a real one or draw your own." meaning={meaning}>
    <SwitchRow label="Labyrinth in the floor" checked={on} onChange={v => onChange({ labyrinth: v ? 'yes' : 'no' })} />
    {on && <>
      <Plan z={z} label={model ? `The labyrinth of ${model.name}` : 'Your labyrinth'} />
      <div className="acts"><Button variant="primary" onClick={() => setOpen(d.maze ? 'draw' : 'begin')}>Draw a labyrinth</Button><Button onClick={onWalk} disabled={!one || !at.r}>Walk it</Button><Button onClick={onSee} disabled={!at.r}>See it from above</Button></div>
      {!at.r && <Notice state="fails" title="There is no room for it">The crossing is too small here. Lay it in the nave.</Notice>}
      {!one && <Notice state="fails" title="It does not lead to the middle whole" actions={<Button onClick={() => setOpen('draw')}>Mend it</Button>}>Part of the way is closed off and cannot be reached.</Notice>}
      {covered && <Notice title="Seats stand on it">It can only be walked when they are cleared. “Seats over the labyrinth” is in Seating.</Notice>}
      <Facts items={[['Pattern', model?.name ?? 'Your own'], ['Across', `${(at.r * 2).toFixed(1)} m`], ['Length of the way', `${long.toFixed(0)} m`], ['Walked slowly', `${Math.max(1, Math.round(long / PACE / 60))} min`]]} />
      <Slider label="Width" value={Math.min(wide, most)} min={2} max={most} step={0.1} show={`${(at.r * 2).toFixed(1)} m`} onChange={size => put({ size })} />
      <Row label="Where it lies" hint="Chartres, Amiens and Reims had theirs in the nave."><Segmented label="Where it lies" value={z.place} options={[{ value: 'nave', label: 'Nave' }, { value: 'crossing', label: 'Crossing' }]} onChange={place => put({ place })} /></Row>
      {z.place === 'nave' && at.to > at.from + 0.5 && <Slider label="From crossing to west door" value={slot} min={0} max={1} step={0.01} show={`${(at.z - l.g.a).toFixed(0)} m`} onChange={along => put({ along })} />}
      {d.maze && <Button onClick={() => onChange({ maze: '' })}>Back to Chartres</Button>}
    </>}
    <Suspense>{open && <Designer value={d.maze} room={at.most / 2} start={open} onChange={maze => onChange({ maze })} onClose={() => setOpen(null)} />}</Suspense>
  </Panel>
}
