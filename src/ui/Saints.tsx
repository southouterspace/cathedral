import { useEffect, useState } from 'react'
import { FINISH_NAMES, FINISHES, type StatueFinish } from '../model/finishes'
import type { BayDesign } from '../model/params'
import { readSaints, writeSaints } from '../model/saints'
import { STATUES } from '../model/statues'
import type { Viewer } from '../view/viewer'

/** Who stands in each place, what they are made of, and how to know them. */
export function SaintsPanel({ viewer, chosen, onChoose, design, onChange }: { viewer: Viewer; chosen: string | null; onChoose: (id: string | null) => void; design: BayDesign; onChange: (p: Partial<BayDesign>) => void }) {
  const [list, setList] = useState(viewer.saints.standing)
  useEffect(() => { const t = setInterval(() => setList(viewer.saints.standing), 300); return () => clearInterval(t) }, [viewer])
  useEffect(() => { viewer.saints.choose(chosen); viewer.invalidate(); return () => { viewer.saints.choose(null); viewer.invalidate() } }, [viewer, chosen, list])
  const s = list.find(s => s.id === chosen), saint = STATUES.find(x => x.id === s?.who)
  const put = (p: { who?: string; finish?: StatueFinish } | null) => { if (!s) return; const own = readSaints(design.saints); if (p) own.set(s.id, { ...own.get(s.id), ...p }); else own.delete(s.id); onChange({ saints: writeSaints(own) }) }
  const step = (by: number) => { const i = list.findIndex(x => x.id === chosen); onChoose(list[(i + by + list.length) % list.length]?.id ?? null) }
  return (
    <section className="saints">
      <div className="row"><button onClick={() => step(-1)} aria-label="Previous place">‹</button><b>{s ? s.where : `${list.length} places`}</b><button onClick={() => step(1)} aria-label="Next place">›</button></div>
      {s && <>
        <label>Who stands here<select value={s.who} onChange={e => put({ who: e.target.value })}>
          {STATUES.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}<option value="none">No one</option>
        </select></label>
        <label>Made of<select value={s.finish} onChange={e => put({ finish: e.target.value as StatueFinish })}>{FINISHES.map(f => <option key={f} value={f}>{FINISH_NAMES[f]}</option>)}</select></label>
        <div className="row"><button onClick={() => viewer.visit(s.id)}>Look closely</button>{s.own && <button onClick={() => put(null)}>As it was</button>}</div>
        {saint && <><h3>How to know {saint.name.replace(/^(Our Lady).*/, '$1')}</h3>{saint.feast && <p className="fact">Feast: {saint.feast}</p>}
          {saint.attributes.map(a => <blockquote key={a.what}><b>{a.what}</b><span>{a.meaning}</span><cite>{a.source}</cite></blockquote>)}</>}
      </>}
      {!s && <p className="fact">Click a statue in the building, or step through the places here.</p>}
      {design.saints && <button className="more" onClick={() => onChange({ saints: '' })}>Put every saint back in their usual place</button>}
    </section>
  )
}
