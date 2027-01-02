import { useEffect, useMemo, useRef, useState } from 'react'
import { numberSymbol } from '../model/symbols'
import { Button, Disclosure, Facts, IconButton, Notice, OptionCard, Panel, Quote, Row, Screen, Segmented, Slider, SwitchRow, Tile, Tiles } from '../ui/kit'
import { Board } from './Board'
import { coreLeast, coreOf, LEAST, MOST, sameWay, WIDEST_CORE, writeMaze, type Maze } from './design'
import { Guide } from './Guide'
import { MODELS, mazeOf } from './library'
import { Plan } from './Plan'
import { draw, lengthOf } from './shape'
import { PACE } from './walk'
import { bends, join, selfSame, trace } from './way'
import { chance, fresh, invent } from './vary'
import './labyrinth.css'

type Page = 'begin' | 'draw' | 'vary' | 'guide'
const NAMES: Record<Page, string> = { begin: 'Begin', draw: 'Draw', vary: 'Variations', guide: 'Guide' }
/** What is chosen of stone, size and place stays when another way is taken up. */
const laidAs = (way: Maze, z: Maze): Maze => ({ ...z, rings: way.rings, arms: way.arms, turns: way.turns, first: way.first, last: way.last })

/** The floor on which a labyrinth is drawn: begin from a real one, turn the way where one likes, or look through others. */
export function Designer({ value, room, start = 'begin', onChange, onClose }: { value: string; /** Half the widest that the church has room for, in metres. */ room: number; start?: Page; onChange: (maze: string) => void; onClose: () => void }) {
  const z = useMemo(() => mazeOf(value), [value]), [page, setPage] = useState<Page>(start), [whole, setWhole] = useState(true), [way, setWay] = useState(true), R = Math.min(z.size === null ? 6.45 : z.size / 2, room)
  const past = useRef<string[]>([]), ahead = useRef<string[]>([]), last = useRef({ at: 0, what: '' })
  /** Keeps a design. One pull of a slider is one step back, however many values it passed through. */
  const keep = (next: Maze, what = '') => {
    const text = writeMaze(next), now = Date.now(); if (text === value) return
    if (!what || what !== last.current.what || now - last.current.at > 900) { past.current.push(value); if (past.current.length > 80) past.current.shift() }
    last.current = { at: now, what }; ahead.current = []; onChange(text)
  }
  const step = (from: typeof past, to: typeof past) => { const q = from.current.pop(); if (q === undefined) return; to.current.push(value); last.current.what = ''; onChange(q) }, set = (p: Partial<Maze>, what = '') => keep({ ...z, ...p }, what)
  const keys = useRef<(e: KeyboardEvent) => void>(() => {}); keys.current = e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !(e.target as Element).closest?.('input, [role="textbox"]')) { e.preventDefault(); if (e.shiftKey) step(ahead, past); else step(past, ahead) } }
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [])

  const t = useMemo(() => trace(z), [z]), d = useMemo(() => draw(z, R), [z, R]), long = lengthOf(d.walked), least = coreLeast(z), model = MODELS.find(m => sameWay(m.maze, z)), meaning = numberSymbol(z.arms), [none, setNone] = useState('')
  const count = (rings: number, arms: number) => { const known = MODELS.find(m => m.maze.rings === rings && m.maze.arms === arms), m = known ? laidAs(known.maze, z) : fresh(z, rings, arms); setNone(m ? '' : `No good way was found for ${rings} rings and ${arms} axes. Take more rings or fewer axes.`); if (m) keep(m, 'count') }
  const begin = () => <Panel title="Begin from" about="Real labyrinths, drawn from published plans. Each is only a beginning, and everything in it can be changed."><div className="models">{MODELS.map(m => <OptionCard key={m.id} picture={<Plan z={m.maze} />} title={m.name} note={<>{m.where}. {m.about}</>} aria-pressed={writeMaze(m.maze) === writeMaze(z)} onClick={() => { keep({ ...m.maze, size: m.maze.size !== null && m.maze.size / 2 > room ? null : m.maze.size, place: z.place, along: z.along }); setPage('draw') }} />)}</div></Panel>
  const drawing = () => <div className="floor">
    <div className="work"><small>Every dot is a place where the way can turn. Rest on one to see the new way, and click to take it.</small><Board value={z} R={R} whole={whole} way={way} onDone={m => keep(m)} />
      {t.loops.length > 0 && <Notice state="fails" title={t.loops.length > 1 ? `${t.loops.length} parts are closed off` : 'A part is closed off'} actions={<Button onClick={() => keep(join(z))}>Join it to the way</Button>}>The red ring cannot be reached from outside. A click on a gold dot joins it too.</Notice>}</div>
    <div className="aside">
      <Panel title="The way">
        <Slider label="Rings" value={z.rings} min={LEAST.rings} max={MOST.rings} step={1} show={String(z.rings)} onChange={v => count(v, z.arms)} />
        <Slider label="Axes" value={z.arms} min={LEAST.arms} max={MOST.arms} step={1} show={String(z.arms)} onChange={v => count(z.rings, v)} />
        {none && <Notice title="No way found">{none}</Notice>}
        <SwitchRow label="Keep it one way" hint="After each change the rest of the way is mended, as near to your hand as it can be. Switch it off to make every turn yourself." checked={whole} onChange={on => { setWhole(on); if (on && t.loops.length) keep(join(z)) }} />
        <SwitchRow label="Show the thread" hint="The red line is the way as it is walked. It is not laid in the floor." checked={way} onChange={setWay} />
        <Row label="First turn to the"><Segmented label="First turn to the" value={z.hand} options={[{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }]} onChange={hand => set({ hand })} /></Row>
        <Facts items={[['Length of the way', `${long.toFixed(0)} m`], ['Walked slowly', `${Math.max(1, Math.round(long / PACE / 60))} min`], ['Turns', bends(t)], ['Width to walk on', `${Math.round(d.m.path * 100)} cm`], ['The same walked outwards', selfSame(z) ? 'Yes' : 'No']]} />
        {d.m.path < 0.28 && <Notice title="The way is narrow">At Chartres there are 34 cm to walk on. Take fewer rings, a thinner line or a wider labyrinth.</Notice>}
        {meaning && <Disclosure label={`What ${z.arms} has meant`}><Quote title={meaning.title} text={meaning.text} quote={meaning.quote} source={meaning.source} /></Disclosure>}
      </Panel>
      <Panel title="The stones">
        <Row label="Outline"><Segmented label="Outline" value={z.outline} options={[{ value: 'round', label: 'Round' }, { value: 'octagon', label: 'Octagon' }, { value: 'square', label: 'Square' }]} onChange={outline => set({ outline })} /></Row>
        <Row label="The inlay is" hint="At Chartres the dark lines lie between the ways. At Amiens one walks on the dark stone."><Segmented label="The inlay is" value={z.lay} options={[{ value: 'line', label: 'The line between' }, { value: 'way', label: 'The way itself' }]} onChange={lay => set({ lay })} /></Row>
        <Row label="Inlay"><Segmented label="Inlay" value={z.stone} options={[{ value: 'dark', label: 'Dark' }, { value: 'marble', label: 'White' }, { value: 'bronze', label: 'Bronze' }]} onChange={stone => set({ stone, ...(stone === z.ground ? { ground: stone === 'dark' ? 'marble' as const : 'dark' as const } : {}) })} /></Row>
        <Row label="Ground"><Segmented label="Ground" value={z.ground} options={[{ value: 'limestone', label: 'Limestone' }, { value: 'marble', label: 'White' }, { value: 'dark', label: 'Dark' }]} onChange={ground => set({ ground, ...(ground === z.stone ? { stone: ground === 'dark' ? 'marble' as const : 'dark' as const } : {}) })} /></Row>
        <Slider label="Width of the line" value={z.line} min={0.08} max={0.6} step={0.01} show={`${(d.m.line * 100).toFixed(1)} cm`} onChange={line => set({ line }, 'line')} />
        <Row label="In the middle"><Segmented label="In the middle" value={z.heart} options={[{ value: 'petals', label: 'Petals' }, { value: 'cross', label: 'Cross' }, { value: 'bare', label: 'Bare' }]} onChange={heart => set({ heart })} /></Row>
        {z.heart === 'petals' && <Slider label="Petals" value={z.petals} min={3} max={12} step={1} show={String(z.petals)} onChange={petals => set({ petals }, 'petals')} />}
        <Slider label="Width of the middle" value={coreOf(z)} min={least} max={WIDEST_CORE} step={0.005} show={`${(d.m.core * 2).toFixed(2)} m`} onChange={core => set({ core }, 'core')} />
        <SwitchRow label="Cusps round the edge" hint="Chartres has 112 of them. What they were for is not known." checked={z.teeth} onChange={teeth => set({ teeth })} />
      </Panel>
      {model && <Panel title={model.name}><p>{model.about}</p><cite>{model.source}</cite></Panel>}
    </div>
  </div>
  const show: Record<Page, () => React.ReactNode> = { begin, draw: drawing, vary: () => <Vary z={z} onChoose={m => keep(m)} />, guide: () => <Guide /> }
  return <Screen className="mazes" title="Labyrinth" open onOpen={o => { if (!o) onClose() }} page={page} onPage={setPage} pages={(Object.keys(NAMES) as Page[]).map(id => ({ id, name: NAMES[id], show: id === page && <div className="leaf">{show[id]()}</div> }))}
    tools={<><IconButton icon="undo" label="Undo" disabled={!past.current.length} onClick={() => step(past, ahead)} /><IconButton icon="redo" label="Redo" disabled={!ahead.current.length} onClick={() => step(ahead, past)} /></>} />
}

