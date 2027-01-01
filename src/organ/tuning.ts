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
const centsOf = (t: TemperId | Temper) => (typeof t === 'string' ? TEMPERS[t] : t).cents
export function keyHz(midi: number, a: number, t: TemperId | Temper) {
  const c = centsOf(t), n = ((midi % 12) + 12) % 12, oct = Math.floor(midi / 12) - 5
  return a * 2 ** ((c[n] - c[9]) / 1200 + oct)
}
/** How far a major third, or a fifth, is from pure, in cents. */
export const thirdOff = (t: TemperId | Temper, root: number) => { const c = centsOf(t); return ((c[(root + 4) % 12] - c[root] + 1200) % 1200) - 1200 * Math.log2(1.25) }
export const fifthOff = (t: TemperId | Temper, root: number) => { const c = centsOf(t); return ((c[(root + 7) % 12] - c[root] + 1200) % 1200) - PURE }

/** How often two notes beat against each other, in a second. Below nothing the upper note is flat of pure. */
export const beats = (low: number, high: number, up: 3 | 5, down: 2 | 4) => high * down - low * up
/** The chain of fifths by which an organ is tuned, and the thirds that prove it, within the octave from F below middle C. */
export function bearings(a: number, t: TemperId | Temper) {
  const hz = (k: number) => keyHz(k, a, t), out: { low: number; high: number; kind: 'fifth' | 'fourth' | 'third'; rate: number }[] = []
  for (let root = 53; root <= 64; root++) {
    if (root + 7 <= 65) out.push({ low: root, high: root + 7, kind: 'fifth', rate: beats(hz(root), hz(root + 7), 3, 2) }); else out.push({ low: root - 5, high: root, kind: 'fourth', rate: hz(root) * 3 - hz(root - 5) * 4 })
  }
  for (let root = 53; root <= 61; root++) out.push({ low: root, high: root + 4, kind: 'third', rate: hz(root + 4) * 4 - hz(root) * 5 })
  return out
}
/** Reads a tuning from a file of the Scala archive, the form that tuners exchange: twelve steps in cents or as ratios, the last an octave. */
export function readScala(text: string): Temper {
  const lines = text.split(/\r?\n/).filter(l => !l.trim().startsWith('!')), name = (lines[0] ?? '').trim().slice(0, 60) || 'A tuning of my own', n = parseInt(lines[1] ?? '', 10)
  if (n !== 12) throw new Error('Only tunings of twelve notes fit these keyboards')
  const steps = lines.slice(2, 14).map(l => { const v = l.trim().split(/\s+/)[0] ?? ''; if (v.includes('.')) return parseFloat(v); const [p, q = '1'] = v.split('/'); return 1200 * Math.log2(Number(p) / Number(q)) })
  if (steps.length !== 12 || steps.some(v => !Number.isFinite(v)) || Math.abs(steps[11] - 1200) > 1 || steps.some((v, i) => i > 0 && v <= steps[i - 1])) throw new Error('This is not a tuning of twelve rising steps to the octave')
  return { name, since: 0, about: 'Read from a file.', cents: [0, ...steps.slice(0, 11)] }
}
export const toScala = (t: Temper) => `! ${t.name.replace(/[^\w ]/g, '').trim().replace(/ +/g, '-').toLowerCase() || 'tuning'}.scl\n!\n${t.name}\n 12\n!\n${[...t.cents.slice(1), 1200].map(c => ` ${c.toFixed(5)}`).join('\n')}\n`
