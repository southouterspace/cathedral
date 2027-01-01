import { useEffect, useState } from 'react'
import { FINISH_NAMES, FINISHES, type StatueFinish } from '../model/finishes'
import type { BayDesign } from '../model/params'
import { readSaints, writeSaints } from '../model/saints'
import { STATUES } from '../model/statues'
import type { Viewer } from '../view/viewer'
import { Button, Heading, IconButton, Pick, quiet, Quote, Row } from './kit'

const WHO = [...STATUES.map(x => ({ value: x.id as string, label: x.name })), { value: 'none', label: 'No one' }]

/** Who stands in each place, what they are made of, and how to know them. */
export function SaintsPanel({ viewer, chosen, onChoose, design, onChange }: { viewer: Viewer; chosen: string | null; onChoose: (id: string | null) => void; design: BayDesign; onChange: (p: Partial<BayDesign>) => void }) {
  const [list, setList] = useState(viewer.saints.standing)
  useEffect(() => { const t = setInterval(() => setList(viewer.saints.standing), 300); return () => clearInterval(t) }, [viewer])
  useEffect(() => { viewer.saints.choose(chosen); viewer.invalidate(); return () => { viewer.saints.choose(null); viewer.invalidate() } }, [viewer, chosen, list])
  const s = list.find(s => s.id === chosen), saint = STATUES.find(x => x.id === s?.who)
  const put = (p: { who?: string; finish?: StatueFinish } | null) => { if (!s) return; const own = readSaints(design.saints); if (p) own.set(s.id, { ...own.get(s.id), ...p }); else own.delete(s.id); onChange({ saints: writeSaints(own) }) }
  const step = (by: number) => { const i = list.findIndex(x => x.id === chosen); onChoose(list[(i + by + list.length) % list.length]?.id ?? null) }
  return (
    <div className="saints">
      <div className="row"><IconButton icon="left" label="Previous place" onClick={() => step(-1)} /><b>{s ? s.where : `${list.length} places`}</b><IconButton icon="right" label="Next place" onClick={() => step(1)} /></div>
      {s && <>
        <Row label="Who stands here"><Pick label="Who stands here" value={s.who} options={WHO} onChange={who => put({ who })} /></Row>
        <Row label="Made of"><Pick label="Made of" value={s.finish} options={FINISHES.map(f => ({ value: f, label: FINISH_NAMES[f] }))} onChange={finish => put({ finish })} /></Row>
        <div className="row"><Button onClick={() => viewer.visit(s.id)}>Look closely</Button>{s.own && <Button onClick={() => put(null)}>As it was</Button>}</div>
        {saint && <><Heading>{`How to know ${saint.name.replace(/^(Our Lady).*/, '$1')}`}</Heading>{saint.feast && <p className="fact">Feast: {saint.feast}</p>}
          {saint.attributes.map(a => <Quote key={a.what} title={a.what} text={a.meaning} source={a.source} />)}</>}
      </>}
      {!s && !quiet && <p className="fact">Click a statue in the building, or step through the places here.</p>}
      {design.saints && <Button onClick={() => onChange({ saints: '' })}>Put every saint back in their usual place</Button>}
    </div>
  )
}