/** Other ways for the same rings and axes, found a few at a time so that the page never waits. */
function Vary({ z, onChoose }: { z: Maze; onChoose: (z: Maze) => void }) {
  const [seed, setSeed] = useState(1), [same, setSame] = useState(z.rings % 2 === 1), [found, setFound] = useState<Maze[]>([]), [done, setDone] = useState(false), { rings, arms } = z, look = useRef(z); look.current = z
  useEffect(() => {
    setFound([]); setDone(false); const rnd = chance(seed * 977 + rings * 31 + arms), seen = new Set<string>(), out: Maze[] = [], until = Date.now() + 15000; let timer = 0
    const go = () => {
      const stop = performance.now() + 16
      do { const m = invent(look.current, rings, arms, rnd, same), k = m && JSON.stringify([m.turns, m.first, m.last]); if (m && k && !seen.has(k)) { seen.add(k); out.push(m); setFound([...out]) } } while (performance.now() < stop && out.length < 12)
      if (out.length < 12 && Date.now() < until) timer = window.setTimeout(go, 8); else setDone(true)
    }
    timer = window.setTimeout(go, 0); return () => clearTimeout(timer)
  }, [seed, same, rings, arms])
  return <Panel title="Variations" about={`Each has ${rings} rings and ${arms} ${arms > 1 ? 'axes' : 'axis'}, and one way that fills them all.`} tools={<Button variant="primary" onClick={() => setSeed(seed + 1)}>Draw others</Button>}>
    {rings % 2 === 1 && <SwitchRow label="The same walked outwards" hint="The way back turns exactly as the way in did. This is so at Chartres, Auxerre and Reims." checked={same} onChange={setSame} />}
    <Tiles label="Variations" columns={4}>{found.map((m, i) => <Tile key={`${seed} ${i}`} picture={<Plan z={laidAs(m, z)} />} aria-pressed={sameWay(m, z)} aria-label={`Variation ${i + 1}`} onClick={() => onChoose(laidAs(m, z))} />)}</Tiles>
    {done && found.length < 12 && <p className="fact">{found.length ? 'These are all that were found this time.' : 'None was found. Take more rings or fewer axes.'}</p>}
  </Panel>
}
