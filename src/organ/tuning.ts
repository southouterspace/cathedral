/** Temperaments, as cents above C for the twelve notes. */
export type TemperId = 'pythagorean' | 'meantone' | 'werckmeister' | 'kirnberger' | 'vallotti' | 'equal'
const PURE = 1200 * Math.log2(1.5), COMMA = 1200 * Math.log2(531441 / 524288), SYNTONIC = 1200 * Math.log2(81 / 80)
/** Notes in the order of fifths from E flat to G sharp. */
const CHAIN = [3, 10, 5, 0, 7, 2, 9, 4, 11, 6, 1, 8]
/** Goes up by fifths, each narrowed by so much. `narrow[i]` belongs to the fifth from CHAIN[i] to the next. */
function chain(narrow: (i: number) => number) {
  const c = new Array<number>(12).fill(0); let at = 0; const put: [number, number][] = [[CHAIN[0], 0]]
  for (let i = 0; i < 11; i++) { at += PURE - narrow(i); put.push([CHAIN[i + 1], at]) }
  const zero = put.find(([n]) => n === 0)![1]; for (const [n, v] of put) c[n] = (((v - zero) % 1200) + 1200) % 1200
  return c
}
export interface Temper { name: string; since: number; about: string; cents: number[] }
export const TEMPERS: Record<TemperId, Temper> = {
  pythagorean: { name: 'Pythagorean', since: 1000, about: 'Every fifth pure, as medieval organs were tuned. Thirds are wide and restless, which is why the old music comes to rest on fifths.', cents: chain(() => 0) },
  meantone: { name: 'Quarter-comma meantone', since: 1470, about: 'Eight pure thirds, bought with narrow fifths. The common keys are sweeter than anything heard today, and A flat howls.', cents: chain(() => SYNTONIC / 4) },
  werckmeister: { name: 'Werckmeister III', since: 1691, about: 'Four fifths narrowed by a quarter of the comma, the rest pure. Every key can be used, and each has a colour of its own.', cents: chain(i => ([0, 7, 2, 11].includes(CHAIN[i]) ? COMMA / 4 : 0)) },
  kirnberger: { name: 'Kirnberger III', since: 1779, about: 'C to E is pure. The common keys are calm, and the far ones are keen.', cents: chain(i => ([0, 7, 2, 9].includes(CHAIN[i]) ? SYNTONIC / 4 : 0)) },
  vallotti: { name: 'Vallotti', since: 1754, about: 'Six fifths share the comma, among the white notes. Smooth, with only a shade of difference between keys.', cents: chain(i => ([5, 0, 7, 2, 9, 4].includes(CHAIN[i]) ? COMMA / 6 : 0)) },
  equal: { name: 'Equal', since: 1850, about: 'Every key alike, and no third pure. The symphonic organ wants it, because its music goes everywhere.', cents: Array.from({ length: 12 }, (_, i) => i * 100) },
}
/** The sound of a key, in hertz. A keeps the pitch it is given. */
export function keyHz(midi: number, a: number, t: TemperId) {
  const c = TEMPERS[t].cents, n = ((midi % 12) + 12) % 12, oct = Math.floor(midi / 12) - 5
  return a * 2 ** ((c[n] - c[9]) / 1200 + oct)
}
/** How far a major third, or a fifth, is from pure, in cents. */
export const thirdOff = (t: TemperId, root: number) => { const c = TEMPERS[t].cents; return ((c[(root + 4) % 12] - c[root] + 1200) % 1200) - 1200 * Math.log2(1.25) }
export const fifthOff = (t: TemperId, root: number) => { const c = TEMPERS[t].cents; return ((c[(root + 7) % 12] - c[root] + 1200) % 1200) - PURE }
