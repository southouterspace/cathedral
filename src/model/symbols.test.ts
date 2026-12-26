import { expect, test } from 'vitest'
import { numberSymbol, PARTS, SYMBOLS, symbolsOf, type SymbolPart } from './symbols'
import passages from './symbols.passages.json'

const AUTHORS = /^(Durandus, |Suger, |Augustine, |Basil, |Cyril of Jerusalem, |John of Damascus, |Irenaeus, |Eusebius, |City of God |Letter \d|(1 )?[A-Z][a-z]+ (of Canticles )?\d+:\d)/

test('every part has an entry, and every entry can be shown', () => {
  for (const part of Object.keys(PARTS) as SymbolPart[]) expect(symbolsOf(part), part).not.toHaveLength(0)
  for (const s of SYMBOLS) {
    expect(PARTS[s.part], s.title).toBeTruthy()
    for (const t of [s.title, s.text, s.source]) expect(t.trim(), s.title).toBe(t)
    expect(s.text.length, s.title).toBeGreaterThan(20)
    expect([s.title, s.text, s.source, s.quote ?? ''].join(), s.title).not.toMatch(/['"]/)
  }
  expect(new Set(SYMBOLS.map(s => s.part + s.title)).size).toBe(SYMBOLS.length)
})

test('only Scripture, the Fathers, Durandus and Suger are cited', () => {
  for (const s of SYMBOLS) for (const cited of s.source.split('; ')) expect(cited).toMatch(AUTHORS)
})

test('every quotation is word for word in its source', () => {
  const kept: Record<string, { source: string; passage: string }> = passages
  const quoted = SYMBOLS.filter(s => s.quote)
  for (const s of quoted) {
    expect(kept[s.quote!], s.quote).toBeTruthy()
    expect(kept[s.quote!].passage).toContain(s.quote)
    expect(s.source).toContain(kept[s.quote!].source)
  }
  expect(Object.keys(kept).sort()).toEqual([...new Set(quoted.map(s => s.quote!))].sort())
})

test('a part without a meaning says so and claims nothing', () => {
  const silent = SYMBOLS.filter(s => s.silent)
  for (const part of ['rose', 'labyrinth', 'ambulatory', 'triforium', 'buttress'] as const) expect(symbolsOf(part).every(s => s.silent), part).toBe(true)
  for (const s of silent) { expect(s.title).toMatch(/^No /); expect(s.quote).toBeUndefined() }
})

test('Suger is reported, not quoted, while his translation is in copyright', () => {
  for (const { source } of Object.values(passages)) expect(source).not.toContain('Suger')
})

test('numbers are found by their value', () => {
  for (const s of SYMBOLS) expect(s.value !== undefined, s.title).toBe(s.part === 'number')
  expect(numberSymbol(12)?.title).toContain('Apostles'); expect(numberSymbol(13)).toBeUndefined()
  expect(numberSymbol(153)?.text).toContain('seventeen'); expect(Array.from({ length: 17 }, (_, i) => i + 1).reduce((a, b) => a + b)).toBe(153)
})
