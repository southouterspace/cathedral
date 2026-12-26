import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { bell, BELLS } from './bells'
import { CHANTS, interval, pitch, read, sing } from './chants'
import { rms } from './dsp'
import { echo, echoTimes, type Space } from './echo'
import { sounds, word } from './latin'
import { discant, droneFor, mannerFor, organLine, pure, setting } from './organ'
import { DEFAULT_SPACE, hear, Sound, spotsFor } from './Sound'
import { step } from './steps'
import { chantLine, LEAD_IN } from './voice'
import type { Render } from './worker'

const RATE = 24000, SPOKEN = CHANTS.flatMap(c => c.verses.flatMap((v, i) => read(v, c.clef).map((line, l) => ({ c, i, l, line }))))
const text = (v: string) => v.replace(/\([^)]*\)/g, '')
/** How strongly one pitch sounds in a stretch, by Goertzel's method. */
function tone(x: Float32Array, hz: number, from: number, to: number, rate = RATE) {
  const a = Math.floor(from * rate), b = Math.floor(to * rate), k = 2 * Math.cos((2 * Math.PI * hz) / rate); let p = 0, q = 0
  for (let i = a; i < b; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - a)) / (b - a)), y = x[i] * w + k * p - q; q = p; p = y }
  return Math.sqrt(Math.max(0, p * p + q * q - k * p * q)) / (b - a)
}
/** The nearest pitch to `hz` that really sounds. */
function heard(x: Float32Array, hz: number, from: number, to: number) { let best = 0, at = 0; for (let c = -90; c <= 90; c += 5) { const f = hz * 2 ** (c / 1200), v = tone(x, f, from, to); if (v > best) { best = v; at = c } } return at }

describe('chants', () => {
  test('begin with the melodies everyone knows', () => {
    const open = (id: string, n: number) => { const c = CHANTS.find(c => c.id === id)!; return read(c.verses[0], c.clef).flatMap(l => l.syllables.flatMap(s => s.notes)).slice(0, n).map(v => 'CDEFGAB'[((v.step % 7) + 7) % 7] + (v.flat ? 'b' : '')).join(' ') }
    expect(open('veni-creator', 9)).toBe('G A G F G A G C D')
    expect(open('pange-lingua', 9)).toBe('E E F E D G G A C')
    expect(open('kyrie', 6)).toBe('A Bb A G A D')
    expect(open('victimae', 8)).toBe('D C D F G F E D')
    expect(open('salve-regina', 4)).toBe('A G A D')
  })
  test('hymn lines keep their metre', () => {
    const count = (id: string) => { const c = CHANTS.find(c => c.id === id)!; return c.verses.map(v => read(v, c.clef).filter(l => !/^a$/.test(l.syllables[0].text) || l.syllables.length > 2).map(l => l.syllables.length)) }
    for (const v of count('veni-creator')) expect(v).toEqual([8, 8, 8, 8])
    for (const v of count('pange-lingua')) expect(v).toEqual([8, 7, 8, 7, 8, 7])
  })
  test('stay where men can sing', () => { for (const { c, line } of SPOKEN) for (const n of sing(line).notes) { const hz = c.doh * pitch(n.step, n.flat); expect(hz).toBeGreaterThan(95); expect(hz).toBeLessThan(300) } })
  test('have words that can all be pronounced', () => { for (const c of CHANTS) for (const v of c.verses) for (const s of text(v).split(/\s+/)) expect(s).toMatch(/^([a-záéíóúý]+|[,;:]+)$/); for (const { line } of SPOKEN) for (const s of line.syllables) expect(sounds(s.text).vowels.length).toBeGreaterThan(0) })
  test('a misprint is reported', () => expect(() => read('ve(e)ni(q)', 4)).toThrow())
})

