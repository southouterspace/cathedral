import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Course, Glossary, Options, Page, Row, type CoursePage } from '../../guide/Course'
import type { BayDesign } from '../../model/params'
import type { Plan } from '../../model/plan'
import { Button, Disclosure, Notice } from '../../ui/kit'
import { checkSanctuary } from '../check'
import { SCHEMES, type SanctuaryDesign, type Scheme } from '../design'
import { Front, Ground, type Lit } from '../Drawing'
import { arrange, suited } from '../layout'
import { commission, WISH, type Wish } from './commission'
import { LESSONS, MISSAL, SOURCES, WORDS } from './lessons'
import '../sanctuary.css'

type Answer<K extends keyof Wish> = { value: Wish[K]; label: string; line: string }[]
const STEPS: (CoursePage & { lit?: Lit })[] = [
  { id: 'age', name: 'Its age', title: 'How will Mass be said here?', line: 'This settles more than any other choice.', more: ['In the High Gothic the priest stood before the altar and faced east with the people. The altar could stand near the apse.', 'Today’s Missal asks that one can walk round it and say Mass facing the people, so it stands further forward.'], source: SOURCES.missal },
  { id: 'body', name: 'Its stone', title: 'What should the altar look like?', line: 'All three are of the period.', lit: 'altar', more: ['The cloth in front changes with the day, so a plain altar is never the same for long.', 'On columns, the relics can be seen beneath the table.'] },
  { id: 'honour', name: 'Its honour', title: 'What should stand over it?', line: 'It should draw the eye, even from the west door.', lit: 'over', more: ['Curtains keep it open to the light of the apse. A canopy makes a small church within the church. An altarpiece teaches, and hides what is behind.'], source: SOURCES.over },
  { id: 'kept', name: 'The Sacrament', title: 'Where will the Lord be kept?', line: 'In the place of most honour, with a lamp before it.', lit: 'sacrament', more: ['All four have been used in cathedrals. Pick the one where people will find him most easily, and can stay to pray.'], source: SOURCES.kept },
  { id: 'colour', name: 'The day', title: 'Which day is it?', line: 'The cloths of the altar follow the days of the Church.', lit: 'altar', more: ['Innocent III wrote of white, red, green and black, with violet beside them. Violet became regular in the thirteenth century.', 'You can change this at any time, as a sacristan does.'], source: SOURCES.colour },
  { id: 'people', name: 'The people', title: 'How near do the people come?', line: 'A stone screen can hide the high altar from the nave.', lit: 'people', more: ['Where a screen shut the choir, altars stood in front of it, and the people heard Mass there.', 'The rail where people kneel for Communion is later. It came from Italy in the sixteenth century.'] },
]
const AGE: Answer<'age'> = [{ value: 'gothic', label: 'As in the High Gothic', line: 'Facing east, near the apse. Two candles.' }, { value: 'trent', label: 'As after the Council of Trent', line: 'Facing east. Six candles and a rail.' }, { value: 'missal', label: 'By today’s Missal', line: 'Free-standing, with one ambo.' }]
const BODY: Answer<'body'> = [{ value: 'saints', label: 'Saints under arches', line: 'Carved and gilded on the stone.' }, { value: 'cloth', label: 'A cloth front', line: 'Plain stone, dressed for each day.' }, { value: 'columns', label: 'A table on columns', line: 'With the relics seen beneath it.' }]
const HONOUR: Answer<'honour'> = [{ value: 'curtains', label: 'Curtains and angels', line: 'Four gilded columns, as at Paris and Arras.' }, { value: 'canopy', label: 'A canopy of stone', line: 'Four pillars and gables, as in Rome.' }, { value: 'picture', label: 'A painted altarpiece', line: 'Wings that open on feasts. Later.' }, { value: 'light', label: 'Only the light', line: 'Nothing between the altar and the windows.' }]
const KEPT: Answer<'kept'> = [{ value: 'hung', label: 'Above the altar', line: 'A golden dove under a veil.' }, { value: 'tabernacle', label: 'On the altar', line: 'A locked tabernacle. Later.' }, { value: 'tower', label: 'In a tower of stone', line: 'At the north side. Later.' }, { value: 'chapel', label: 'In the chapel behind', line: 'For quiet prayer.' }]
const DAY: Answer<'colour'> = [{ value: 'white', label: 'Christmas or Easter', line: 'White, also for Our Lady.' }, { value: 'red', label: 'Pentecost or a martyr', line: 'Red, for fire and blood.' }, { value: 'green', label: 'An ordinary Sunday', line: 'Green.' }, { value: 'violet', label: 'Advent or Lent', line: 'Violet, to prepare.' }, { value: 'black', label: 'For the dead', line: 'Black, also on Good Friday.' }, { value: 'gold', label: 'The greatest feast', line: 'Cloth of gold.' }]
const PEOPLE: Answer<'people'> = [{ value: 'far', label: 'As the church has it', line: 'Nothing is added.' }, { value: 'altar', label: 'An altar of their own', line: 'In the nave, before the choir.' }, { value: 'rail', label: 'A rail to kneel at', line: 'Marble, across the choir. Later.' }]
const GROUPS = [{ name: 'Learn', pages: LESSONS }, { name: 'Build', pages: [...STEPS, { id: 'yours', name: 'Your altar' }] }, { name: 'Look up', pages: [{ id: 'glossary', name: 'Words' }] }]
/** Where one was, and what was answered, while the program is open. */
const kept: { page: string; wish: Wish } = { page: 'why', wish: WISH }

