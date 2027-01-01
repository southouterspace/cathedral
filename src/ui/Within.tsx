import { useEffect, useRef, useState } from 'react'
import type { BelfryDesign } from '../belfry/design'
import type { Scope } from '../build/church'
import { SOLID, WITHIN, type BayDesign } from '../model/params'
import { isHidden, making } from '../structure/core'
import type { Reach } from '../structure/reach'
import { Hand, latest } from '../work/client'
import { metres } from './Dials'
import { Button, Hint, quiet } from './kit'

const count = (n: number) => (n >= 100 ? Math.round(n / 10) * 10 : Math.round(n)).toLocaleString('en')

const ORNAMENT = 'Carried from within, the flying buttresses are ornament: keep them, reshape them or leave them out. Each part has its own choice under Inside.'
const Fine = ({ about, children }: { about: string; children: string }) => (quiet ? <Hint about={about}>{children}</Hint> : <small>{children}</small>)

/** What the hidden structure changes: how far the church can go, and what it takes to build. */
export function Within({ design, scope, belfry, onChange, onShow }: { design: BayDesign; scope: Scope; belfry: BelfryDesign | null; onChange: (p: Partial<BayDesign>) => void; onShow: () => void }) {
  const [far, setFar] = useState<{ now: Reach; stone: Reach } | null>(null), ask = useRef<((d: { d: BayDesign; scope: Scope; belfry: BelfryDesign | null }) => void) | null>(null)
  useEffect(() => { const h = new Hand(); ask.current = latest(a => h.run('reach', a.d, a.scope, a.belfry), setFar); return () => h.end() }, [])
  useEffect(() => { const t = setTimeout(() => ask.current?.({ d: design, scope, belfry }), 250); return () => clearTimeout(t) }, [design, scope, belfry])
  const hidden = isHidden(design), all = (Object.keys(WITHIN) as (keyof typeof WITHIN)[]).every(k => design[k] === WITHIN[k]), stone = making({ ...design, ...SOLID }), now = making(design)
  const far1 = (r: Reach, k: keyof Reach) => (r[k] ? <>{r[k]} pieds<small>{metres(r[k])}</small></> : 'Not safe as drawn')
  return <section className="making">
    {!quiet && <p>{hidden ? 'The church looks the same. What is inside decides how high and how wide it may go.' : 'All of it is solid, as the period built. A core of precast concrete or steel can stand inside the stone and carry the load.'}</p>}
    <div className="row"><Button variant="primary" disabled={all} onClick={() => onChange(WITHIN)}>Carry it from within</Button><Button disabled={!hidden} onClick={() => onChange(SOLID)}>Solid stone</Button></div>
    {quiet ? hidden && <div className="fact"><Button onClick={onShow}>See it in section</Button><Hint about="the structure inside">Blue is concrete, orange is steel and brown is timber. The flying buttresses are ornament now: keep them, reshape them or leave them out.</Hint></div>
      : <p className="fact">{ORNAMENT}{hidden && <> <Button onClick={onShow}>See it in section</Button> Blue is concrete, orange is steel and brown is timber.</>}</p>}
    <table><thead><tr><th /><th>Solid</th><th>Now</th></tr></thead><tbody>
      <tr><th>Highest vault<Fine about="the highest vault">Every thickness left as it is</Fine></th><td>{far ? far1(far.stone, 'height') : '…'}</td><td>{far ? far1(far.now, 'height') : '…'}</td></tr>
      <tr><th>Widest nave<Fine about="the widest nave">At its present height</Fine></th><td>{far ? far1(far.stone, 'span') : '…'}</td><td>{far ? far1(far.now, 'span') : '…'}</td></tr>
      <tr><th>Stone to cut<Fine about="the stone to cut">For one bay, both sides</Fine></th><td>{count(stone.stone)} m³</td><td>{count(now.stone)} m³</td></tr>
      <tr><th>Pieces to set<Fine about="the pieces to set">Blocks by hand, castings by crane</Fine></th><td>{count(stone.blocks)} blocks</td><td>{now.pieces ? <>{count(now.pieces)} castings{now.blocks > 5 && <small>and {count(now.blocks)} blocks</small>}</> : `${count(now.blocks)} blocks`}</td></tr>
    </tbody></table>
    {!quiet && <p className="fact">Stone over a hidden frame is an old friend. Riverside Church in New York hangs limestone on steel, and since 1927 the roof of Reims has stood on reinforced concrete.</p>}
  </section>
}
