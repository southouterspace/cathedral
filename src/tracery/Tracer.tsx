import { useEffect, useMemo, useRef, useState } from 'react'
import { numberSymbol } from '../model/symbols'
import { Button, Chips, Disclosure, Facts, Heading, IconButton, Notice, Panel, Quote, Row, Screen, Segmented, Slider, SwitchRow, Tile, Tiles } from '../ui/kit'
import { Board, type Held, type Tool } from './Board'
import { linesOf, MOST, PLAIN, readTracery, recount, writeTracery, type Edge, type Foils, type Tracery } from './design'
import { STARTS } from './library'
import { cuspOpening, removeStroke } from './moves'
import { coreOf, standOf, USUAL } from './relief'
import { Rose, Section } from './Rose'
import { barOn, solve, turns, within } from './solve'
import { chance, looks, vary } from './vary'
import './tracery.css'

export type Where = 'roseWest' | 'roseArms'
const PLACES: { value: Where; label: string }[] = [{ value: 'roseWest', label: 'West front' }, { value: 'roseArms', label: 'Transepts' }]
const TOOLS: { value: Tool; label: string; does: string }[] = [
  { value: 'pick', label: 'Pick', does: 'Click a line to move it, or an opening to cusp it.' }, { value: 'circle', label: 'Circle', does: 'Press where its middle goes and pull. A click repeats the last size.' },
  { value: 'curve', label: 'Curve', does: 'Pull from one place to another, then pull its middle to bend it.' }, { value: 'rub', label: 'Rub out', does: 'Click a piece, or sweep over several. Click it again to bring it back.' },
]
const FOILS = [['auto', 'Fit'], ['0', 'None'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['8', '8'], ['12', '12']].map(([value, label]) => ({ value, label })), foilsOf = (v: string): Foils => (v === 'auto' ? 'auto' : Number(v))
const EDGE_NAMES: { value: Edge; label: string }[] = [{ value: 'plain', label: 'Square' }, { value: 'splay', label: 'Splayed' }, { value: 'hollow', label: 'Hollow' }, { value: 'roll', label: 'Roll' }]
const FORWARD = 'How far this bar stands before the net of the cusps, on both faces. Bars that stand further forward seem to frame the others.'
type Page = 'begin' | 'draw' | 'vary'
const GROUPS = { wheel: 'Wheels', billings: 'After Billings' } as const

/** The tracing floor for rose windows. Everything is drawn once and the wheel repeats it, as Billings set out in 1851. */
export function Tracer({ design, size, start, onChange, onClose }: { design: Record<Where, string>; /** Half the width of each rose, in metres. */ size: Record<Where, number>; start: Where; onChange: (p: Partial<Record<Where, string>>) => void; onClose: () => void }) {
  const [where, setWhere] = useState(start), kept = design[where], [page, setPage] = useState<Page>(kept ? 'draw' : 'begin'), [tool, setTool] = useState<Tool>('pick'), [held, setHeld] = useState<Held>(null), [diagram, setDiagram] = useState(false)
  const saved = useMemo(() => readTracery(kept), [kept]), [draft, setDraft] = useState<Tracery | null>(null), t = draft ?? saved ?? STARTS[0].design, s = useMemo(() => solve(t), [t])
  useEffect(() => setDraft(null), [kept])
  const past = useRef<Record<Where, string[]>>({ roseWest: [], roseArms: [] }), ahead = useRef<Record<Where, string[]>>({ roseWest: [], roseArms: [] }), last = useRef({ at: 0, what: '' }), counted = useRef<{ from: Tracery; out: string } | null>(null)
  /** Keeps a design. One pull of a slider is one step back, however many values it passed through. */
  const keep = (next: Tracery | null, what = '') => {
    const text = writeTracery(next), now = Date.now(); if (text === kept) { setDraft(null); return }
    if (!what || what !== last.current.what || now - last.current.at > 900) { past.current[where].push(kept); if (past.current[where].length > 80) past.current[where].shift() }
    last.current = { at: now, what }; ahead.current[where] = []; onChange({ [where]: text })
  }
  const step = (from: typeof past, to: typeof past) => { const q = from.current[where].pop(); if (q === undefined) return; to.current[where].push(kept); last.current.what = ''; setHeld(null); setDraft(null); onChange({ [where]: q }) }
  const undo = () => step(past, ahead), redo = () => step(ahead, past), set = (p: Partial<Tracery>, what = '') => keep({ ...t, ...p }, what)
  // The number of repeats is always worked out from the design as it was before, so that nothing wears away on the way.
  const repeat = (n: number) => { if (counted.current?.out !== kept || !counted.current) counted.current = { from: t, out: '' }; const next = recount(counted.current.from, n); counted.current.out = writeTracery(next); setHeld(null); keep(next, 'n') }
  const mine = held && 'line' in held ? t.strokes[held.line] : undefined, cell = held && 'cell' in held ? s.cells.find(c => within(held.cell, c.outline)) : undefined, drop = () => { if (held && 'line' in held) { keep(removeStroke(t, held.line)); setHeld(null) } }
  const change = (p: object, what: string) => { if (held && 'line' in held) set({ strokes: t.strokes.map((x, i) => (i === held.line ? { ...x, ...p } : x)) }, what) }
  const cusp = (v: string) => { if (cell) keep(cuspOpening(t, s, cell, v === 'rest' ? 'rest' : foilsOf(v))) }
  const mineFoils = cell && t.own.findLast(o => turns(t).some(f => within(f(o.at), cell.outline)))

  const keys = useRef<(e: KeyboardEvent) => void>(() => {}); keys.current = e => {
    if ((e.target as Element).closest?.('input, [role="textbox"]')) return
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo() }
    else if (page === 'draw' && (e.key === 'Delete' || e.key === 'Backspace') && mine) { e.preventDefault(); drop() }
  }
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [])

  const open = s.cells.filter(c => c.holes.length), R = size[where] / (1 + s.half), least = open.length ? Math.min(...open.map(c => c.disc.r - s.half)) * R * 200 : 0, meaning = numberSymbol(t.n), other: Where = where === 'roseWest' ? 'roseArms' : 'roseWest'
  const usual = (k: { light?: boolean }) => (k.light ? USUAL.light : USUAL.line), out = (rise: number) => `${Math.round((standOf(t.relief, rise) - coreOf(t.relief)) * 100)} cm`
  const forward = (label: string, value: number, put: (v: number) => void) => t.relief > 0 && <Slider label={label} value={value} min={-1} max={1} step={0.05} show={out(value)} onChange={put} />
  const rings = { rim: true, ring: t.ring, eye: t.eye && linesOf({ ...t, ring: false, strokes: [] }).length > 0 }, RINGS = { rim: 'Rim', ring: 'Ring', eye: 'Middle' } as const
  const cuts = [...(['rim', 'ring', 'eye'] as const).filter(k => rings[k]).map(k => ({ name: RINGS[k], rise: t.stand[k] ?? USUAL[k] })), ...[...new Map(t.strokes.map(k => [`${k.rise ?? usual(k)} ${!!k.light}`, k])).values()].map(k => ({ name: k.light ? 'Thin' : 'Lines', rise: k.rise ?? usual(k), light: k.light, on: !!mine && (mine.rise ?? usual(mine)) === (k.rise ?? usual(k)) && !!mine.light === !!k.light }))].sort((a, b) => b.rise - a.rise).slice(0, 7)
  const begin = () => <Panel title="Begin from" about="Each is only a beginning. Everything in it can be moved, rubbed out or added to.">{(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map(g => <div className="set" key={g}>
    <Heading hint={g === 'billings' ? 'Made from the curves in the plates of R. W. Billings, The Power of Form Applied to Geometric Tracery, 1851. He drew a hundred designs on one diagram. The cusps follow a rule of ours, so these are not copies of his plates. Many of his shapes, and all that flow, are later than High Gothic.' : undefined}>{GROUPS[g]}</Heading>
    <Tiles label={GROUPS[g]} columns={5}>{STARTS.filter(x => x.group === g).map(x => <Tile key={x.id} title={x.note} picture={<Rose t={x.design} />} aria-pressed={writeTracery(x.design) === kept} onClick={() => { keep(x.design); setHeld(null); setPage('draw') }}>{x.name}</Tile>)}</Tiles>
  </div>)}</Panel>
  const draw = () => <div className="floor">
    <div className="work"><div className="tools"><Segmented label="Tool" value={tool} options={TOOLS} onChange={v => { setTool(v); if (v === 'rub') setHeld(null) }} /><small>{TOOLS.find(x => x.value === tool)!.does}</small></div>
      <Board value={t} tool={tool} held={held} diagram={diagram} onHold={setHeld} onDraft={setDraft} onDone={d => keep(d)} /></div>
    <div className="aside">
      {mine && <Panel title={mine.kind === 'circle' ? 'This circle' : 'This curve'} tools={<Button onClick={drop}>Remove</Button>}>
        {mine.kind === 'circle' ? <Slider label="Size" value={mine.r} min={0.03} max={1.2} step={0.005} show={`${(mine.r * 2 * R).toFixed(2)} m`} onChange={r => change({ r }, 'r')} /> : <><Slider label="Bend" value={mine.bend} min={-1.5} max={1.5} step={0.01} show={mine.bend === 0 ? 'straight' : undefined} onChange={bend => change({ bend }, 'bend')} /><SwitchRow label="Turns over halfway" hint="The curve bends one way and then the other, which makes an ogee. Flowing tracery of this kind is later than High Gothic." checked={!!mine.flow} onChange={flow => change({ flow }, '')} /></>}
        <SwitchRow label="Thinner bar" hint="A bar of the second order, lighter than the frame it stands in." checked={!!mine.light} onChange={light => change({ light }, '')} />
        {forward('Stands forward', mine.rise ?? usual(mine), rise => change({ rise }, 'rise'))}
      </Panel>}
      {cell && <Panel title={s.cells.filter(c => c.kin === cell.kin).length > 1 ? 'These openings' : 'This opening'}><Row label="Foils" hint="The leaves that the cusps cut in an opening."><Chips label="Foils of this opening" value={mineFoils ? String(mineFoils.foils) : 'rest'} options={[{ value: 'rest', label: 'As the others' }, ...FOILS]} onChange={cusp} /></Row><Facts items={[['Alike', s.cells.filter(c => c.kin === cell.kin).length], ['Across', `${Math.max(0, (cell.disc.r - s.half) * R * 2).toFixed(2)} m`]]} /></Panel>}
      <Panel title="Relief" about={t.relief ? undefined : 'The stone is flat. Raise the relief to set its bars before one another.'}>
        <Slider label="Relief" value={t.relief} min={0} max={1} step={0.05} show={t.relief ? `${Math.round(200 * Math.max(...s.bars.map(b => standOf(t.relief, b.rise))))} cm thick` : 'flat'} onChange={relief => set({ relief }, 'relief')} />
        {t.relief > 0 && <><Row label="Edges" hint="How the edges of every bar are worked. Hollows make soft shadows, and rolls catch a line of light."><Segmented label="Edges" value={t.edge} options={EDGE_NAMES} onChange={edge => set({ edge })} /></Row>
          <Section t={t} half={s.half * R} bars={cuts} />
          <Disclosure label="Rim, ring and middle">{(['rim', 'ring', 'eye'] as const).filter(k => rings[k]).map(k => <div key={k}>{forward(RINGS[k], t.stand[k] ?? USUAL[k], v => set({ stand: { ...t.stand, [k]: v } }, `stand ${k}`))}</div>)}</Disclosure>
          <small>{mine ? FORWARD : 'Pick a line to set it forward or back.'}</small></>}
      </Panel>
      <Panel title="The wheel">
        <Slider label="Repeats" value={t.n} min={3} max={MOST.n} step={1} show={String(t.n)} onChange={repeat} />
        <Row label="Each repeat is"><Segmented label="Each repeat is" value={t.way} options={[{ value: 'mirror', label: 'Mirrored' }, { value: 'whirl', label: 'Turned' }]} onChange={way => set({ way })} /></Row>
        <SwitchRow label="Ring of equal circles" hint="Billings’ one diagram: equal circles that touch each other and the rim." checked={t.ring} onChange={ring => set({ ring })} /><SwitchRow label="Circle in the middle" checked={t.eye} onChange={eye => set({ eye })} />
        <Slider label="Bars" value={t.bar} min={0.4} max={1.8} step={0.05} show={`${Math.round(barOn(t) * R * 100)} cm`} onChange={bar => set({ bar }, 'bar')} />
        <Row label="Foils"><Chips label="Foils of every opening" value={String(t.foils)} options={FOILS} onChange={v => set({ foils: foilsOf(v) })} /></Row>{t.foils !== 0 && <Slider label="Depth of the cusps" value={t.depth} min={0.1} max={1} step={0.05} show={`${Math.round(t.depth * 100)}%`} onChange={depth => set({ depth }, 'depth')} />}
        <SwitchRow label="Show the whole diagram" checked={diagram} onChange={setDiagram} />
        {s.loose.length > 0 && <Notice title="Some lines reach nothing">They are drawn in red and left out of the stone. Carry them on to another line.</Notice>}
        {t.strokes.length >= MOST.strokes && <Notice title="The board is full">{`A design holds ${MOST.strokes} lines. Remove one to draw another.`}</Notice>}
        <Facts items={[['Openings', open.length], ['Shapes', new Set(open.map(c => c.kin)).size], ['Smallest light', `${Math.max(0, least).toFixed(0)} cm`]]} />
        {meaning && <Disclosure label={`What ${t.n} has meant`}><Quote title={meaning.title} text={meaning.text} quote={meaning.quote} source={meaning.source} /></Disclosure>}
      </Panel>
    </div>
  </div>
  const show = { begin, draw, vary: () => <Vary t={t} onChoose={d => { keep(d); setHeld(null) }} /> }
  const NAMES: Record<Page, string> = { begin: 'Begin', draw: 'Draw', vary: 'Variations' }
  return <Screen className="tracer" title="Rose windows" open onOpen={o => { if (!o) onClose() }} page={page} onPage={setPage} pages={(Object.keys(NAMES) as Page[]).map(id => ({ id, name: NAMES[id], show: id === page && <div className="leaf">{show[id]()}</div> }))}
    tools={<><Segmented label="Which rose" value={where} options={PLACES} onChange={w => { setWhere(w); setDraft(null); setHeld(null); if (!design[w]) setPage('begin') }} /><Button disabled={!kept || design[other] === kept} onClick={() => onChange({ [other]: kept })}>Use in both</Button><IconButton icon="undo" label="Undo" disabled={!past.current[where].length} onClick={undo} /><IconButton icon="redo" label="Redo" disabled={!ahead.current[where].length} onClick={redo} /></>} />
}

