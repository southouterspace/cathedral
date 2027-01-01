import { useRef, useState, type ReactElement } from 'react'
import { weightOf } from '../layout'
import { mendOrgan, temperOf } from '../design'
import { furnish } from '../inside'
import { dossier, pipeList, scaleList } from '../papers'
import { Button, Panel } from '../../ui/kit'
import { save } from '../parts'
import { reckon } from '../pipes'
import { toScala } from '../tuning'
import type { Desk } from './desk'
import { FrontSheet, PlanSheet, SectionSheet } from './Sheets'

/** Papers to take away: for the pipe maker, the joiner and the client. */
export function Papers({ k }: { k: Desk }) {
  const { o, l } = k, file = useRef<HTMLInputElement>(null), [say, setSay] = useState(''), name = `organ-${o.style}`
  const draw = async () => { const { renderToStaticMarkup } = await import('react-dom/server'), f = furnish(o, l.main, !!l.back), svg = (x: ReactElement) => renderToStaticMarkup(x); return { front: svg(<FrontSheet o={o} l={l} />), section: svg(<SectionSheet o={o} l={l} f={f} />), plan: svg(<PlanSheet o={o} l={l} f={f} />) } }
  const book = async () => { const d = await draw(); return dossier(o, [d.front, d.section, d.plan], { high: l.main.crowned, wide: l.main.width, deep: l.main.depth, weight: weightOf(o, l) }) }
  const print = async () => {
    const page = document.createElement('iframe'); page.style.cssText = 'position:fixed;width:210mm;height:297mm;left:-400mm;top:0;border:0'; page.title = 'Organ dossier'; page.srcdoc = await book()
    page.onload = () => { const w = page.contentWindow!; w.onafterprint = () => page.remove(); w.focus(); w.print() }; document.body.append(page)
  }
  const go = (f: () => void | Promise<void>) => () => { setSay(''); void Promise.resolve().then(f).catch(e => { console.error(e); setSay('That could not be made.') }) }
  const one = (title: string, text: string, acts: [string, () => void | Promise<void>][]) => <div className="paperrow" key={title}><div><b>{title}</b><p>{text}</p></div><div className="row">{acts.map(([a, f]) => <Button key={a} onClick={go(f)}>{a}</Button>)}</div></div>
  return <Panel title="Papers">
    {one('The dossier', 'Everything in one book. The print window can save it as a PDF.', [['Print', print], ['Save as a web page', async () => save(`${name}.html`, await book(), 'text/html')]])}
    {one('Pipe list', `${reckon(o).pipes.toLocaleString('en')} pipes, with every measure.`, [['Save as CSV', () => save(`${name}-pipes.csv`, pipeList(o), 'text/csv')]])}
    {one('Scale sheet', 'Widths, mouths and cut-ups at every C.', [['Save as CSV', () => save(`${name}-scales.csv`, scaleList(o), 'text/csv')]])}
    {one('Drawings', 'One to fifty, in millimetres.', [['Front', async () => save(`${name}-front.svg`, (await draw()).front, 'image/svg+xml')], ['Section', async () => save(`${name}-section.svg`, (await draw()).section, 'image/svg+xml')], ['Plan', async () => save(`${name}-plan.svg`, (await draw()).plan, 'image/svg+xml')]])}
    {one('Tuning', 'A Scala file, for other instruments.', [['Save', () => save('tuning.scl', toScala(temperOf(o)))]])}
    {one('This organ', 'To keep, or to bring into another church.', [['Save', () => save(`${name}.json`, JSON.stringify({ organ: o }, null, 1), 'application/json')], ['Open', () => file.current?.click()]])}
    <input ref={file} type="file" accept=".json,application/json" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f && f.size < 4e6) void f.text().then(t => { const x = JSON.parse(t) as { organ?: { divisions?: unknown } }; if (!x?.organ || !Array.isArray(x.organ.divisions)) throw new Error('no organ'); const made = mendOrgan(x.organ); if (!made) throw new Error('no organ'); k.edit(made); setSay('The organ is opened.') }).catch(() => setSay('There is no organ in that file.')) }} />
    {say && <p role="status">{say}</p>}
  </Panel>
}