describe('Latin', () => {
  test.each([['cae', ['t', 'sh'], ['e']], ['sce', ['sh'], ['e']], ['gi', ['d', 'sh'], ['i']], ['gnus', ['n', 'y'], ['u']], ['qui', ['k', 'w'], ['i']], ['guis', ['g', 'w'], ['i']], ['chri', ['k', 'r'], ['i']], ['je', ['y'], ['e']], ['quum', ['k', 'w'], ['u']], ['quae', ['k', 'w'], ['e']], ['lau', ['l'], ['a', 'u']], ['ho', [], ['o']], ['ia', ['y'], ['a']], ['cor', ['k'], ['o']]] as const)('%s', (s, onset, vowels) => expect(sounds(s)).toMatchObject({ onset, vowels }))
  test('ti before a vowel is tsi, but not after s', () => { expect(word(['grá', 'ti', 'a'])[1].onset).toEqual(['t', 's']); expect(word(['hós', 'ti', 'a'])[1].onset).toEqual(['t']) })
})

describe('voices', () => {
  const c = CHANTS[0], line = read(c.verses[0], c.clef)[1]
  test('sing the written notes in tune', () => {
    const p = chantLine(c, line, 'men', RATE), notes = sing(line).notes.filter(n => n.dur > 0.4)
    // The lowest overtones carry the pitch, whichever of them the vowel favours.
    for (const n of notes) { const hz = c.doh * pitch(n.step, n.flat), from = LEAD_IN + n.at + 0.12, to = LEAD_IN + n.at + n.dur - 0.08; expect(Math.abs(heard(p.left, hz * 2, from, to))).toBeLessThanOrEqual(25) }
  })
  test('keep a steady strength and never clip', () => {
    for (const who of ['cantors', 'left', 'men', 'all'] as const) { const p = chantLine(c, line, who, RATE), both = Math.hypot(rms(p.left), rms(p.right)); expect(both).toBeGreaterThan(0.08); expect(both).toBeLessThan(0.3); for (const v of p.left) if (!(Math.abs(v) < 1)) throw new Error(`peak ${v}`) }
  })
  test('begin and end in silence', () => { const p = chantLine(c, line, 'all', RATE); expect(Math.abs(p.left[0])).toBeLessThan(1e-4); expect(rms(p.left, p.left.length - 200)).toBeLessThan(2e-3) })
})

describe('organ', () => {
  test('the upper voice always meets the chant on a pure consonance', () => {
    for (const { line } of SPOKEN) { const t = line.syllables.flatMap(s => s.notes); discant(t, 5, () => 6).forEach((run, i) => { expect(pure(pitch(t[i].step, t[i].flat), pitch(run[0].step, run[0].flat))).toBe(true); for (let k = 1; k < run.length; k++) expect(Math.abs(run[k].step - run[k - 1].step)).toBe(1) }) }
  })
  test('the upper voice never leaps far between chant notes', () => {
    for (const { line } of SPOKEN) { const t = line.syllables.flatMap(s => s.notes), runs = discant(t, 9, () => 6); runs.slice(1).forEach((r, i) => expect(Math.abs(r[0].step - runs[i].at(-1)!.step)).toBeLessThanOrEqual(3)) }
  })
  test('fifths are pure and never a tritone', () => { for (const { c, line } of SPOKEN) { const { keys } = setting(c, line, 'plenum', 1); for (const a of keys) for (const b of keys) if (a !== b && a.rank === 'great' && a.at === b.at && b.level === 0.3 && a.level === 0.6) expect(pure(a.hz, b.hz) || b.at === 0).toBe(true) } })
  test('the drone stays in the bass', () => { for (const { c, line } of SPOKEN) { const hz = droneFor(c.doh, line); expect(hz).toBeGreaterThanOrEqual(46); expect(hz).toBeLessThanOrEqual(92) } })
  test('sounds the written pitch, and grows to the last verse', () => {
    const c = CHANTS[2], line = read(c.verses[0], c.clef)[0], level = (m: ReturnType<typeof mannerFor>) => rms(organLine(c, line, m, RATE).left)
    const p = organLine(c, line, 'chorale', RATE), n = sing(line, 0.62).notes[0]
    expect(Math.abs(heard(p.left, c.doh * pitch(n.step), 0.2, n.dur))).toBeLessThanOrEqual(5)
    expect(level('plenum')).toBeGreaterThan(level('chorale')); expect([0, 1, 2, 3].map(v => mannerFor(v, 4))).toEqual(['chorale', 'organum', 'chorale', 'plenum'])
  })
})

