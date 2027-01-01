import { Dialog, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog'
import { useMemo, useState } from 'react'
import './guide.css'
import { ANSWERS, answer, better, km, LESSONS, QUESTIONS, type Answers, type Know, type Step } from './lessons'
import type { How } from './listen'
import { Picture, Reach } from './Pictures'
import type { Whole } from './whole'

export interface GuideProps {
  value: Whole; know: Know
  /** Rings a belfry for someone `far` metres off, or stops it. Left out where there is no sound. */
  hear?: (id: string, w: Whole, how: How, far: number) => void; ringing: string
  onChange: (w: Whole) => void; undo?: () => void; onClose: () => void; onSee?: () => void
}
/** For someone who has never hung a bell: what carries its voice, one thing at a time, and then five questions that end in a belfry. */
export function Guide({ value, know, hear, ringing, onChange, undo, onClose, onSee }: GuideProps) {
  const [at, setAt] = useState(0), [tried, setTried] = useState<Whole | null>(null), [said, say] = useState<Answers>(ANSWERS)
  const now = know(value), then = tried ? know(tried) : null, asking = at === LESSONS.length, l = LESSONS[Math.min(at, LESSONS.length - 1)]
  const step = useMemo(() => (asking ? null : better(l.id, value, know)), [asking, l, value, know]), made = useMemo(() => (asking ? answer(said, value, know) : null), [asking, said, value, know]), done = !!made && JSON.stringify(made) === JSON.stringify(value)
  const go = (i: number) => { setTried(null); setAt(i); document.querySelector('.carry .page')?.scrollTo(0, 0) }, take = (w: Whole) => { setTried(null); onChange(w) }
  const trying = (s: Step) => ({ onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== 'touch') setTried(s.whole) }, onPointerLeave: () => setTried(null), onFocus: (e: React.FocusEvent) => { if (e.target.matches(':focus-visible')) setTried(s.whole) }, onBlur: () => setTried(null), onClick: () => take(s.whole) })
  const shown = asking ? made! : tried ?? value, known = asking ? know(made!) : then ?? now, compared = asking && !done ? known : then
  return <Dialog defaultOpen onOpenChange={open => { if (!open) onClose() }}><DialogContent className="carry">
    <header><DialogTitle>Make the bells carry</DialogTitle><div>{undo && <button onClick={() => { setTried(null); undo() }}>Undo</button>}<DialogClose>Done</DialogClose></div></header>
    <nav aria-label="Lessons">{LESSONS.map((x, i) => <button key={x.id} aria-current={i === at ? 'page' : undefined} onClick={() => go(i)}><i>{i + 1}</i>{x.title}</button>)}<button className="ask" aria-current={asking ? 'page' : undefined} onClick={() => go(LESSONS.length)}>Design it with me</button></nav>
    <main className="page">
      {asking ? <>
        <h3>Design it with me</h3><p className="line">Five answers, and the belfry that serves them.</p>
        {QUESTIONS.map(q => <fieldset key={q.key}><legend>{q.ask}</legend><div>{q.options.map(o => <button key={o.value} aria-pressed={said[q.key] === o.value} onClick={() => say({ ...said, [q.key]: o.value })}><b>{o.name}</b><small>{o.line}</small></button>)}</div></fieldset>)}
      </> : <>
        <h3>{l.title}</h3><p className="line">{l.line}</p>
        <Picture of={l.id} whole={shown} known={known} />
        <div className="does"><p><small>Yours now</small>{l.now(value, now)}</p>
          {step ? <button className="primary" {...trying(step)}>{step.say}</button> : l.id !== 'praise' && <span className="good">Nothing better to suggest here</span>}</div>
        {hear && l.hear && <div className="hear"><small>Listen</small>{l.hear.map(h => { const id = `${l.id} ${h.label}`; return <button key={id} aria-pressed={ringing === id} onClick={() => hear(id, { ...value, ...h.change?.(value) }, h.how, h.far)}>{ringing === id ? 'Stop' : h.label}</button> })}</div>}
        <details key={l.id}><summary>Why</summary><p>{l.body}</p></details>
        {l.quote && <blockquote>“{l.quote.text}”<cite>{l.quote.source}</cite></blockquote>}
      </>}
    </main>
    <aside aria-live="polite">
      <Reach carry={now.carry} then={compared?.carry} />
      <dl><div><dt className="day">Over the day’s work</dt><dd>{km(known.carry.calls)}</dd></div><div><dt className="evening">On a still evening</dt><dd>{km(known.carry.reaches)}</dd></div><div><dt>In the square</dt><dd>{Math.round(known.carry.near)} dB</dd></div><div><dt>Strength</dt><dd data-status={worst(known.checks)}>{{ stands: 'Sound', risk: 'At risk', fails: 'Would fail' }[worst(known.checks)]}</dd></div></dl>
      {asking && <><p className="sum">{sum(made!, value)}</p><div className="does">{hear && <button aria-pressed={ringing === 'made'} onClick={() => hear('made', made!, 'peal', 50)}>{ringing === 'made' ? 'Stop' : 'Listen'}</button>}{done ? <span className="good">This is your belfry</span> : <button className="primary" onClick={() => take(made!)}>Build this belfry</button>}</div></>}
      {onSee && <button onClick={onSee}>See it in the church</button>}
    </aside>
    <footer><button disabled={!at} onClick={() => go(at - 1)}>Back</button>{!asking && <button className="primary" onClick={() => go(at + 1)}>{at === LESSONS.length - 1 ? 'Design it with me' : 'Next'}</button>}</footer>
  </DialogContent></Dialog>
}
const worst = (c: { status: 'stands' | 'risk' | 'fails' }[]) => (c.some(x => x.status === 'fails') ? 'fails' : c.some(x => x.status === 'risk') ? 'risk' : 'stands')
const sum = (w: Whole, was: Whole) => `${w.count === 1 ? 'One bell' : `${w.count} bells`}, the greatest ${w.largest.toFixed(2)} m wide${w.hanging === 'still' ? ', hanging still' : ''}.${Math.abs(w.height - was.height) > 0.3 ? ` Towers raised to ${w.height.toFixed(0)} m.` : ''}`
