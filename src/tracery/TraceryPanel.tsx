import { lazy, Suspense, useMemo, useState } from 'react'
import { ends } from '../build/front'
import type { BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { Button, Tile, Tiles } from '../ui/kit'
import { readTracery } from './design'
import { Rose } from './Rose'
import type { Where } from './Tracer'
import './tracery.css'

const Tracer = lazy(() => import('./Tracer').then(m => ({ default: m.Tracer })))
/** The door to the tracing floor, and what hangs in each place now. */
export function TraceryPanel({ design: d, onChange }: { design: BayDesign; onChange: (p: Partial<BayDesign>) => void }) {
  const [open, setOpen] = useState<Where | null>(null), size = useMemo(() => { const l = lay(d); return { roseWest: ends(d, l, 'west').R, roseArms: ends(d, l, 'transept').R } }, [d]), drawn = useMemo(() => ({ roseWest: readTracery(d.roseWest), roseArms: readTracery(d.roseArms) }), [d.roseWest, d.roseArms])
  return <div className="roses"><Button variant="primary" onClick={() => setOpen('roseWest')}>Draw a rose</Button>
    {(drawn.roseWest || drawn.roseArms) && <><Tiles label="Roses drawn" columns={2}>{([['roseWest', 'West front'], ['roseArms', 'Transepts']] as const).map(([k, name]) => <Tile key={k} picture={drawn[k] ? <Rose t={drawn[k]} /> : <span className="none">Wheel of petals</span>} onClick={() => setOpen(k)}>{name}</Tile>)}</Tiles><Button onClick={() => onChange({ roseWest: '', roseArms: '' })}>Back to the wheel of petals</Button></>}
    <Suspense>{open && <Tracer design={d} size={size} start={open} onChange={onChange} onClose={() => setOpen(null)} />}</Suspense>
  </div>
}