describe('bells', () => {
  const b = bell(BELLS[0].hz, RATE, 1, 8), hz = BELLS[0].hz
  test('ring with a hum an octave down and a minor third', () => {
    for (const r of [0.506, 0.993, 1.187, 2]) expect(tone(b.left, hz * r, 0.1, 2.1) * 1).toBeGreaterThan(5 * tone(b.left, hz * r * 1.1, 0.1, 2.1))
    expect(interval(1, 1.187)).toBeGreaterThan(290); expect(interval(1, 1.187)).toBeLessThan(302)
  })
  test('lose their high notes first', () => { const kept = (r: number) => tone(b.left, hz * r, 3.5, 5.5) / tone(b.left, hz * r, 0.05, 2.05); expect(kept(0.506)).toBeGreaterThan(3 * kept(3.02)) })
})

describe('echo', () => {
  const fall = (x: Float32Array, from: number, to: number) => { let s = 0; const e = new Float64Array(x.length); for (let i = x.length - 1; i >= 0; i--) { s += x[i] * x[i]; e[i] = 10 * Math.log10(s + 1e-20) } const a = e.findIndex(v => v < e[0] + from), b = e.findIndex(v => v < e[0] + to); return ((b - a) / RATE) * (60 / (from - to)) }
  test('gives the times published for Notre-Dame', () => { const t = echoTimes(DEFAULT_SPACE); [8.5, 8, 7.5, 6, 4.5, 2.7].forEach((want, i) => expect(Math.abs(t[i] / want - 1)).toBeLessThan(0.2)) })
  test('really dies away in that time', () => { const t = fall(echo(DEFAULT_SPACE, RATE).left, -5, -35); expect(t).toBeGreaterThan(5); expect(t).toBeLessThan(9) })
  test('is longer in a larger building, and never absurd', () => {
    const bay: Space = { volume: 6000, surface: 3000, length: 14, height: 34 }
    expect(echoTimes(bay)[2]).toBeLessThan(echoTimes(DEFAULT_SPACE)[2])
    for (const s of [bay, { volume: 30, surface: 60, length: 4, height: 3 }, { volume: 2e6, surface: 9e4, length: 300, height: 120 }]) { const e = echo(s, 8000); expect(e.left.every(Number.isFinite)).toBe(true); expect(e.left.length / 8000).toBeLessThanOrEqual(10) }
  })
  test('is equally strong in both ears but not the same', () => { const e = echo(DEFAULT_SPACE, RATE); let same = 0, l = 0; e.left.forEach((v, i) => { same += v * e.right[i]; l += v * v }); expect(l).toBeCloseTo(1, 3); expect(Math.abs(same)).toBeLessThan(0.35) })
})

test('no two footsteps are alike, and all end in silence', () => { const a = step('stone', RATE, 0), b = step('stone', RATE, 1); expect(rms(a.left.map((v, i) => v - b.left[i]))).toBeGreaterThan(0.001); for (const f of ['stone', 'grass'] as const) expect(Math.abs(step(f, RATE, 3).left.at(-1)!)).toBeLessThan(1e-3) })