/** Many faces on the same bones. They are worked out one at a time, so that the page never waits. */
function Vary({ t, onChoose }: { t: Tracery; onChoose: (t: Tracery) => void }) {
  const [from, setFrom] = useState<'mine' | 'bare'>('mine'), [seed, setSeed] = useState(1), [base, setBase] = useState(t), [found, setFound] = useState<Tracery[]>([]), [done, setDone] = useState(false), chosen = writeTracery(t)
  useEffect(() => {
    setFound([]); setDone(false); const rnd = chance(seed * 97 + base.n), seen = new Set<string>(), out: Tracery[] = [], root: Tracery = from === 'mine' ? base : { ...PLAIN, n: base.n, eye: false, bar: base.bar, foils: base.foils, depth: base.depth, relief: base.relief, edge: base.edge, stand: base.stand }; let tries = 0, timer = 0
    const go = () => {
      const until = performance.now() + 12
      do { tries++; const v = vary(root, rnd), k = v && looks(v); if (v && k && !seen.has(k)) { seen.add(k); out.push(v); setFound([...out]) } } while (performance.now() < until && out.length < 12)
      if (out.length < 12 && tries < 700) timer = window.setTimeout(go, 8); else setDone(true)
    }
    timer = window.setTimeout(go, 0); return () => clearTimeout(timer)
  }, [base, from, seed])
  return <Panel title="Variations" about="“So many varied faces having the same bones.” Each keeps every line of the design it grows from, and adds one to three more with sizes the diagram already holds." tools={<><Segmented label="Grow from" value={from} options={[{ value: 'mine', label: 'My design' }, { value: 'bare', label: 'The bare ring' }]} onChange={v => { setFrom(v); setBase(t) }} /><Button onClick={() => setBase(t)} disabled={from === 'bare' || writeTracery(base) === chosen}>Grow from the chosen one</Button><Button variant="primary" onClick={() => setSeed(seed + 1)}>Draw others</Button></>}>
    <Tiles label="Variations" columns={4}>{found.map((v, i) => <Tile key={`${seed} ${i}`} picture={<Rose t={v} />} aria-pressed={writeTracery(v) === chosen} aria-label={`Variation ${i + 1}`} onClick={() => onChoose(v)}>{''}</Tile>)}</Tiles>
    {done && found.length < 12 && <p className="fact">{found.length ? 'These are all that were found this time.' : 'This design is too full to add to. Grow from the bare ring, or remove a line.'}</p>}
  </Panel>
}