/** From no knowledge at all to an altar where Mass can be said: nine things to know, then six plain questions. */
export function Guide({ church, plan, now, onTake, onClose }: { church: BayDesign; plan: Plan; now: SanctuaryDesign; onTake: (d: SanctuaryDesign, church: Scheme['church']) => void; onClose: () => void }) {
  const [page, setPage] = useState(kept.page), [wish, setWish] = useState(kept.wish); useEffect(() => { kept.page = page; kept.wish = wish }, [page, wish])
  const lesson = LESSONS.find(p => p.id === page), step = STEPS.find(p => p.id === page)
  const mine = useMemo(() => { const c = commission(wish, church), d = { ...church, ...c.church }, s = suited(c.design, d, plan), q = arrange(s, d, plan); return { s, q, d, church: c.church, trouble: checkSanctuary(s, q, d).filter(f => f.state !== 'stands') } }, [wish, church, plan])
  // The lessons are shown on the altar of the period, so that they say the same to everyone.
  const first = useMemo(() => { const c = SCHEMES[0], d = { ...church, ...c.church }, s = suited({ ...c.design, ...lesson?.show }, d, plan); return { s, d, q: arrange(s, d, plan) } }, [church, plan, lesson])
  const ask = <K extends keyof Wish>(k: K, label: string, list: Answer<K>, suggested?: Wish[K]) => <Options label={label} list={list as { value: Wish[K] & string; label: string; line: string }[]} value={wish[k] as Wish[K] & string} first={suggested as (Wish[K] & string) | undefined} onPick={v => setWish(w => ({ ...w, [k]: v }))} />
  const answer: Record<string, () => ReactNode> = {
    age: () => ask('age', 'How Mass is said', AGE, 'gothic'), body: () => ask('body', 'The altar', BODY, 'saints'), honour: () => ask('honour', 'Over the altar', HONOUR, 'curtains'), kept: () => ask('kept', 'Where the Sacrament is kept', KEPT, wish.age === 'gothic' ? 'hung' : wish.age === 'trent' ? 'tabernacle' : 'tower'), colour: () => ask('colour', 'The day', DAY), people: () => ask('people', 'The people', PEOPLE, church.choirScreen === 'screen' ? 'altar' : 'far'),
  }
  const front = <figure><Front s={mine.s} q={mine.q} d={mine.d} label="Your altar as it stands" /></figure>
  return <Course title="Altar guide" groups={GROUPS} page={page} done="yours" onPage={setPage} onClose={onClose} next={p => (p === 'room' ? 'Build yours' : undefined)}>
    {lesson && <Page of={lesson} picture={<figure>{lesson.plan ? <Ground s={first.s} q={first.q} d={first.d} l={plan} /> : <Front s={first.s} q={first.q} d={first.d} lit={lesson.lit} label={lesson.title} />}</figure>} />}
    {step && <Page of={step} picture={step.id === 'people' ? <figure><Ground s={mine.s} q={mine.q} d={mine.d} l={plan} /><figcaption>From above, with east at the top</figcaption></figure> : front}>{answer[step.id]()}</Page>}
    {page === 'yours' && <><header><h2>Your altar</h2><p className="say">{mine.trouble.length ? `${mine.trouble.length === 1 ? 'One thing wants' : `${mine.trouble.length} things want`} care.` : 'Mass can be said here as you have chosen, and it fits your church.'}</p></header>
      {mine.trouble.map(f => <Notice key={f.id} state={f.state} title={f.label}>{f.say}</Notice>)}
      <div className="two">{front}<figure><Ground s={mine.s} q={mine.q} d={mine.d} l={plan} /></figure></div>
      <Row><Button variant="primary" onClick={() => onTake({ ...mine.s, lent: now.lent }, mine.church)}>Put it in the church</Button></Row>
      <Disclosure label="Before it is finished"><ol><li>Walk to the west door. Can you still tell where the altar is?</li><li>Kneel before it. Does your eye go to the Cross and the Sacrament first?</li><li>Ask a priest to walk through a Mass in it, step by step.</li><li>A real altar is dedicated by the bishop before Mass is said on it. <a href={MISSAL} target="_blank" rel="noreferrer">Roman Missal, chapter V</a></li></ol></Disclosure></>}
    {page === 'glossary' && <Glossary words={WORDS} />}
  </Course>
}
