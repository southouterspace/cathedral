import { useMemo, useState, type ReactNode } from 'react'
import { Course, Glossary, Listen, Options, Page, Row, type CoursePage } from '../guide/Course'
import { Button, Disclosure } from '../ui/kit'
import './guide.css'
import { ANSWERS, answer, better, km, LESSONS, QUESTIONS, type Answers, type Know, type Known, type Lesson, type LessonId, type Step } from './lessons'
import type { How } from './listen'
import { Picture, Reach } from './Pictures'
import type { Whole } from './whole'

const NAMES: Record<LessonId, string> = { praise: 'Praise', bronze: 'Weight', depth: 'Depth', stroke: 'Swing', height: 'Height', chamber: 'Chamber', louvres: 'Boards', harmony: 'Harmony', strength: 'Strength' }
const DURANDUS = 'https://archive.org/details/symbolismofchurc00dura', PSALMS = 'https://www.drbo.org/chapter/21'
const pageOf = (l: Lesson): CoursePage => ({ id: l.id, name: NAMES[l.id], title: l.title, line: l.line, more: [l.body], source: l.quote && { text: l.quote.source, quote: l.quote.text, url: l.quote.source.startsWith('Psalm') ? `${PSALMS}${l.quote.source.match(/\d+/)![0].padStart(3, '0')}.htm` : DURANDUS } })
const ASKS: Record<keyof Answers, Omit<CoursePage, 'id' | 'title'>> = {
  hear: { name: 'Who hears it', line: 'This sets the size of the greatest bell and the slope of the boards.', more: ['The widest bell your towers can bear is found for you. Flatter boards send the sound farther out.'] },
  ring: { name: 'What it rings for', line: 'The offices of the Church set the number of bells.', more: ['One bell is enough to call to prayer. More let people tell a feast from a common day.'] },
  voice: { name: 'What it sings', line: 'The notes the bells are cast to.', more: ['The Te Deum is the Church’s great hymn of thanks. Its first three notes are sung by the three greatest bells.'] },
  move: { name: 'How it moves', line: 'Swinging is louder. Hanging still spares the stone.', more: ['A swinging bell pulls sideways on the tower at every stroke. What you are offered is always tested against that.'] },
  stone: { name: 'The towers', line: 'Higher bells are heard farther by day.', more: ['Height and wall thickness are raised only as far as the whole church stays sound.'] },
}
const WORDS: [string, string][] = [['Bell frame', 'The oak that carries the bells. It stands free of the walls.'], ['Clapper', 'The iron tongue that strikes the bell from within.'], ['Headstock', 'The beam a bell hangs from and turns with.'], ['Louvres', 'Sloping boards in the openings. They keep out rain and aim the sound.'], ['Mouth', 'The open end of the bell, its widest part.'], ['Partial', 'One of the several notes that sound together in a bell.'], ['Peal', 'Bells swinging and sounding together.'], ['Ring', 'All the bells of a church, tuned to one another.']]

