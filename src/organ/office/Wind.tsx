import { useMemo } from 'react'
import { chestOf, touchOf, trunkFor } from '../action'
import { windOf, type Division, type OrganDesign } from '../design'
import { Button, Facts, Heading, Panel, Row, Segmented, Slider } from '../../ui/kit'
import { noteName, Num } from '../parts'
import { demand, supply } from '../pipes'
import { AT_C } from '../stops'
import type { Desk } from './desk'

const TINTS = ['#d6a84c', '#7fa8dc', '#dd8068', '#86c29a', '#b99be0', '#c9c2b2', '#e0c6a0']
/** Wind and action: pressure for each keyboard, chests, trunks, pallets, and the weight the finger finds. */
export function Wind({ k }: { k: Desk }) {
  const { o } = k, touch = useMemo(() => touchOf(o), [o]), need = demand(o), give = supply(o), set = (d: Division, p: Partial<Division>) => k.edit({ ...o, divisions: o.divisions.map(q => (q === d ? { ...q, ...p } : q)) }), change = (p: Partial<OrganDesign>) => k.edit({ ...o, ...p })
  const W = 860, H = 250, top = Math.max(300, ...touch.flatMap(t => t.pallets.map(p => t.coupled(p.key)))) * 1.08, x = (key: number) => 46 + ((key - 36) / 60) * (W - 190), y = (g: number) => 10 + (1 - g / top) * (H - 36), keys = Array.from({ length: 61 }, (_, i) => 36 + i), path = (d: Division, f: (key: number) => number) => keys.filter(q => q >= d.from && q <= d.to && f(q) > 0).map((q, i) => `${i ? 'L' : 'M'}${x(q).toFixed(1)} ${y(f(q)).toFixed(1)}`).join('')
  return <Panel title="Wind and keys">
    <Facts items={[['Full organ asks for', `${Math.round(need)} l/s`], ['The bellows give', `${Math.round(give)} l/s`]]} />
    <div className="row"><Row label="Pressure"><Num label="Pressure of the whole organ" value={o.wind} digits={0} min={20} max={400} onSet={v => change({ wind: v })} unit="mm" /></Row><Row label="Bellows"><Num label="Number of bellows" value={o.bellows} digits={0} min={1} max={60} onSet={v => change({ bellows: Math.round(v) })} /></Row><Row label="Each of"><Num label="Area of each bellows" value={o.bellowsArea} step={0.1} min={0.3} max={12} onSet={v => change({ bellowsArea: v })} unit="m²" /></Row><div className="give" onPointerDownCapture={k.mark}><Slider label="Give" min={0} max={1} step={0.05} value={o.give} onChange={v => k.put({ ...o, give: v })} /></div>
      <Row label="Action" hint="Trackers pull each pallet straight from the key. The lever, from 1839, lets the wind do it."><Segmented label="Action" value={o.action ?? 'tracker'} options={[{ value: 'tracker', label: 'Trackers' }, { value: 'lever', label: 'Pneumatic lever' }]} onChange={v => change({ action: v === 'lever' ? 'lever' : undefined })} /></Row></div>
    <div className="scroll"><table><thead><tr><th>Keyboard</th><th>Pressure, mm</th><th>Both hands full, l/s</th><th>Trunk, cm</th><th>Chest, m</th><th>Channels</th><th>Coupled to it</th></tr></thead><tbody>{o.divisions.map(d => { const q = demand({ ...o, divisions: [d], couplers: [] }), t = trunkFor(q, windOf(o, d)), c = d.stops.length ? chestOf(o, d) : null, join = touch.find(z => z.division === d)!.joined; return <tr key={d.id}><th>{d.name}</th><td><Num label={`Pressure of the ${d.name}`} value={windOf(o, d)} digits={0} min={20} max={400} onSet={v => set(d, { wind: v === o.wind ? undefined : v })} />{d.wind !== undefined && <Button variant="ghost" onClick={() => set(d, { wind: undefined })}>As the rest</Button>}</td><td>{Math.round(q)}</td><td>{q ? `${Math.ceil(t.side * 100)} × ${Math.ceil(t.side * 100)}` : ''}</td><td>{c ? `${c.length.toFixed(2)} × ${c.depth.toFixed(2)}` : 'none'}</td><td>{c?.channels ?? 0}</td><td>{join.join(', ') || 'nothing'}</td></tr> })}</tbody></table></div>
    <Heading hint={`A broken line is the same keyboard with everything coupled to it. ${o.action === 'lever' ? 'The lever leaves about 60 grams at every key.' : 'Steps are where a key pulls one pallet fewer.'}`}>Weight of each key, in grams</Heading>
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Weight of the keys from the lowest to the highest">
      {[0, 100, 200, 300, 400, 500, 600, 800, 1000].filter(g => g < top).map(g => <g key={g}><line x1="46" x2={W - 144} y1={y(g)} y2={y(g)} /><text x="40" y={y(g) + 4} className="end">{g}</text></g>)}{AT_C.map(c => <g key={c}><line x1={x(c)} x2={x(c)} y1="10" y2={H - 26} /><text x={x(c)} y={H - 9} className="mid">{noteName(c)}</text></g>)}
      {touch.map((t, i) => <g key={t.division.id} style={{ color: TINTS[i % 7] }}><path className="tint" d={path(t.division, t.at)} />{t.joined.length > 0 && o.action !== 'lever' && <path className="tint dash" d={path(t.division, t.coupled)} />}<text x={W - 136} y={24 + i * 17} className="tinted">{t.division.name}</text></g>)}
    </svg>
    <Heading hint="A key that would take more than 200 grams gets a second or a third pallet, opening one after another. Springs and friction come on top. Trunks lose a fortieth of the pressure, which is our own rule.">Pallets</Heading>
    <div className="scroll"><table><thead><tr><th>Keyboard</th><th>Key</th><th>Openings fed, mm²</th><th>Way needed, mm²</th><th>Pallets</th><th>Opening, mm</th><th>Fall, mm</th><th>To break, g</th></tr></thead><tbody>{touch.flatMap(t => t.pallets.filter(p => p.key % 12 === 0 || p.key === t.division.from).map((p, i, a) => <tr key={t.division.id + p.key}>{i === 0 && <th rowSpan={a.length}>{t.division.name}</th>}<td>{noteName(p.key)}</td><td>{Math.round(p.load)}</td><td>{Math.round(p.need)}</td><td>{p.count}</td><td>{Math.round(p.length * 1000)} × {(p.width * 1000).toFixed(0)}</td><td>{(p.fall * 1000).toFixed(1)}</td><td>{Math.round(p.pluck)}</td></tr>))}</tbody></table></div>
    <p className="aside">Sized by <a href="https://colinpykett.org.uk/calculating_pallet_size.htm" target="_blank" rel="noreferrer">Colin Pykett’s rule</a>.</p>
  </Panel>
}
