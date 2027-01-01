import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/react/collapsible'
import { useState, type ComponentProps, type ReactNode } from 'react'
import { Hint } from './Button'
import { Segmented } from './fields'
import { Icon } from './Icon'
import { quiet } from './quiet'

/** The frame of every panel: its name, one (i), its tools, and what the part has meant on a page of its own. */
export function Panel({ name, title, about, tools, meaning, children }: { name?: string; title: string; about?: ReactNode; tools?: ReactNode; /** Scripture and the Fathers on this part. */ meaning?: ReactNode; children: ReactNode }) {
  const [page, setPage] = useState<'design' | 'meaning'>('design'), reading = quiet && !!meaning && page === 'meaning'
  return <section className={`k-panel ${name ?? ''}`.trim()}>
    <div className="lead"><h2>{title}{quiet && about && <Hint about={title}>{about}</Hint>}</h2>{tools && <div className="k-tools">{tools}</div>}{!quiet && about && <p>{about}</p>}</div>
    {quiet && meaning && <Segmented label="What to show" value={page} options={[{ value: 'design', label: 'Design' }, { value: 'meaning', label: 'Meaning' }]} onChange={setPage} />}
    {reading ? <div className="k-reading">{meaning}</div> : children}
    {!quiet && meaning}
  </section>
}
/** A heading inside a panel. */
export const Heading = ({ children, hint }: { children: string; hint?: ReactNode }) => <><h3 className="k-heading">{children}{quiet && hint && <Hint about={children}>{hint}</Hint>}</h3>{!quiet && hint && <p className="fact">{hint}</p>}</>
/** What the design comes to, in figures. Never an explanation. */
export const Facts = ({ items }: { items: readonly (readonly [name: string, value: ReactNode] | false | null | undefined)[] }) => <dl className="k-facts">{items.map(x => x && <div key={x[0]}><dt>{x[0]}</dt><dd>{x[1]}</dd></div>)}</dl>

/** Details that few need at once. */
export function Disclosure({ label, count, hint, className = '', children }: { label: string; count?: number; hint?: ReactNode; className?: string; children: ReactNode }) {
  return <Collapsible className={`k-more ${className}`.trim()}><div><CollapsibleTrigger><Icon name="right" />{label}{count !== undefined && <small>{count}</small>}</CollapsibleTrigger>{hint && <Hint about={label}>{hint}</Hint>}</div><CollapsiblePanel>{children}</CollapsiblePanel></Collapsible>
}

export type State = 'stands' | 'risk' | 'fails'
/** The one way that sound, at risk and failing are shown: by shape and by colour. */
export const Status = ({ state, children }: { state: State; children?: ReactNode }) => <i data-status={state}>{children}</i>
/** Something that wants attention, and what can be done about it. */
export function Notice({ state = 'risk', title, children, actions }: { state?: State; title?: string; children?: ReactNode; actions?: ReactNode }) {
  return <div className="k-notice" data-status={state} role="status">{title && <b><Status state={state} />{title}</b>}{children && <p>{children}</p>}{actions && <div>{actions}</div>}</div>
}

/** A choice that is shown before it is made: a picture, a name, and only then words. */
export function OptionCard({ picture, title, note, badge, warn, tool, ...act }: { picture?: ReactNode; title: string; note?: ReactNode; badge?: string; warn?: { state: State; text: string } | null; /** A button beside the choice, such as one to hear it. */ tool?: ReactNode } & Omit<ComponentProps<'button'>, 'title'>) {
  return <div className="k-option card" data-picture={!!picture}><button type="button" {...act} className={`option${picture ? '' : ' plain'}`}>{picture}<span><b>{title}{badge && <mark>{badge}</mark>}</b>{note && <small>{note}</small>}{warn && <small className="warn"><Status state={warn.state} />{warn.text}</small>}</span></button>{tool}</div>
}

/** Choices known by their look, side by side. */
export const Tiles = ({ label, columns, className = '', children }: { label: string; columns: number; className?: string; children: ReactNode }) => <div className={`k-tiles ${className}`.trim()} role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>{children}</div>
export const Tile = ({ picture, children, ...act }: { picture: ReactNode } & ComponentProps<'button'>) => <button type="button" {...act} className="k-tile">{picture}<span>{children}</span></button>

export function Quote({ title, text, quote, source }: { title?: string; text?: ReactNode; quote?: string; source: ReactNode }) {
  return <blockquote>{title && <b>{title}</b>}{text && <span>{text}</span>}{quote && <q>{quote}</q>}<cite>{source}</cite></blockquote>
}
