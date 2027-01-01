import { lazy, Suspense, useState } from 'react'
import type { BayDesign } from '../model/params'
import { symbolsOf } from '../model/symbols'
import { Button, Facts, Panel, Quote } from '../ui/kit'
import { Choose, Measure, type SetMasonry } from './Controls'
import type { MasonryDesign } from './design'
import type { LodgePage } from './Lodge'
import { rockAt } from './quarries'
import { gradeOf } from './strength'
import { derive } from '../model/params'

const Lodge = lazy(() => import('./Lodge').then(m => ({ default: m.Lodge }))), Guide = lazy(() => import('./MasonryGuide').then(m => ({ default: m.MasonryGuide })))
export interface MasonryProps { value: MasonryDesign; design: BayDesign; worst: { safety: number; status: 'stands' | 'risk' | 'fails'; label: string }; onChange: (m: MasonryDesign) => void }

/** How the stone is cut and laid: the few choices that are felt most, and the doors to the lodge and the guide. */
export function MasonryPanel({ value: m, design: d, worst, onChange }: MasonryProps) {
  const [open, setOpen] = useState<LodgePage | 'guide' | null>(null), set: SetMasonry = p => onChange({ ...m, ...p }), g = derive(d), at = { ...d, masonry: m }, meaning = symbolsOf('stone')[0], close = () => setOpen(null)
  return <Panel name="masonry" title="Stonework" about="How every stone is cut, laid and jointed." meaning={meaning && <Quote title={meaning.title} quote={meaning.quote} text={meaning.quote ? undefined : meaning.text} source={meaning.source} />}>
    <Button variant="primary" onClick={() => setOpen('wall')}>Open the lodge</Button><Button onClick={() => setOpen('stones')}>Choose the stones</Button><Button onClick={() => setOpen('guide')}>New to stone? Start here</Button>
    <Measure k="course" m={m} set={set} /><Measure k="joint" m={m} set={set} /><Choose k="tool" m={m} set={set} /><Choose k="lime" m={m} set={set} /><Choose k="heart" m={m} set={set} />
    <Facts items={[['Wall, beside plain ashlar', `${Math.round(gradeOf(m, rockAt(at, 'wall').strength, g.tw).factor * 100)}%`], ['Piers', `${Math.round(gradeOf(m, rockAt(at, 'pier').strength, g.D, true).factor * 100)}%`]]} />
    <Suspense>{open === 'guide' ? <Guide design={d} value={m} onChange={onChange} onLodge={setOpen} onClose={close} /> : open && <Lodge design={d} value={m} start={open} checks={worst} onChange={onChange} onClose={close} />}</Suspense>
  </Panel>
}