describe('hearing', () => {
  const at = spotsFor(DEFAULT_SPACE), h = (k: 'chant' | 'organ' | 'bells', x: number, z: number, inside: number, yaw = 0) => hear(k, { x, z, inside, yaw }, at[k], DEFAULT_SPACE)
  test('the choir grows clearer on the way to the altar', () => expect(h('chant', 0, -25, 1).direct).toBeGreaterThan(2 * h('chant', 0, 50, 1).direct))
  test('bells are bright outside and dull inside; music is the other way round', () => { expect(h('bells', 0, 80, 0).tone).toBeGreaterThan(5 * h('bells', 0, 0, 1).tone); expect(h('chant', 0, 80, 0).tone).toBeLessThan(h('chant', 0, 0, 1).tone / 5) })
  test('sounds stay where they are as the head turns', () => { const p = (yaw: number) => hear('chant', { x: 10, z: at.chant.z, inside: 1, yaw }, at.chant, DEFAULT_SPACE).pan; expect(p(0)).toBeLessThan(-0.5); expect(p(Math.PI)).toBeGreaterThan(0.5); expect(Math.abs(p(Math.PI / 2))).toBeLessThan(0.01) })
})

/** Just enough of a browser's sound to follow what is asked of it. */
function browser() {
  const played: { kind: string; at: number }[] = [], nodes: Record<string, unknown>[] = []
  const param = () => { const p = { value: 0, target: NaN, setTargetAtTime: (v: number) => { if (!Number.isFinite(v)) throw new TypeError('not finite'); p.target = v }, setValueAtTime: () => {}, linearRampToValueAtTime: () => {} }; return p }
  const node = (kind: string) => { const n: Record<string, unknown> = { kind, gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), connect: (d: unknown) => d, disconnect: () => {}, start: (at: number) => played.push({ kind: 'buffer', at }) }; nodes.push(n); return n }
  const born = Date.now(); let held = 0, state = 'suspended'
  const ctx = {
    sampleRate: 8000, destination: node('out'), get state() { return state }, get currentTime() { return state === 'running' ? (Date.now() - born) / 1000 : held },
    resume: async () => { state = 'running' }, suspend: async () => { held = (Date.now() - born) / 1000; state = 'suspended' }, close: async () => { state = 'closed' },
    createGain: () => node('gain'), createBiquadFilter: () => node('filter'), createStereoPanner: () => node('pan'), createWaveShaper: () => node('shaper'), createConvolver: () => node('echo'), createBufferSource: () => node('source'),
    createBuffer: (_: number, length: number, rate: number) => ({ length, duration: length / rate, copyToChannel: () => {} }),
  }
  const asked: { job: string; args: unknown[] }[] = []
  const render = (async (job: string, _rate: number, ...args: unknown[]) => { asked.push({ job, args }); const left = new Float32Array(40000), right = new Float32Array(40000); return { left, right, length: 4 } }) as unknown as Render
  return { sound: new Sound({ context: () => ctx as unknown as AudioContext, render }), asked, played, nodes, ctx }
}

