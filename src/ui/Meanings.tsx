import { useState } from 'react'
import type { BayDesign } from '../model/params'
import { numberSymbol, symbolsOf, SYMBOLS, type ChurchSymbol, type SymbolPart } from '../model/symbols'
import type { Section, SectionDef } from './controls'
import { Button, Chips, Quote, quiet } from './kit'

const READS: Record<Section, SymbolPart[]> = {
  within: [], waves: ['wall'], masonry: ['stone', 'mortar', 'wall'], land: ['site'], chapels: ['piscina', 'aumbry', 'burial', 'niche'], heights: ['stair'], seating: ['seats', 'stalls', 'nave'], sanctuary: ['altar', 'altarSteps', 'altarCross', 'candles', 'linen', 'veils', 'pyx', 'pulpit'], plan: ['plan', 'church', 'nave', 'aisles', 'choir', 'ambulatory', 'east'], bay: ['proportion'], pier: ['pier', 'stone'], arcade: ['wall', 'mortar', 'stone'], triforium: ['triforium'], window: ['window', 'glass', 'tracery', 'light'], vault: ['vault'],
  flyer: ['buttress'], buttress: ['pinnacle', 'buttress'], west: ['westFront', 'portals', 'west'], rose: ['rose', 'window'], towers: ['towers', 'spire', 'cock', 'bells'], belfry: ['bells'], organ: [], lighting: [], crossing: ['crossing', 'roof', 'lead', 'timber'], dome: ['dome', 'lead'], carving: ['capital'], saints: [], mosaic: ['gold', 'gems'],
  labyrinth: ['labyrinth', 'pavement'], furnish: ['altar', 'altarSteps', 'stalls', 'font', 'labyrinth', 'pavement', 'gold', 'consecration'], ground: ['foundation', 'mortar'], light: ['light', 'east'],
}
const NUMBERS = SYMBOLS.flatMap(s => (s.part === 'number' && s.value ? [s.value] : []))

export const Reading = ({ s }: { s: ChurchSymbol }) => <Quote title={s.title} text={s.text} quote={s.quote} source={`${s.silent ? 'Searched: ' : ''}${s.source}`} />

const readings = (def: SectionDef) => [...new Set(READS[def.id].flatMap(symbolsOf))].sort((a, b) => Number(!!a.silent) - Number(!!b.silent))
const counts = (def: SectionDef) => def.controls.flatMap(c => (c.kind === 'count' ? [{ c, offers: NUMBERS.filter(n => n >= c.range[0] && n <= c.range[1]) }] : [])).filter(x => x.offers.length)
/** Whether there is anything to read here. */
export const hasMeaning = (def: SectionDef) => readings(def).length + counts(def).length > 0

/** What the Church has read in this part, and in the numbers it is counted by. Offered, never required. */
export function Meanings({ def, design, onChange }: { def: SectionDef; design: BayDesign; onChange: (p: Partial<BayDesign>) => void }) {
  const [all, setAll] = useState(false), found = readings(def), shown = all || quiet ? found : found.slice(0, 2), counted = counts(def)
  if (!found.length && !counted.length) return null
  return (
    <section className="meanings">
      {counted.length > 0 && <><h3>Numbers with a meaning</h3>{counted.map(({ c, offers }) => {
        const mine = numberSymbol(design[c.key] as number)
        return <div className="numbers" key={c.key}><span className="for">{c.label}</span><Chips label={c.label} value={String(design[c.key])} options={offers.map(n => ({ value: String(n), label: String(n), title: numberSymbol(n)!.title }))} onChange={n => onChange({ [c.key]: Number(n) })} />{mine && <p><b>{mine.title}.</b> {mine.text} <cite>{mine.source}</cite></p>}</div>
      })}</>}
      {found.length > 0 && <><h3>What it has meant</h3>{shown.map(s => <Reading key={s.part + s.title} s={s} />)}{found.length > 2 && !quiet && <Button className="more" onClick={() => setAll(!all)}>{all ? 'Fewer' : `${found.length - 2} more`}</Button>}</>}
    </section>
  )
}
