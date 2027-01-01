import { useRef, useState } from 'react'
import { derive, type BayDesign } from '../model/params'
import { download } from '../model/store'
import { Button, Disclosure, Notice, NumberField, Panel, Segmented, Slider, Tile, Tiles } from '../ui/kit'
import type { SetMasonry } from './Controls'
import type { MasonryDesign } from './design'
import { Mini } from './Drawings'
import { criticise, mirrored, MOST_NODES, outline, TEMPLATES, templateOf, tidy, toDxf, toSvg, type Node, type Profile, type TemplateKind } from './profile'

const KINDS: { value: TemplateKind; label: string }[] = [{ value: 'rib', label: 'Ribs' }, { value: 'arch', label: 'Arcade' }, { value: 'string', label: 'String courses' }]
/** The depth each template is cut to in this church, in metres. */
export const depthOf = (d: BayDesign, kind: TemplateKind) => { const g = derive(d); return kind === 'rib' ? g.rib * 0.85 : kind === 'arch' ? Math.min(0.22, g.arcHalf * 0.09) * 0.95 : 0.3 * d.stringSize }

/** The tracing floor: a template is taken from the wall, bent to the mason's own line, and sent to be cut. */
export function Templates({ d, m, set, mark }: { d: BayDesign; m: MasonryDesign; set: SetMasonry; mark: () => void }) {
  const [kind, setKind] = useState<TemplateKind>('rib'), [at, setAt] = useState(1), svg = useRef<SVGSVGElement>(null), held = useRef<number | null>(null)
  const mine = m[kind], p = mine ?? TEMPLATES[kind][0].nodes, size = depthOf(d, kind), own = templateOf(kind, mine), i = Math.min(at, p.length - 1), node = p[i], string = kind === 'string', name = `${KINDS.find(k => k.value === kind)!.label} template`
  const put = (q: Profile) => set({ [kind]: tidy(kind, q) }), change = (k: number, c: Partial<Node>) => put(p.map((n, j) => (j === k ? { ...n, ...c } : n)))
  const S = 400, sx = (x: number) => (string ? 90 : 420) + x * S, sy = (y: number) => (string ? 440 - y * S : 40 + y * S), all = string ? p : mirrored(p), line = outline(all, Math.PI / 24), notes = criticise(kind, p, size)
  const move = (e: React.PointerEvent) => { const k = held.current; if (k === null) return; const b = svg.current!.getScreenCTM()!, x = ((e.clientX - b.e) / b.a - sx(0)) / S, y = string ? (440 - (e.clientY - b.f) / b.d) / S : ((e.clientY - b.f) / b.d - 40) / S; change(k, { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 }) }
  const add = () => { mark(); const a = p[i], b = p[Math.min(i + 1, p.length - 1)], mid = outline([a, b])[Math.floor((outline([a, b]).length - 1) / 2)], [x, y] = a.bulge && mid !== undefined ? mid : [(a.x + b.x) / 2, (a.y + b.y) / 2], half = Math.tan(Math.atan(a.bulge) / 2); put([...p.slice(0, i), { ...a, bulge: half }, { x, y, bulge: half }, ...p.slice(i + 1)]); setAt(i + 1) }
  const mmOf = (v: number) => Math.round(v * size * 10000) / 10, fixed = i === 0 || i === p.length - 1, file = (own?.name ?? 'own').toLowerCase().replace(/\W+/g, '-')
  return <Panel title="Moulding templates" about="Drag a point. Pick a curve to bend it. The mirrored half follows." tools={<><Button onClick={() => download(`${kind}-${file}.svg`, new Blob([toSvg(kind, p, size, `${name}, ${own?.name ?? 'own drawing'}`)], { type: 'image/svg+xml' }))}>Full size, to print</Button><Button onClick={() => download(`${kind}-${file}.dxf`, new Blob([toDxf(kind, p, size)], { type: 'application/dxf' }))}>DXF, to cut</Button></>}>
    <Segmented label="Template for" value={kind} options={KINDS} onChange={k => { setKind(k); setAt(1) }} />
    <Tiles label="Templates on the wall" columns={TEMPLATES[kind].length + 1 < 6 ? 6 : TEMPLATES[kind].length + 1}><Tile aria-pressed={!mine} title="Keep the shape the church has without a template" picture={<svg className="mini" viewBox="0 0 1.8 1.2" aria-hidden><path className="none" d="M.5 .2H1.3V1H.5Z" /></svg>} onClick={() => { mark(); set({ [kind]: null }) }}>As it was</Tile>{TEMPLATES[kind].map(t => <Tile key={t.id} aria-pressed={own?.id === t.id} title={t.note} picture={<Mini kind={kind} p={t.nodes} />} onClick={() => { mark(); set({ [kind]: t.nodes }); setAt(1) }}>{t.name}</Tile>)}</Tiles>
    <div className="pair wide">
      <svg ref={svg} className="floor" viewBox="0 0 840 480" role="group" aria-label={name} data-off={!mine} onPointerMove={move} onPointerUp={() => { held.current = null }} onPointerCancel={() => { held.current = null }}>
        {Array.from({ length: 21 }, (_, k) => <path key={k} className={k % 5 ? 'grid' : 'grid five'} d={`M${k * 42} 0V480${k < 13 ? `M0 ${k * 40}H840` : ''}`} />)}
        {string ? <rect className="stone" x="0" y="0" width="90" height="480" /> : <path className="axis" d="M420 10V470" />}
        <path className="stone" d={`M${line.map(([x, y]) => `${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join('L')}Z`} />
        {p.slice(0, -1).map((n, k) => <path key={k} className={k === i ? 'curve on' : 'curve'} d={`M${outline([n, p[k + 1]], Math.PI / 24).map(([x, y]) => `${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join('L')}`} onPointerDown={() => setAt(k)} />)}
        {p.map((n, k) => <circle key={k} className={k === i ? 'on' : ''} cx={sx(n.x)} cy={sy(n.y)} r="7" role="button" tabIndex={0} aria-label={`Point ${k + 1}, ${mmOf(n.x)} by ${mmOf(n.y)} millimetres`} aria-pressed={k === i} onFocus={() => setAt(k)} onPointerDown={e => { e.currentTarget.ownerSVGElement!.setPointerCapture(e.pointerId); mark(); held.current = k; setAt(k) }}
          onKeyDown={e => { const s = e.shiftKey ? 0.05 : 0.01, q = ({ ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, string ? s : -s], ArrowDown: [0, string ? -s : s] } as Record<string, number[]>)[e.key]; if (q) { e.preventDefault(); mark(); change(k, { x: n.x + q[0], y: n.y + q[1] }) } }} />)}
      </svg>
      <div className="aside">
        {i < p.length - 1 && <Slider label="Bend of this curve" value={node.bulge} min={-1} max={1.3} step={0.01} show={Math.abs(node.bulge) < 0.02 ? 'straight' : `${node.bulge > 0 ? 'round' : 'hollow'}, ${Math.round((Math.abs(Math.atan(node.bulge)) * 4 * 180) / Math.PI)}°`} onChange={v => { if (!held.current) change(i, { bulge: Math.abs(v) < 0.02 ? 0 : v }) }} />}
        <div className="row"><NumberField label={string ? 'Out, mm' : 'From the middle, mm'} value={mmOf(node.x)} step={1} onCommit={v => { mark(); change(i, { x: v / 1000 / size }) }} /><NumberField label={string ? 'Up, mm' : 'Down, mm'} value={mmOf(node.y)} step={1} onCommit={v => { mark(); change(i, { y: v / 1000 / size }) }} /></div>
        <div className="row"><Button disabled={p.length >= MOST_NODES || i >= p.length - 1} onClick={add}>Add a point</Button><Button disabled={fixed || p.length <= 3} onClick={() => { mark(); put(p.filter((_, k) => k !== i)); setAt(Math.max(1, i - 1)) }}>Take it away</Button></div>
        <small>{Math.round(size * 1000)} mm deep in this church.</small>
        {notes.map(n => <Notice key={n.id}>{n.text}</Notice>)}
        <Disclosure label="What the names mean">{TEMPLATES[kind].map(t => <p key={t.id}><b>{t.name}.</b> {t.note}</p>)}</Disclosure>
      </div>
    </div>
  </Panel>
}