export interface GuideProps {
  value: Whole; know: Know
  /** Rings a belfry for someone `far` metres off, or stops it. Left out where there is no sound. */
  hear?: (id: string, w: Whole, how: How, far: number) => void; ringing: string; halt: () => void
  onChange: (w: Whole) => void; undo?: () => void; onClose: () => void; onSee?: () => void
}
/** For someone who has never hung a bell: what carries its voice, one thing at a time, and then five questions that end in a belfry. */
export function BellGuide({ value, know, hear, ringing, halt, onChange, undo, onClose, onSee }: GuideProps) {
  const [page, setPage] = useState('praise'), [tried, setTried] = useState<Whole | null>(null), [took, setTook] = useState(false), [said, say] = useState<Answers>(ANSWERS)
  const l = LESSONS.find(x => x.id === page), q = QUESTIONS.find(x => x.key === page), building = !!q || page === 'yours', now = know(value)
  const step = useMemo(() => (l ? better(l.id, value, know) : null), [l, value, know]), made = useMemo(() => (building ? answer(said, value, know) : null), [building, said, value, know]), done = !!made && JSON.stringify(made) === JSON.stringify(value)
  const go = (id: string) => { halt(); setTried(null); setTook(false); setPage(id) }, take = (w: Whole) => { setTried(null); setTook(true); onChange(w) }, back = () => { setTried(null); setTook(false); undo?.() }
  const trying = (s: Step) => ({ onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== 'touch') setTried(s.whole) }, onPointerLeave: () => setTried(null), onFocus: (e: React.FocusEvent) => { if (e.target.matches(':focus-visible')) setTried(s.whole) }, onBlur: () => setTried(null), onClick: () => take(s.whole) })
  const shown = made ?? tried ?? value, known = know(shown), other = shown !== value && !done
  const ring = (say: string, id: string, w: Whole, how: How, far: number) => hear && <Listen key={id} say={say} on={ringing === id} onClick={() => hear(id, w, how, far)} />
  return <Course title="Bell guide" groups={[{ name: 'Learn', pages: LESSONS.map(pageOf) }, { name: 'Build', pages: [...QUESTIONS.map(x => ({ id: x.key, name: ASKS[x.key].name })), { id: 'yours', name: 'Your belfry' }] }, { name: 'Look up', pages: [{ id: 'words', name: 'Words' }] }]} page={page} done="yours" onPage={go} onClose={onClose} next={id => (id === 'strength' ? 'Build yours' : undefined)}>
    {l && <Page of={pageOf(l)} picture={<figure className="carry"><Picture of={l.id} whole={shown} known={known} /><div className="far"><Reach carry={now.carry} then={tried ? known.carry : undefined} /><Facts known={known} /></div></figure>}>
      {l.hear && hear && <Row>{l.hear.map(h => ring(h.label, `${l.id} ${h.label}`, { ...value, ...h.change?.(value) }, h.how, h.far))}</Row>}
      <div className="yours"><p><small>Yours now</small>{l.now(value, now)}</p><Row>{step && <Button variant="primary" {...trying(step)}>{step.say}</Button>}{took && undo && <Button icon="undo" onClick={back}>Undo</Button>}{!step && l.id !== 'praise' && <span className="good">Nothing better to suggest</span>}</Row></div>
    </Page>}
    {q && <Page of={{ id: q.key, title: q.ask, ...ASKS[q.key] }} picture={<Map known={known} now={now} other={other} />}>
      <Options label={q.ask} list={q.options.map(o => ({ value: o.value, label: o.name, line: o.line }))} value={said[q.key] as string} first={ANSWERS[q.key]} onPick={v => { halt(); say({ ...said, [q.key]: v }) }} />
      {q.key === 'voice' && <Row>{ring('Hear them', 'made', shown, 'each', 50)}</Row>}
    </Page>}
    {page === 'yours' && <div className="two"><section><h2>Your belfry</h2><p className="say">{sum(shown, value)}</p>
      <Row>{ring('In the square', 'made', shown, 'peal', 50)}{ring('In the fields', 'made far', shown, 'peal', 2000)}</Row>
      <Row>{done ? <span className="good">This is your belfry now</span> : <Button variant="primary" onClick={() => take(shown)}>Build this belfry</Button>}{took && undo && <Button icon="undo" onClick={back}>Undo</Button>}{done && onSee && <Button icon="eye" onClick={onSee}>See it in the church</Button>}</Row>
      <Disclosure label="Before it is finished"><p>Every shape here can still be changed in the Belfry panel. A founder and an engineer must check a real one, and a real bell is blessed before it first rings.</p></Disclosure></section>
      <Map known={known} now={now} other={other}><Picture of="strength" whole={shown} known={known} /></Map></div>}
    {page === 'words' && <Glossary words={WORDS} />}
  </Course>
}
/** How far the belfry of the answers is heard. A dashed ring marks the one that stands now. */
const Map = ({ known, now, other, children }: { known: Known; now: Known; other: boolean; children?: ReactNode }) => <figure className="carry">{children}<div className={children ? 'far' : 'far large'}><Reach carry={now.carry} then={other ? known.carry : undefined} /><Facts known={known} /></div></figure>
function Facts({ known: { carry: c, checks } }: { known: Known }) {
  const worst = checks.some(x => x.status === 'fails') ? 'fails' : checks.some(x => x.status === 'risk') ? 'risk' : 'stands'
  return <dl aria-live="polite"><div><dt className="day">Over the day’s work</dt><dd>{km(c.calls)}</dd></div><div><dt className="evening">On a still evening</dt><dd>{km(c.reaches)}</dd></div><div><dt>In the square</dt><dd>{Math.round(c.near)} dB</dd></div><div><dt>Strength</dt><dd data-status={worst}>{{ stands: 'Sound', risk: 'At risk', fails: 'Would fail' }[worst]}</dd></div></dl>
}
const sum = (w: Whole, was: Whole) => `${w.count === 1 ? 'One bell' : `${w.count} bells, the greatest`} ${w.largest.toFixed(2)} m wide${w.hanging === 'still' ? ', hanging still' : ''}.${Math.abs(w.height - was.height) > 0.3 ? ` Towers raised to ${w.height.toFixed(0)} m.` : ''}`
