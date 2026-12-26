import { expect, test } from 'vitest'
import { CHAPTERS, LIFE_ORDER, pairOfScene, pickStory, STORY, WHY_PAIRS } from './story'
import passages from './story.passages.json'

const FATHERS = /^(Augustine|Ambrose|Cyril of Jerusalem|Irenaeus), /
const SCRIPTURE = /^([1-4] )?[A-Z][a-z]+ \d/
const everything: { title?: string; who?: string; text: string; source: string; quote?: string }[] = [...Object.values(CHAPTERS), ...WHY_PAIRS, ...STORY.flatMap(p => [p.type, p.fulfilment, p.parallel])]

test('each pair joins two scenes that no other pair uses', () => {
  const scenes = STORY.flatMap(p => [p.type.scene, p.fulfilment.scene])
  expect(new Set(scenes).size).toBe(scenes.length); expect(new Set(STORY.map(p => p.id)).size).toBe(STORY.length)
  for (const scene of scenes) { expect(scene).toMatch(/^[a-z]+(-[a-z]+)*$/); expect(pairOfScene(scene), scene).toBeTruthy() }
  expect(pairOfScene('nowhere')).toBeUndefined()
})

test('every text can be shown, and carries a quotation and its source', () => {
  for (const s of everything) {
    const name = s.title ?? s.source
    for (const t of [s.title ?? s.who!, s.text, s.source]) { expect(t.trim(), name).toBe(t); expect(t, name).not.toBe('') }
    expect(s.quote, name).toBeTruthy()
    expect([s.title, s.who, s.text, s.source, s.quote].join(), name).not.toMatch(/['"]/)
  }
})

test('every pair says who draws the parallel, and the source agrees', () => {
  for (const { id, parallel: { by, source } } of STORY) {
    expect(source, id).toMatch(by === 'Scripture' ? SCRIPTURE : by === 'Father' ? FATHERS : /^Tertullian, /)
    for (const cited of source.split('; ')) expect(SCRIPTURE.test(cited) || FATHERS.test(cited) || by === 'Writer', cited).toBe(true)
  }
  for (const s of STORY.flatMap(p => [p.type, p.fulfilment])) for (const cited of s.source.split('; ')) expect(cited).toMatch(SCRIPTURE)
})

test('every quotation is word for word in its source', () => {
  const kept: Record<string, { source: string; passage: string }> = passages
  for (const s of everything) {
    expect(kept[s.quote!], s.quote).toBeTruthy()
    expect(kept[s.quote!].passage).toContain(s.quote)
    expect(s.source).toContain(kept[s.quote!].source)
  }
  expect(Object.keys(kept).sort()).toEqual([...new Set(everything.map(s => s.quote!))].sort())
})

test('modern scholars are reported, not quoted, and can be looked up', () => {
  const notes = STORY.flatMap(p => p.scholar ?? [])
  expect(new Set(notes.map(n => n.who)).size).toBe(3)
  for (const n of notes) {
    expect(Object.keys(n)).not.toContain('quote'); expect(n.source.startsWith(n.who + ', '), n.source).toBe(true)
    expect(n.text).toContain(n.who.split(' ')[1]); expect(n.text + n.source).not.toMatch(/['"]/); expect(n.link).toMatch(/^https:/)
  }
})

test('the story runs from the first light to Christ in glory, chapter by chapter', () => {
  const chapters = Object.keys(CHAPTERS), order = STORY.map(p => chapters.indexOf(p.chapter))
  expect(order).toEqual([...order].sort((a, b) => a - b))
  expect(STORY[0].type.scene).toBe('creation-light'); expect(STORY.at(-1)!.fulfilment.scene).toBe('majesty')
  const at = (scene: string) => STORY.findIndex(p => p.fulfilment.scene === scene)
  expect(at('crucifixion')).toBeLessThan(at('resurrection'))
  expect(new Set(STORY.map(p => p.chapter)).size).toBe(chapters.length - 1) // the last chapter is the age of the fulfilments themselves
})

test('the life of Christ tells every fulfilment once', () => {
  expect([...LIFE_ORDER].sort()).toEqual(STORY.map(p => p.fulfilment.scene).sort())
})

test('a small church keeps the most important pairs, in order', () => {
  const first = STORY.filter(p => p.rank === 1)
  expect(pickStory(first.length)).toEqual(first)
  for (const n of [0, 5, 20, 32, 99]) {
    const kept = pickStory(n)
    expect(kept).toHaveLength(Math.min(n, STORY.length)); expect(kept).toEqual(STORY.filter(p => kept.includes(p)))
  }
})
