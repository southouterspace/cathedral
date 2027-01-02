import { useMemo, useRef, useState } from 'react'
import type { BayDesign } from '../model/params'
import { download } from '../model/store'
import { Button, Disclosure, Facts, IconButton, Notice, Panel, Screen, Segmented, Status } from '../ui/kit'
import { rockAt } from './quarries'
import { derive } from '../model/params'
import { Choose, Draft, Measure, Through, type SetMasonry } from './Controls'
import { courses } from './courses'
import { ARCHES, advise, archIn, billOf, cutArch, cutWindow, toCsv, type ArchId } from './cut'
import type { MasonryDesign } from './design'
import { ArchDrawing, Face, PierDrawing, WallDrawing, WebDrawing, WindowDrawing } from './Drawings'
import { gradeOf } from './strength'
import { StoneLibrary } from './StoneLibrary'
import { Templates } from './Templates'
import './masonry.css'

const PAGES = { stones: 'Stones', wall: 'Wall', arches: 'Arches and ribs', webs: 'Vault webs', templates: 'Mouldings', piers: 'Piers', tracery: 'Tracery', bill: 'Bill of stones' } as const
export type LodgePage = keyof typeof PAGES
const percent = (v: number) => `${Math.round(v * 100)}%`
/** How strong the work is beside solid ashlar in fat lime with 10 mm joints. */
export function strengthIn(d: BayDesign, m: MasonryDesign) { const g = derive(d), at = { ...d, masonry: m }; return { wall: gradeOf(m, rockAt(at, 'wall').strength, g.tw), pier: gradeOf(m, rockAt(at, 'pier').strength, g.D, true) } }

