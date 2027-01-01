import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './course.css'

/** One page of a guide. `line` is all that is read at first. `more` opens under “More”. */
export interface CoursePage { id: string; name: string; title: string; line: string; more: string[]; source?: CourseSource }
/** A text that a page leans on. With `quote` it is shown, and without it is only linked under “More”. */
export interface CourseSource { text: string; url: string; quote?: string }
export interface CourseGroup { name: string; pages: { id: string; name: string }[] }

/** A full screen that leads somebody who knows nothing from the first idea to a finished piece of work. Pages before `done` count as progress. */
export function Course({ title, groups, page, done, onPage, onClose, next, children }: { title: string; groups: CourseGroup[]; page: string; done: string; onPage: (id: string) => void; onClose: () => void; next?: (page: string) => string | undefined; children: ReactNode }) {
  const pages = groups.flatMap(g => g.pages.map(p => p.id)), at = pages.indexOf(page), end = pages.indexOf(done), box = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null), close = useRef(onClose); useEffect(() => { close.current = onClose })
  useEffect(() => { const was = document.activeElement as HTMLElement | null; box.current?.focus(); const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }; addEventListener('keydown', key); return () => { removeEventListener('keydown', key); was?.focus?.() } }, [])
  useEffect(() => { body.current?.scrollTo(0, 0); box.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [page])
  return createPortal(<div className="course" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
    <div className="top"><h1>{title}</h1><button onClick={onClose}>Close</button></div>
    <nav aria-label="Pages">{groups.map(g => <div key={g.name}><h2>{g.name}</h2>{g.pages.map(p => <button key={p.id} aria-current={p.id === page ? 'page' : undefined} onClick={() => onPage(p.id)}>{p.name}</button>)}</div>)}</nav>
    <div className="body" ref={body}><div className="leaf">{children}</div></div>
    <div className="foot"><button disabled={at <= 0} onClick={() => onPage(pages[at - 1])}>Back</button><progress max={end} value={Math.min(at, end)} aria-label="Progress" /><button className="primary" disabled={at >= end} onClick={() => onPage(pages[at + 1])}>{next?.(page) ?? 'Next'}</button></div>
  </div>, document.body)
}
/** A page with its words at the left and a picture at the right. Whatever is to be heard or answered goes between. */
export function Page({ of, picture, children }: { of: CoursePage; picture: ReactNode; children?: ReactNode }) {
  return <div className="two"><section><h2>{of.title}</h2><p className="say">{of.line}</p>{children}{of.source?.quote && <blockquote>“{of.source.quote}”<cite><a href={of.source.url} target="_blank" rel="noreferrer">{of.source.text}</a></cite></blockquote>}
    <details key={of.id}><summary>More</summary>{of.more.map(t => <p key={t}>{t}</p>)}{of.source && !of.source.quote && <p><a href={of.source.url} target="_blank" rel="noreferrer">{of.source.text}</a></p>}</details></section>{picture}</div>
}
export const Row = ({ children }: { children: ReactNode }) => <div className="hears">{children}</div>
/** A button that sounds something, and stops it again. */
export function Listen({ say, on, waiting, disabled, onClick }: { say: string; on: boolean; waiting?: boolean; disabled?: boolean; onClick: () => void }) {
  return <button className="hear" aria-pressed={on} disabled={disabled} onClick={onClick}><i aria-hidden>{on ? '■' : '▶'}</i>{say}{on && waiting && <small>loading</small>}</button>
}
/** One choice of a few, each with a line about it. `first` is the one to suggest. */
export function Options<T extends string>({ label, list, value, first, onPick }: { label: string; list: { value: T; label: string; line: string }[]; value: T; first?: T; onPick: (v: T) => void }) {
  return <div className="options" role="group" aria-label={label}>{list.map(c => <button key={c.value} aria-pressed={c.value === value} onClick={() => onPick(c.value)}><b>{c.label}{c.value === first && <em>Suggested</em>}</b><small>{c.line}</small></button>)}</div>
}
export function Glossary({ words }: { words: [string, string][] }) { return <><header><h2>Words</h2></header><dl className="glossary">{words.map(([w, t]) => <div key={w}><dt>{w}</dt><dd>{t}</dd></div>)}</dl></> }