describe('Sound', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })
  test('is silent until the click, and then takes up what was asked for', async () => {
    const b = browser(); b.sound.setSpace(DEFAULT_SPACE); b.sound.setPlace({ x: 0, z: 0, inside: 1 }); b.sound.play('chant', true, 0.5); b.sound.footstep(); b.sound.stop()
    expect(b.nodes.length).toBe(1)
    await b.sound.start(); await vi.advanceTimersByTimeAsync(1000)
    expect(b.asked.some(a => a.job === 'chant')).toBe(true); expect(b.asked.some(a => a.job === 'organ')).toBe(false)
  })
  test('goes through every line of a chant in order, then on to the next', async () => {
    const b = browser(), seen: string[] = []; b.sound.onPlaying = p => seen.push(p ? `${p.id} ${p.verse}` : 'end')
    await b.sound.start(); b.sound.play('chant', true); await vi.advanceTimersByTimeAsync(140000)
    const lines = b.asked.filter(a => a.job === 'chant').map(a => (a.args as number[]).join())
    expect(new Set(lines).size).toBe(lines.length); expect(lines.slice(0, 5)).toEqual(['0,0,0', '0,0,1', '0,0,2', '0,0,3', '0,1,0'])
    expect(seen.slice(0, 5)).toEqual(['veni-creator 1', 'veni-creator 2', 'veni-creator 3', 'veni-creator 4', 'kyrie 1'])
    b.sound.play('chant', false); expect(seen.at(-1)).toBe('end')
    const n = b.asked.length; await vi.advanceTimersByTimeAsync(30000); expect(b.asked.length).toBe(n)
  })
  test('one line that fails is passed over, and a broken worker is not asked for ever', async () => {
    const hush = vi.spyOn(console, 'error').mockImplementation(() => {}), b = browser(); let asked = 0
    const bad = new Sound({ context: () => b.ctx as unknown as AudioContext, render: (async (job: string) => { if (job === 'chant') asked++; throw new Error('no') }) as unknown as Render })
    await bad.start(); bad.play('chant', true); await vi.advanceTimersByTimeAsync(60000); expect(asked).toBeGreaterThan(1); expect(asked).toBeLessThan(6); hush.mockRestore()
  })
  test('with both on, the organ gives out the verse and the choir sings it', async () => {
    const b = browser(); await b.sound.start(); b.sound.play('chant', true); b.sound.play('organ', true); await vi.advanceTimersByTimeAsync(40000)
    const order = b.asked.filter(a => a.job === 'chant' || a.job === 'organ').slice(1).map(a => a.job[0]).join(''); expect(order).toMatch(/^o(cccc)oc/)
  })
  test('builds only the newest echo, and not the same one twice', async () => {
    const b = browser(); await b.sound.start(); await vi.advanceTimersByTimeAsync(500)
    for (let h = 20; h < 40; h++) b.sound.setSpace({ ...DEFAULT_SPACE, height: h })
    await vi.advanceTimersByTimeAsync(1000); b.sound.setSpace({ ...DEFAULT_SPACE, height: 39 }); await vi.advanceTimersByTimeAsync(1000)
    const e = b.asked.filter(a => a.job === 'echo'); expect(e.length).toBe(2); expect((e[1].args[0] as Space).height).toBe(39)
  })
  test('ignores nonsense places and spaces', async () => { const b = browser(); await b.sound.start(); b.sound.setPlace({ x: NaN, z: 0, inside: 1 }); b.sound.setSpace({ volume: 0, surface: NaN, length: 1, height: 1 }); b.sound.play('organ', true, NaN); await vi.advanceTimersByTimeAsync(2000) })
  test('the last place given is the one that counts', async () => {
    const b = browser(); await b.sound.start(); await vi.advanceTimersByTimeAsync(200)
    for (let i = 0; i <= 10; i++) b.sound.setPlace({ x: 0, z: 60, inside: 1 - i / 10 })
    await vi.advanceTimersByTimeAsync(100)
    const veil = b.nodes.find(n => n.kind === 'filter' ) as { frequency: { target: number } }; expect(veil.frequency.target).toBeCloseTo(450)
  })
  test('bells join one by one and are left to die away', async () => {
    const b = browser(); await b.sound.start(); await vi.advanceTimersByTimeAsync(100); b.sound.play('bells', true); await vi.advanceTimersByTimeAsync(3000)
    const early = b.played.length; await vi.advanceTimersByTimeAsync(3000); expect(early).toBeLessThanOrEqual(3); expect(early).toBeGreaterThan(0)
    await vi.advanceTimersByTimeAsync(14000); b.sound.play('bells', false); await vi.advanceTimersByTimeAsync(1500); const n = b.played.length; await vi.advanceTimersByTimeAsync(20000); expect(b.played.length).toBe(n); expect(n).toBeGreaterThan(25)
  })
  test('stop rests the machine, and start takes up again', async () => {
    const b = browser(); await b.sound.start(); b.sound.play('organ', true); await vi.advanceTimersByTimeAsync(5000); b.sound.stop(); await vi.advanceTimersByTimeAsync(3000); expect(b.ctx.state).toBe('suspended')
    const n = b.asked.length; await vi.advanceTimersByTimeAsync(60000); expect(b.asked.length).toBe(n); await b.sound.start(); await vi.advanceTimersByTimeAsync(1000); expect(b.ctx.state).toBe('running'); expect(b.asked.length).toBeGreaterThan(n); b.sound.dispose()
  })
})