/** The masons' lodge: a whole screen for the one who sets out the stones. */
export function Lodge({ design: d, value: m, onChange, start = 'wall', checks, onClose }: { design: BayDesign; value: MasonryDesign; onChange: (m: MasonryDesign) => void; start?: LodgePage; /** The weakest margin of the whole church as it is now. */ checks: { safety: number; status: 'stands' | 'risk' | 'fails'; label: string }; onClose: () => void }) {
  const [page, setPage] = useState<LodgePage>(start), [arch, setArch] = useState<ArchId>('diagonal'), past = useRef<MasonryDesign[]>([]), last = useRef(0), now = useRef(m); now.current = m
  // One pull of a slider is one step back, however many values it passed through.
  const mark = (fresh = false) => { const t = Date.now(); if (fresh || t - last.current > 700) { past.current.push(now.current); if (past.current.length > 60) past.current.shift() } last.current = t }
  const set: SetMasonry = p => { mark(); const n = { ...now.current, ...p }; now.current = n; onChange(n) }, undo = () => { let q = past.current.pop(); while (q && q === now.current) q = past.current.pop(); if (q) { last.current = 0; onChange(q) } }
  const notes = useMemo(() => advise(d, m), [d, m]), on = { m, set }, show = {
    stones: () => <StoneLibrary d={d} m={m} set={p => { mark(!('dress' in p || 'own' in p)); const n = { ...now.current, ...p }; now.current = n; onChange(n) }} />,
    wall: () => { const s = strengthIn(d, m), lap = courses(m).lap; return <Panel title="Wall"><WallDrawing m={m} d={d} /><div className="pair"><div className="aside"><Measure k="course" {...on} /><Measure k="vary" {...on} /><Measure k="long" {...on} /><Choose k="bond" {...on} /><Measure k="joint" {...on} /><Choose k="lime" {...on} /><Choose k="heart" {...on} />{m.heart === 'rubble' && <><Measure k="bed" {...on} /><Through {...on} /></>}<Facts items={[['Strength beside plain ashlar', percent(s.wall.factor)], ['Least lap of joints', `${Math.round(lap * 100)} cm`]]} /></div><div className="aside"><Face m={m} /><Choose k="tool" {...on} /><Draft {...on} /><Choose k="mortar" {...on} /><Choose k="pointing" {...on} /></div></div></Panel> },
    arches: () => { const a = archIn(d, arch), c = cutArch(a.half, a.rise, a.depth, m, a.tas), high = m.tas * m.course; return <Panel title="Arches and ribs" tools={<Segmented label="Arch" value={arch} options={(Object.keys(ARCHES) as ArchId[]).map(v => ({ value: v, label: ARCHES[v] }))} onChange={setArch} />}><ArchDrawing d={d} m={m} id={arch} /><div className="pair"><div className="aside"><Measure k="voussoir" {...on} /><Choose k="crown" {...on} /><Measure k="tas" {...on} /></div><div className="aside"><Facts items={[['Stones in the arch', c.stones.length], ['Cut to', `${Math.round(c.size * 100)} × ${Math.round(a.depth * 100)} × ${Math.round(a.wide * 100)} cm`], a.tas && ['Level courses rise', `${high.toFixed(2)} m`]]} /><Disclosure label="Why the foot is level"><p>These first stones bed flat and run back into the wall. They hold up the start of every rib with no wooden centring, and make its span smaller before the true arch begins. The French call them the tas-de-charge.</p></Disclosure></div></div></Panel> },
    webs: () => <Panel title="Vault webs"><div className="pair wide"><WebDrawing d={d} m={m} /><div className="aside"><Choose k="webs" {...on} /><Measure k="webCourse" {...on} /><Disclosure label="Which to choose"><p>French masons tapered each course so that the last lies along the ridge. The English laid stones of one width and let them meet at an angle, often hiding the saw edge under a ridge rib, as at Westminster.</p></Disclosure></div></div></Panel>,
    templates: () => <Templates d={d} m={m} set={set} mark={() => mark(true)} />,
    piers: () => <Panel title="Piers"><div className="pair wide"><PierDrawing d={d} m={m} /><div className="aside"><Measure k="drum" {...on} /><Choose k="shafts" {...on} /><Choose k="heart" {...on} />{m.heart === 'rubble' && <><Measure k="bed" {...on} /><Through {...on} /></>}<Facts items={[['Strength beside solid work', percent(strengthIn(d, m).pier.factor)]]} /></div></div></Panel>,
    tracery: () => { const w = cutWindow(d); return <Panel title="Tracery" about="One sound way to cut the high window. Joints are drawn here and not in the church."><div className="pair wide"><WindowDrawing d={d} m={m} /><div className="aside"><Facts items={[['Stones, about', w.stones], ['Longest piece of a mullion', `${w.mullion.toFixed(2)} m`], ['Bars', `${Math.round(w.bar * 100)} cm`]]} /><Disclosure label="Where a joint may fall"><p>A joint crosses the bar squarely, where it is thick, and never at the tip of a cusp. Mullions share their joints at one level, so that the iron bars for the glass can be bedded in them.</p></Disclosure></div></div></Panel> },
    bill: () => { const b = billOf(d, m); return <Panel title="Bill of stones" about="One bay on one side, with its pier, buttress and flyers. Worked out from the measures, without waste in the cutting." tools={<Button onClick={() => download('stones.csv', new Blob([toCsv(d, m)], { type: 'text/csv' }))}>Save as a table</Button>}><Facts items={[['Stones', b.stones.toLocaleString('en')], ['Cut stone', `${Math.round(b.volume)} m³`], ['Weight', `${Math.round(b.tonnes).toLocaleString('en')} t`], ['Greatest stone', `${Math.round(b.heaviest.heaviest).toLocaleString('en')} kg`]]} />
      <div className="scroll"><table><thead><tr><th>Part</th><th>Stones</th><th>Size, cm</th><th>Greatest, kg</th><th>Cut stone, m³</th></tr></thead><tbody>{b.lots.map(l => <tr key={l.id}><th>{l.name}</th><td>{l.stones.toLocaleString('en')}</td><td>{l.size.map(s => Math.round(s * 100)).join(' × ')}</td><td>{Math.round(l.heaviest)}</td><td>{l.volume.toFixed(1)}</td></tr>)}</tbody></table></div></Panel> },
  }
  const leaf = <div className="leaf">{notes.length > 0 && page !== 'templates' && page !== 'stones' && <Disclosure label="A mason would look again" count={notes.length}>{notes.map(n => <Notice key={n.id} actions={n.fix && <Button onClick={() => set(n.fix!.to)}>{n.fix.say}</Button>}>{n.text}</Notice>)}</Disclosure>}{show[page]()}</div>
  return <Screen className="lodge" title="Masons’ lodge" open onOpen={o => { if (!o) onClose() }} page={page} onPage={setPage} pages={(Object.keys(PAGES) as LodgePage[]).map(id => ({ id, name: PAGES[id], show: id === page && leaf }))}
    tools={<><small>Weakest: {checks.label.toLowerCase()} <Status state={checks.status}>{checks.safety > 9.9 ? 'over 10' : checks.safety.toFixed(1)}</Status></small><IconButton icon="undo" label="Undo" disabled={!past.current.length} onClick={undo} /></>} />
}
