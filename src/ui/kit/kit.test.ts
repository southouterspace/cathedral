import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** Panels still to be moved onto the kit. Take a folder out when its panel has moved; never add one. */
const WAITING = ['organ', 'belfry', 'guide']
const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.tsx') && !f.startsWith('ui/kit/') && !WAITING.some(w => f.startsWith(`${w}/`)))
/** What each shared part replaces. */
const ONCE: [what: RegExp, use: string][] = [
  [/from '@ui-sdk\/react/, 'the parts in src/ui/kit, which dress UI SDK once for everyone'],
  [/<DialRoot|useDialKit\((?!'Sun and season')/, 'Dials and DialSheet'],
  [/<select\b/, 'Pick'], [/<details\b/, 'Disclosure'], [/<dialog\b|role="dialog" aria-modal/, 'Modal or Screen'], [/<blockquote\b/, 'Quote'],
  [/<button className="primary"/, 'Button with variant="primary"'],
]
describe('the kit', () => {
  it('finds the panels', () => expect(files).toContain('land/LandPanel.tsx'))
  for (const [what, use] of ONCE) it(`is used in place of ${what.source}: ${use}`, () => expect(files.filter(f => what.test(readFileSync(`src/${f}`, 'utf8')))).toEqual([]))
})
