import { useEffect, type ReactNode } from 'react'
import { Button, Disclosure, OptionCard, Quote, Screen } from '../ui/kit'
import './course.css'

/** One page of a guide. `line` is all that is read at first. `more` opens under “More”. */
export interface CoursePage { id: string; name: string; title: string; line: string; more: string[]; source?: CourseSource }
/** A text that a page leans on. With `quote` it is shown, and without it is only linked under “More”. */
export interface CourseSource { text: string; url: string; quote?: string }
export interface CourseGroup { name: string; pages: { id: string; name: string }[] }

/** A full screen that leads somebody who knows nothing from the first idea to a finished piece of work. Pages before `done` count as progress. */
export function Course({ title, groups, page, done, onPage, onClose, next, children }: { title: string; groups: CourseGroup[]; page: string; done: string; onPage: (id: string) => void; onClose: () => void; next?: (page: string) => string | undefined; children: ReactNode }) {
  const all = groups.flatMap(g => g.pages.map(p => ({ id: p.id, name: p.name, group: g.name, show: p.id === page && <div className="leaf">{children}</div> }))), at = all.findIndex(p => p.id === page), end = all.findIndex(p => p.id === done)
  useEffect(() => { document.querySelector('.course [role="tab"][aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [page])
  return <Screen className="course" title={title} open onOpen={on => { if (!on) onClose() }} pages={all} page={page} onPage={onPage}
    foot={<><Button disabled={at <= 0} onClick={() => onPage(all[at - 1].id)}>Back</Button><progress max={end} value={Math.min(at, end)} aria-label="Progress" /><Button variant="primary" disabled={at >= end} onClick={() => onPage(all[at + 1].id)}>{next?.(page) ?? 'Next'}</Button></>} />
}
const Out = ({ to }: { to: CourseSource }) => <a href={to.url} target="_blank" rel="noreferrer">{to.text}</a>
/** A page with its words at the left and a picture at the right. Whatever is to be heard or answered goes between. */
export function Page({ of, picture, children }: { of: CoursePage; picture: ReactNode; children?: ReactNode }) {
  return <div className="two"><section><h2>{of.title}</h2><p className="say">{of.line}</p>{children}{of.source?.quote && <Quote quote={of.source.quote} source={<Out to={of.source} />} />}
    <Disclosure key={of.id} label="More">{of.more.map(t => <p key={t}>{t}</p>)}{of.source && !of.source.quote && <p><Out to={of.source} /></p>}</Disclosure></section>{picture}</div>
}
export const Row = ({ children }: { children: ReactNode }) => <div className="hears">{children}</div>
/** A button that sounds something, and stops it again. */
export function Listen({ say, on, waiting, disabled, onClick }: { say: string; on: boolean; waiting?: boolean; disabled?: boolean; onClick: () => void }) {
  return <Button className="hear" icon={on ? 'stop' : 'play'} aria-pressed={on} disabled={disabled} onClick={onClick}>{say}{on && waiting && <small>loading</small>}</Button>
}
/** One choice of a few, each with a line about it. `first` is the one to suggest. */
export function Options<T extends string>({ label, list, value, first, onPick }: { label: string; list: { value: T; label: string; line: string }[]; value: T; first?: T; onPick: (v: T) => void }) {
  return <div className="options" role="group" aria-label={label}>{list.map(c => <OptionCard key={c.value} title={c.label} note={c.line} badge={c.value === first ? 'Suggested' : undefined} aria-pressed={c.value === value} onClick={() => onPick(c.value)} />)}</div>
}
export function Glossary({ words }: { words: [string, string][] }) { return <><header><h2>Words</h2></header><dl className="glossary">{words.map(([w, t]) => <div key={w}><dt>{w}</dt><dd>{t}</dd></div>)}</dl></> }
