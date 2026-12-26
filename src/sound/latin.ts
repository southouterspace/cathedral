/** Latin as the Roman Church sings it, broken into the sounds a singer makes. */
export type Vowel = 'a' | 'e' | 'i' | 'o' | 'u'
export type Consonant = 'm' | 'n' | 'l' | 'r' | 'v' | 'f' | 's' | 'sh' | 't' | 'd' | 'p' | 'b' | 'k' | 'g' | 'y' | 'w'
export interface Sounds { onset: Consonant[]; vowels: Vowel[]; coda: Consonant[] }

const PLAIN: Record<string, Consonant[]> = { m: ['m'], n: ['n'], l: ['l'], r: ['r'], v: ['v'], f: ['f'], s: ['s'], t: ['t'], d: ['d'], p: ['p'], b: ['b'], c: ['k'], k: ['k'], q: ['k'], g: ['g'], j: ['y'], x: ['k', 's'], z: ['d', 's'], h: [] }

export function sounds(text: string): Sounds {
  const s = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ao]e/g, 'E').replace(/y/g, 'i').replace(/ph/g, 'f').replace(/([tcr])h/g, (_, c: string) => (c === 'c' ? 'k' : c))
  // The u of qu and gu, and an i before another vowel, are glides and not vowels.
  const m = /^((?:qu|[bcdfghjklmnpqrstvxz])*?)(gu(?=[aeioE])|qu(?=[aeiouE])|i(?=[aeouE]))?([aeiouE]+)([^aeiouE]*)$/.exec(s)
  if (!m) throw new Error(`Cannot pronounce “${text}”`)
  const soft = /^[eiE]/.test(m[3]), out: Consonant[] = []
  let on = m[1]
  if (soft && !m[2]) {
    if (on.endsWith('sc')) { on = on.slice(0, -2); for (const c of on) out.push(...PLAIN[c]); out.push('sh'); on = '' }
    else if (on.endsWith('c')) { for (const c of on.slice(0, -1)) out.push(...PLAIN[c]); out.push('t', 'sh'); on = '' }
    else if (on.endsWith('g')) { for (const c of on.slice(0, -1)) out.push(...PLAIN[c]); out.push('d', 'sh'); on = '' }
  }
  if (on.endsWith('gn')) { for (const c of on.slice(0, -2)) out.push(...PLAIN[c]); out.push('n', 'y'); on = '' }
  for (const c of on) out.push(...PLAIN[c])
  if (m[2]) out.push(...(m[2] === 'i' ? (['y'] as const) : ([m[2] === 'qu' ? 'k' : 'g', 'w'] as const)))
  return { onset: out, vowels: [...m[3]].map(v => (v === 'E' ? 'e' : v) as Vowel), coda: [...m[4]].flatMap(c => PLAIN[c]) }
}

/** `ti` before a vowel in the same word is said `tsi`, unless s, t or x comes first. */
export function word(syllables: string[]): Sounds[] {
  const out = syllables.map(sounds), bare = syllables.map(s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
  bare.forEach((s, i) => { if (s === 'ti' && i > 0 && /^h?[aeiou]/.test(bare[i + 1] ?? '') && !/[stx]$/.test(bare[i - 1])) out[i].onset = ['t', 's'] })
  return out
}
