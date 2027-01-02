import { useEffect, useState } from 'react'
import { FINISH_NAMES, FINISHES, type StatueFinish } from '../model/finishes'
import { flag } from '../flags'
import { BARE, type Master, masterOf, MASTERS, ONLY, PRE, suits } from '../model/masters'
import { corpusOf, CROSS_PRE, CRUCIFIED } from '../model/crucified'
import type { BayDesign } from '../model/params'
import { readSaints, writeSaints } from '../model/saints'
import { STATUES } from '../model/statues'
import type { Viewer } from '../view/viewer'
import { Button, Heading, IconButton, Pick, quiet, Quote, Row, SwitchRow, Tile, Tiles } from './kit'

const WHO = [...STATUES.map(x => ({ value: x.id as string, label: x.name })), { value: 'none', label: 'No one' }]
const MAKERS = (m: Master) => ({ value: PRE + m.id, label: m.by === 'Unknown' ? m.name : `${m.name}, ${m.by}` })

/** Who stands in each place, what they are made of, and how to know them. */
export function SaintsPanel({ viewer, chosen, onChoose, design, onChange }: { viewer: Viewer; chosen: string | null; onChoose: (id: string | null) => void; design: BayDesign; onChange: (p: Partial<BayDesign>) => void }) {
  const [list, setList] = useState(viewer.saints.standing)
  useEffect(() => { const t = setInterval(() => setList(viewer.saints.standing), 300); return () => clearInterval(t) }, [viewer])
  useEffect(() => { viewer.saints.choose(chosen); viewer.invalidate(); return () => { viewer.saints.choose(null); viewer.invalidate() } }, [viewer, chosen, list])
  const s = list.find(s => s.id === chosen), saint = STATUES.find(x => x.id === s?.who) ?? corpusOf(s?.who ?? '')
  const put = (p: { who?: string; finish?: StatueFinish } | null) => { if (!s) return; const own = readSaints(design.saints); if (p) own.set(s.id, { ...own.get(s.id), ...p }); else own.delete(s.id); onChange({ saints: writeSaints(own) }) }
  const great = flag('masters'), scan = s && masterOf(s.who), here = great && s ? MASTERS.filter(m => suits(m, s.niche.role)) : []
  const choices = s?.niche.role === 'corpus' ? CRUCIFIED.map(c => ({ value: CROSS_PRE + c.id, label: c.name })) : s && ONLY.includes(s.niche.role) ? [...here.map(MAKERS), WHO[WHO.length - 1]] : [...WHO.slice(0, -1), ...here.map(MAKERS), WHO[WHO.length - 1]]
  const step = (by: number) => { const i = list.findIndex(x => x.id === chosen); onChoose(list[(i + by + list.length) % list.length]?.id ?? null) }
  return (
    <div className="saints">
      <div className="row"><IconButton icon="left" label="Previous place" onClick={() => step(-1)} /><b>{s ? s.where : `${list.length} places`}</b><IconButton icon="right" label="Next place" onClick={() => step(1)} /></div>
      {s && <>
        <Row label="Who stands here"><Pick label="Who stands here" value={s.who} options={choices} onChange={who => put({ who })} /></Row>
        <Row label="Made of"><Pick label="Made of" value={s.finish} options={(scan ? BARE : FINISHES).map(f => ({ value: f, label: FINISH_NAMES[f] }))} onChange={finish => put({ finish })} /></Row>
        <div className="row"><Button onClick={() => viewer.visit(s.id)}>Look closely</Button>{s.own && <Button onClick={() => put(null)}>As it was</Button>}</div>
        {scan && <><Heading hint={`${scan.original}. Scanned from a cast: ${scan.scan.from}, ${scan.scan.number}. ${scan.scan.licence}.`}>{scan.name}</Heading>
          <p className="fact">{scan.by === 'Unknown' ? 'Sculptor unknown' : scan.by}, {scan.date.replace(/^A/, 'a')}. {scan.note}</p>
          <p className="fact"><a href={scan.scan.url} target="_blank" rel="noreferrer">The scan, {scan.scan.licence.toLowerCase()}</a></p></>}
        {here.length > 0 && <><Heading hint="Scans of the real sculptures. Under the towers, in the transepts and along the aisles they are true to size. In a niche they are made smaller when they must be.">Masterworks</Heading>
          <Tiles label="Masterworks" columns={3}>{here.map(m => <Tile key={m.id} aria-pressed={s.who === PRE + m.id} picture={<img src={`/masters/${m.id}.jpg`} alt="" loading="lazy" />} onClick={() => put({ who: PRE + m.id, finish: undefined })}>{m.name}</Tile>)}</Tiles></>}
        {saint && <><Heading>{`How to know ${saint.name.replace(/^(Our Lady).*/, '$1')}`}</Heading>{'about' in saint && <p className="fact">{saint.about}</p>}{'feast' in saint && saint.feast && <p className="fact">Feast: {saint.feast}</p>}
          {saint.attributes.map(a => <Quote key={a.what} title={a.what} text={a.meaning} source={a.source} />)}</>}
      </>}
      {!s && !quiet && <p className="fact">Click a statue in the building, or step through the places here.</p>}
      {great && <SwitchRow label="Places for the masterworks" checked={design.great === 'yes'} onChange={on => onChange({ great: on ? 'yes' : 'no' })} />}
      {design.saints && <Button onClick={() => onChange({ saints: '' })}>Put every saint back in their usual place</Button>}
    </div>
  )
}
