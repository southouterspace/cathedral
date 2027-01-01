import { useState } from 'react'
import type { BayDesign } from '../model/params'
import { numberSymbol, symbolsOf, SYMBOLS, type ChurchSymbol, type SymbolPart } from '../model/symbols'
import type { Section, SectionDef } from './controls'

const READS: Record<Section, SymbolPart[]> = {
  within: [], land: ['site'], chapels: ['piscina', 'aumbry', 'burial', 'niche'], heights: ['stair'], plan: ['plan', 'church', 'nave', 'aisles', 'choir', 'ambulatory', 'east'], bay: ['proportion'], pier: ['pier', 'stone'], arcade: ['wall', 'mortar', 'stone'], triforium: ['triforium'], window: ['window', 'glass', 'tracery', 'light'], vault: ['vault'],
  flyer: ['buttress'], buttress: ['pinnacle', 'buttress'], west: ['westFront', 'portals', 'west'], rose: ['rose', 'window'], towers: ['towers', 'spire', 'cock', 'bells'], belfry: ['bells'], organ: [], crossing: ['crossing', 'roof', 'lead', 'timber'], carving: ['capital'], saints: [], mosaic: ['gold', 'gems'],
  furnish: ['altar', 'altarSteps', 'stalls', 'font', 'labyrinth', 'pavement', 'gold', 'consecration'], ground: ['foundation', 'mortar'], light: ['light', 'east'],
}
const NUMBERS = SYMBOLS.flatMap(s => (s.part === 'number' && s.value ? [s.value] : []))

export function Reading({ s }: { s: ChurchSymbol }) {
  return <blockquote><b>{s.title}</b><span>{s.text}</span>{s.quote && <q>{s.quote}</q>}<cite>{s.silent ? 'Searched: ' : ''}{s.source}</cite></blockquote>
}

/** What the Church has read in this part, and in the numbers it is counted by. Offered, never required. */
export function Meanings({ def, design, onChange }: { def: SectionDef; design: BayDesign; onChange: (p: Partial<BayDesign>) => void }) {
  const [all, setAll] = useState(false), found = [...new Set(READS[def.id].flatMap(symbolsOf))].sort((a, b) => Number(!!a.silent) - Number(!!b.silent)), shown = all ? found : found.slice(0, 2)
  const counted = def.controls.flatMap(c => (c.kind === 'count' ? [{ c, offers: NUMBERS.filter(n => n >= c.range[0] && n <= c.range[1]) }] : [])).filter(x => x.offers.length)
  if (!found.length && !counted.length) return null
  return (
    <section className="meanings">
      {counted.length > 0 && <><h3>Numbers with a meaning</h3>{counted.map(({ c, offers }) => {
        const mine = numberSymbol(design[c.key] as number)
        return <div className="numbers" key={c.key}><span className="for">{c.label}</span><div>{offers.map(n => <button key={n} aria-pressed={design[c.key] === n} title={numberSymbol(n)!.title} onClick={() => onChange({ [c.key]: n })}>{n}</button>)}</div>{mine && <p><b>{mine.title}.</b> {mine.text} <cite>{mine.source}</cite></p>}</div>
      })}</>}
      {found.length > 0 && <><h3>What it has meant</h3>{shown.map(s => <Reading key={s.part + s.title} s={s} />)}{found.length > 2 && <button className="more" onClick={() => setAll(!all)}>{all ? 'Fewer' : `${found.length - 2} more`}</button>}</>}
    </section>
  )
}
