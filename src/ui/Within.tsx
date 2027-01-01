import { useEffect, useRef, useState } from 'react'
import type { BelfryDesign } from '../belfry/design'
import type { Scope } from '../build/church'
import { SOLID, WITHIN, type BayDesign } from '../model/params'
import { isHidden, making } from '../structure/core'
import type { Reach } from '../structure/reach'
import type { Trial } from '../structure/trials'
import { Hand, latest } from '../work/client'
import { metres } from './Dials'
import { Button, Facts, Heading, Hint, quiet, Status } from './kit'

const count = (n: number) => (n >= 100 ? Math.round(n / 10) * 10 : Math.round(n)).toLocaleString('en')

const ORNAMENT = 'Carried from within, the flying buttresses are ornament: keep them, reshape them or leave them out. Each part has its own choice under Inside.'
const Fine = ({ about, children }: { about: string; children: string }) => (quiet ? <Hint about={about}>{children}</Hint> : <small>{children}</small>)

/** What the hidden structure changes: how far the church can go, and what it takes to build. */
export function Within({ design, scope, belfry, onChange, onShow }: { design: BayDesign; scope: Scope; belfry: BelfryDesign | null; onChange: (p: Partial<BayDesign>) => void; onShow: () => void }) {
  const [far, setFar] = useState<{ now: Reach; stone: Reach } | null>(null), ask = useRef<((d: { d: BayDesign; scope: Scope; belfry: BelfryDesign | null }) => void) | null>(null)
  useEffect(() => { const h = new Hand(); ask.current = latest(a => h.run('reach', a.d, a.scope, a.belfry), setFar); return () => h.end() }, [])
  const [borne, setBorne] = useState<{ trials: Trial[]; senses: { daylight: number; echo: number } } | null>(null), test = useRef<((d: { d: BayDesign; belfry: BelfryDesign | null }) => void) | null>(null)
  useEffect(() => { const h = new Hand(); test.current = latest(a => h.run('trials', a.d, a.belfry), setBorne); return () => h.end() }, [])
  useEffect(() => { const t = setTimeout(() => { ask.current?.({ d: design, scope, belfry }); test.current?.({ d: design, belfry }) }, 250); return () => clearTimeout(t) }, [design, scope, belfry])
  const hidden = isHidden(design), all = (Object.keys(WITHIN) as (keyof typeof WITHIN)[]).every(k => design[k] === WITHIN[k]), stone = making({ ...design, ...SOLID }), now = making(design)
  const far1 = (r: Reach, k: keyof Reach) => (r[k] ? <>{r[k]} pieds<small>{metres(r[k])}</small></> : 'Not safe as drawn')
  return <section className="making">
    {!quiet && <p>{hidden ? 'The church looks the same. What is inside decides how high and how wide it may go.' : 'All of it is solid, as the period built. A core of precast concrete or steel can stand inside the stone and carry the load, or tendons can hold the stone itself together.'}</p>}
    <div className="row"><Button variant="primary" disabled={all} onClick={() => onChange(WITHIN)}>Carry it from within</Button><Button disabled={!hidden} onClick={() => onChange(SOLID)}>Solid stone</Button></div>
    {quiet ? hidden && <div className="fact"><Button onClick={onShow}>See it in section</Button><Hint about="the structure inside">Blue is concrete, orange is steel and brown is timber. The flying buttresses are ornament now: keep them, reshape them or leave them out.</Hint></div>
      : <p className="fact">{ORNAMENT}{hidden && <> <Button onClick={onShow}>See it in section</Button> Blue is concrete, orange is steel and brown is timber.</>}</p>}
    <table><thead><tr><th /><th>Solid</th><th>Now</th></tr></thead><tbody>
      <tr><th>Highest vault<Fine about="the highest vault">Every thickness left as it is</Fine></th><td>{far ? far1(far.stone, 'height') : '…'}</td><td>{far ? far1(far.now, 'height') : '…'}</td></tr>
      <tr><th>Widest nave<Fine about="the widest nave">At its present height</Fine></th><td>{far ? far1(far.stone, 'span') : '…'}</td><td>{far ? far1(far.now, 'span') : '…'}</td></tr>
      <tr><th>Stone to cut<Fine about="the stone to cut">For one bay, both sides</Fine></th><td>{count(stone.stone)} m³</td><td>{count(now.stone)} m³</td></tr>
      <tr><th>Pieces to set<Fine about="the pieces to set">Blocks by hand, castings and pressed stone by crane</Fine></th><td>{count(stone.blocks)} blocks</td><td>{now.pieces ? <>{count(now.pieces)} by crane{now.blocks > 5 && <small>and {count(now.blocks)} blocks</small>}</> : `${count(now.blocks)} blocks`}</td></tr>
    </tbody></table>
    <Heading hint="Set how hard the ground may shake, how long a fire may burn and how many years it must last, above. At 0 nothing is asked and nothing is judged. Each is an estimate by hand, not a basis for building.">What it is asked to bear</Heading>
    {borne && borne.trials.length > 0 && <ul className="stands" aria-label="What it is asked to bear">{borne.trials.map(t => { const why = `${t.why}${t.status !== 'stands' ? ` ${t.fix}` : ''}`; return <li key={t.id}><Status state={t.status} /><span><b>{t.label}</b>{quiet && t.status === 'stands' ? <Hint about={t.label}>{why}</Hint> : <small>{why}</small>}</span></li> })}</ul>}
    {borne && scope === 'church' && <Facts items={[['Daylight, of the light outside', `${borne.senses.daylight.toFixed(1)}%`], ['Echo in the empty church', `${borne.senses.echo.toFixed(1)} s`]]} />}
    {!quiet && <p className="fact">Stone over a hidden frame is an old friend. Riverside Church in New York hangs limestone on steel, and since 1927 the roof of Reims has stood on reinforced concrete.</p>}
  </section>
}
