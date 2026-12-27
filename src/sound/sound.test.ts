import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { beat, FOUR, OCCASIONS, sample, strokes, type Bell, type Occasion, type Stroke } from './bells'
import { CHANTS, interval, pitch, read, sing } from './chants'
import { chance, rms, stereo } from './dsp'
import { echo, echoTimes, minster, type Space } from './echo'
import { discant, droneFor, mannerFor, organLine, pure, setting, stock } from './organ'
import ORGAN from './recorded/organ.json'
import { clapper } from './recordings'
import { DEFAULT_SPACE, hear, Sound, spotsFor } from './Sound'
import { CREDITS } from './credits'
import { SONGS } from './songs'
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
  test('have words that can all be pronounced', () => { for (const c of CHANTS) for (const v of c.verses) for (const s of text(v).split(/\s+/)) expect(s).toMatch(/^([a-záéíóúý]+|[,;:]+)$/) })
  test('a misprint is reported', () => expect(() => read('ve(e)ni(q)', 4)).toThrow())
})

/** Stands in for the recorded pipes: a plain tone at each pipe's pitch, so that places and pitches can be checked exactly. */
const BANK = (() => {
  const rows = Object.values(ORGAN).flat(), x = new Float32Array(Math.ceil((Math.max(...rows.map(r => r[4])) + 0.8) * RATE))
  for (const [hz, start, , to, release] of rows) for (const [from, end] of [[start, to + 0.02], [release, release + 0.62]]) for (let i = Math.ceil(from * RATE); i < end * RATE; i++) x[i] = 0.5 * Math.sin((2 * Math.PI * hz * i) / RATE)
  return stock(x, 0, RATE)
})()

describe('organ', () => {
  test('every pipe is where the list says, at a pitch near its key', () => { for (const row of Object.values(ORGAN)) row.forEach(([hz, start, from, to, release, gain], i) => { expect(start < from && from + 0.3 < to && to < release && gain > 0).toBe(true); if (i) expect(hz / row[i - 1][0]).toBeGreaterThan(1.1) }) })
  test('a long note goes round without a click, and dies when the key is let go', () => {
    const p = organLine(CHANTS[2], read(CHANTS[2].verses[0], 4)[0], 'chorale', RATE, BANK), x = p.left; let jump = 0; for (let i = 1; i < x.length; i++) jump = Math.max(jump, Math.abs(x[i] - x[i - 1]))
    expect(jump).toBeLessThan(0.4); expect(rms(x, x.length - 400)).toBeLessThan(1e-3)
  })
  test('the upper voice always meets the chant on a pure consonance', () => {
    for (const { line } of SPOKEN) { const t = line.syllables.flatMap(s => s.notes); discant(t, 5, () => 6).forEach((run, i) => { expect(pure(pitch(t[i].step, t[i].flat), pitch(run[0].step, run[0].flat))).toBe(true); for (let k = 1; k < run.length; k++) expect(Math.abs(run[k].step - run[k - 1].step)).toBe(1) }) }
  })
  test('the upper voice never leaps far between chant notes', () => {
    for (const { line } of SPOKEN) { const t = line.syllables.flatMap(s => s.notes), runs = discant(t, 9, () => 6); runs.slice(1).forEach((r, i) => expect(Math.abs(r[0].step - runs[i].at(-1)!.step)).toBeLessThanOrEqual(3)) }
  })
  test('fifths are pure and never a tritone', () => { for (const { c, line } of SPOKEN) { const { keys } = setting(c, line, 'plenum', 1); for (const a of keys) for (const b of keys) if (a !== b && a.rank === 'great' && a.at === b.at && b.level === 0.3 && a.level === 0.6) expect(pure(a.hz, b.hz) || b.at === 0).toBe(true) } })
  test('the drone stays in the bass', () => { for (const { c, line } of SPOKEN) { const hz = droneFor(c.doh, line); expect(hz).toBeGreaterThanOrEqual(46); expect(hz).toBeLessThanOrEqual(92) } })
  test('sounds the written pitch, and grows to the last verse', () => {
    const c = CHANTS[2], line = read(c.verses[0], c.clef)[0], level = (m: ReturnType<typeof mannerFor>) => rms(organLine(c, line, m, RATE, BANK).left)
    const p = organLine(c, line, 'chorale', RATE, BANK), n = sing(line, 0.62).notes[0]
    expect(Math.abs(heard(p.left, c.doh * pitch(n.step), 0.2, n.dur))).toBeLessThanOrEqual(5)
    expect(level('plenum')).toBeGreaterThan(level('chorale')); expect([0, 1, 2, 3].map(v => mannerFor(v, 4))).toEqual(['chorale', 'organum', 'chorale', 'plenum'])
  })
})

describe('bells', () => {
  const ring: Bell[] = Array.from({ length: 7 }, (_, i) => ({ diameter: 2.4 - i * 0.25, mass: 9000 / (i + 1), hz: 200 * 1.12 ** i, period: i === 2 ? 0 : 2.6 - i * 0.2, x: 0, y: 40, z: 0 }))
  const take = (why: Occasion, bells = ring, n = 400) => { const out: Stroke[] = []; for (const s of strokes(bells, why, chance(3))) { out.push(s); if (out.length === n) break } return out }
  test('strokes come in order, on bells that exist, for every occasion and any number of bells', () => {
    for (const why of Object.keys(OCCASIONS) as Occasion[]) for (const n of [1, 2, 3, 7]) { const s = take(why, ring.slice(0, n)); expect(s.length).toBe(400); s.forEach((k, i) => { expect(k.at).toBeGreaterThanOrEqual(i ? s[i - 1].at : 0); expect(k.bell).toBeLessThan(n); expect(k.hit > 0 && k.hit <= 1).toBe(true) }) }
    expect([...strokes([], 'feast', chance(1))]).toEqual([])
  })
  test('ring as the period did', () => {
    const who = (why: Occasion) => new Set(take(why).map(s => s.bell)), groups = (s: Stroke[], gap: number) => s.reduce<number[]>((g, k, i) => { if (i && k.at - s[i - 1].at < gap) g[g.length - 1]++; else g.push(1); return g }, [])
    expect(who('hours').size).toBe(1); expect(who('mass').size).toBe(2); expect(who('feast').size).toBe(7); expect([...who('elevation')]).toEqual([0]); expect([...who('angelus')]).toEqual([0])
    expect(groups(take('angelus', ring, 9), 9)).toEqual([3, 3, 3]); expect(take('feast')[0].bell).toBe(6); expect(take('tolling').slice(0, 3).map(s => s.bell)).toEqual([0, 0, 0])
  })
  test('a heavy bell keeps its own slow time, and one that hangs still is struck', () => { const s = take('feast').filter(k => k.bell === 0).slice(12), gap = (s.at(-1)!.at - s[0].at) / (s.length - 1); expect(gap).toBeCloseTo(2.6, 1); expect(beat(ring[2])).toBeGreaterThan(1) })
  test('a hearing lasts about ten seconds', () => { for (const how of ['one', 'peal', 'each'] as const) { const s = [...sample(ring, how, chance(1))]; expect(s.length).toBeGreaterThan(2); expect(s.at(-1)!.at).toBeLessThan(11) } expect(new Set([...sample(ring, 'each', chance(1))].map(s => s.bell)).size).toBe(7) })
})

test('the click that marks a recording is found', () => { const x = new Float32Array(48000); x[5290] = 0.9; x[20000] = 1; expect(clapper({ getChannelData: () => x, sampleRate: 48000 } as unknown as AudioBuffer)).toBeCloseTo(5290 / 48000 - 0.1, 6) })

describe('echo', () => {
  const fall = (x: Float32Array, from: number, to: number) => { let s = 0; const e = new Float64Array(x.length); for (let i = x.length - 1; i >= 0; i--) { s += x[i] * x[i]; e[i] = 10 * Math.log10(s + 1e-20) } const a = e.findIndex(v => v < e[0] + from), b = e.findIndex(v => v < e[0] + to); return ((b - a) / RATE) * (60 / (from - to)) }
  test('the Minster’s echo takes on the time of the building, without a break', () => {
    const c = chance(5), real = stereo(5.6, RATE); for (const e of [real.left, real.right]) for (let i = 0; i < e.length; i++) e[i] = c.spread() * Math.exp((-6.91 * i) / RATE / 7.6)
    const e = minster(real, DEFAULT_SPACE, RATE), t = fall(e.left, -5, -35); expect(t).toBeGreaterThan(5); expect(t).toBeLessThan(10)
    const small = minster(real, { volume: 6000, surface: 3000, length: 14, height: 34 }, RATE); expect(fall(small.left, -5, -35)).toBeLessThan(t * 0.75)
    for (let s = 4; s < 6; s += 0.25) { const a = rms(e.left, s * RATE, (s + 0.25) * RATE), b = rms(e.left, (s + 0.25) * RATE, (s + 0.5) * RATE); expect(b / a).toBeGreaterThan(0.6); expect(b / a).toBeLessThan(1.05) }
  })
  test('gives the times published for Notre-Dame', () => { const t = echoTimes(DEFAULT_SPACE); [8.5, 8, 7.5, 6, 4.5, 2.7].forEach((want, i) => expect(Math.abs(t[i] / want - 1)).toBeLessThan(0.2)) })
  test('really dies away in that time', () => { const t = fall(echo(DEFAULT_SPACE, RATE).left, -5, -35); expect(t).toBeGreaterThan(5); expect(t).toBeLessThan(9) })
  test('is longer in a larger building, and never absurd', () => {
    const bay: Space = { volume: 6000, surface: 3000, length: 14, height: 34 }
    expect(echoTimes(bay)[2]).toBeLessThan(echoTimes(DEFAULT_SPACE)[2])
    for (const s of [bay, { volume: 30, surface: 60, length: 4, height: 3 }, { volume: 2e6, surface: 9e4, length: 300, height: 120 }]) { const e = echo(s, 8000); expect(e.left.every(Number.isFinite)).toBe(true); expect(e.left.length / 8000).toBeLessThanOrEqual(10) }
  })
  test('is equally strong in both ears but not the same', () => { const e = echo(DEFAULT_SPACE, RATE); let same = 0, l = 0; e.left.forEach((v, i) => { same += v * e.right[i]; l += v * v }); expect(l).toBeCloseTo(1, 3); expect(Math.abs(same)).toBeLessThan(0.35) })
})

test('every recording is there and its makers are named', () => {
  for (const s of SONGS) { expect(s.clips.length).toBeGreaterThan(0); for (const c of s.clips) { expect(c.url).toMatch(/mp3/); expect(c.next).toBeGreaterThan(3) } }
  expect(CREDITS.filter(c => c.what === 'Chant').length).toBe(SONGS.length); for (const c of CREDITS) { expect(c.source).toMatch(/^https:/); expect(c.licence).not.toMatch(/NC|ND/); expect(c.by && c.changes).toBeTruthy() }
})

describe('hearing', () => {
  const at = spotsFor(DEFAULT_SPACE), h = (k: 'chant' | 'organ' | 'bells', x: number, z: number, inside: number, yaw = 0) => hear(k, { x, z, inside, yaw }, at[k], DEFAULT_SPACE)
  test('the choir grows clearer on the way to the altar', () => expect(h('chant', 0, -25, 1).direct).toBeGreaterThan(2 * h('chant', 0, 50, 1).direct))
  test('bells are bright outside and dull inside; music is the other way round', () => { expect(h('bells', 0, 80, 0).tone).toBeGreaterThan(5 * h('bells', 0, 0, 1).tone); expect(h('chant', 0, 80, 0).tone).toBeLessThan(h('chant', 0, 0, 1).tone / 5) })
  test('sounds stay where they are as the head turns', () => { const p = (yaw: number) => hear('chant', { x: 10, z: at.chant.z, inside: 1, yaw }, at.chant, DEFAULT_SPACE).pan; expect(p(0)).toBeLessThan(-0.5); expect(p(Math.PI)).toBeGreaterThan(0.5); expect(Math.abs(p(Math.PI / 2))).toBeLessThan(0.01) })
})

/** Just enough of a browser's sound to follow what is asked of it. */
function browser() {
  const played: { kind: string; at: number; pace: number }[] = [], nodes: Record<string, unknown>[] = []
  const param = () => { const p = { value: 0, target: NaN, setTargetAtTime: (v: number) => { if (!Number.isFinite(v)) throw new TypeError('not finite'); p.target = v }, setValueAtTime: () => {}, linearRampToValueAtTime: () => {} }; return p }
  const node = (kind: string) => { const n: Record<string, unknown> = { kind, gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), connect: (d: unknown) => d, disconnect: () => {}, start: (at: number) => played.push({ kind: 'buffer', at, pace: (n.playbackRate as { value: number }).value }) }; nodes.push(n); return n }
  const born = Date.now(); let held = 0, state = 'suspended'
  const ctx = {
    sampleRate: 8000, destination: node('out'), get state() { return state }, get currentTime() { return state === 'running' ? (Date.now() - born) / 1000 : held },
    resume: async () => { state = 'running' }, suspend: async () => { held = (Date.now() - born) / 1000; state = 'suspended' }, close: async () => { state = 'closed' },
    createGain: () => node('gain'), createBiquadFilter: () => node('filter'), createStereoPanner: () => node('pan'), createWaveShaper: () => node('shaper'), createConvolver: () => node('echo'), createBufferSource: () => node('source'),
    createBuffer: (_: number, length: number, rate: number) => ({ length, duration: length / rate, copyToChannel: () => {} }),
  }
  const asked: { job: string; args: unknown[] }[] = []
  const render = (async (job: string, _rate: number, ...args: unknown[]) => { asked.push({ job, args }); const left = new Float32Array(40000), right = new Float32Array(40000); return { left, right, length: 4 } }) as unknown as Render
  const fetched: string[] = [], load = async (url: string) => { fetched.push(url); return { duration: 20, sampleRate: 8000, numberOfChannels: 2, getChannelData: () => new Float32Array(2000) } as unknown as AudioBuffer }
  return { sound: new Sound({ context: () => ctx as unknown as AudioContext, render, load }), asked, fetched, load, played, nodes, ctx }
}

describe('Sound', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })
  test('is silent until the click, and then takes up what was asked for', async () => {
    const b = browser(); b.sound.setSpace(DEFAULT_SPACE); b.sound.setPlace({ x: 0, z: 0, inside: 1 }); b.sound.play('chant', true, 0.5); b.sound.footstep(); b.sound.stop()
    expect(b.nodes.length).toBe(1)
    await b.sound.start(); await vi.advanceTimersByTimeAsync(1000)
    expect(b.fetched).toContain(SONGS[0].clips[0].url); expect(b.asked.some(a => a.job === 'organ')).toBe(false)
  })
  test('sings every stretch of a song in order, with the singers named, then goes on to the next', async () => {
    const b = browser(), seen: string[] = []; b.sound.onPlaying = p => { seen.push(p ? `${p.id} ${p.verse}` : 'end'); if (p) expect(p.credit).toMatch(/CC|domain/) }
    const all = SONGS.flatMap(s => s.clips.map((c, i) => ({ url: c.url, say: `${s.id} ${i + 1}`, next: c.next })))
    await b.sound.start(); b.sound.play('chant', true); await vi.advanceTimersByTimeAsync((all.slice(0, 6).reduce((t, c) => t + c.next, 0) + 30) * 1000)
    expect(seen.slice(0, 6)).toEqual(all.slice(0, 6).map(c => c.say)); expect(b.fetched.filter(u => all.some(c => c.url === u)).slice(0, 6)).toEqual(all.slice(0, 6).map(c => c.url))
    b.sound.play('chant', false); expect(seen.at(-1)).toBe('end'); await vi.advanceTimersByTimeAsync(1000); const n = b.fetched.length; await vi.advanceTimersByTimeAsync(60000); expect(b.fetched.length).toBe(n)
  })
  test('the organ alone goes through its chants line by line', async () => {
    const b = browser(); await b.sound.start(); b.sound.play('organ', true); await vi.advanceTimersByTimeAsync(140000)
    const lines = b.asked.filter(a => a.job === 'organ').map(a => (a.args as number[]).slice(0, 3).join()); expect(new Set(lines).size).toBe(lines.length); expect(lines.slice(0, 5)).toEqual(['0,0,0', '0,0,1', '0,0,2', '0,0,3', '0,1,0']); expect(lines).toContain('1,0,0')
    expect(b.asked.filter(a => a.job === 'pipes').length).toBe(1)
  })
  test('one line that fails is passed over, and a broken worker is not asked for ever', async () => {
    const hush = vi.spyOn(console, 'error').mockImplementation(() => {}), b = browser(); let asked = 0
    const bad = new Sound({ context: () => b.ctx as unknown as AudioContext, load: b.load, render: (async (job: string) => { if (job === 'organ') asked++; if (job !== 'pipes') throw new Error('no') }) as unknown as Render })
    await bad.start(); bad.play('organ', true); await vi.advanceTimersByTimeAsync(60000); expect(asked).toBeGreaterThan(1); expect(asked).toBeLessThan(6); hush.mockRestore()
  })
  test('a walk without the recordings still has an echo, and a song that cannot be fetched is not asked for ever', async () => {
    const hush = vi.spyOn(console, 'error').mockImplementation(() => {}), b = browser(); let tries = 0
    const lost = new Sound({ context: () => b.ctx as unknown as AudioContext, render: (async (job: string) => { b.asked.push({ job, args: [] }); return stereo(1, 8000) }) as unknown as Render, load: async () => { tries++; throw new Error('404') } })
    await lost.start(); lost.play('chant', true); lost.play('bells', true); lost.footstep(); await vi.advanceTimersByTimeAsync(120000); expect(tries).toBeLessThan(9); expect(b.asked.some(a => a.job === 'echo')).toBe(true); hush.mockRestore()
  })
  test('with both on, the organ gives out the melody at the singers’ pitch and the choir sings', async () => {
    const b = browser(), seen: string[] = []; b.sound.onPlaying = p => { if (p) seen.push(`${p.by} ${p.id}`) }
    await b.sound.start(); b.sound.play('organ', true); b.sound.play('chant', true); await vi.advanceTimersByTimeAsync(30000)
    const s = SONGS[0]; expect(seen.slice(-2)).toEqual([`organ ${s.id}`, `chant ${s.id}`]); expect(b.asked.filter(a => a.job === 'organ').at(-1)!.args.at(-1)).toBe(s.organ!.doh)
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
    await vi.advanceTimersByTimeAsync(22000); b.sound.play('bells', false); await vi.advanceTimersByTimeAsync(1500); const n = b.played.length; await vi.advanceTimersByTimeAsync(20000); expect(b.played.length).toBe(n); expect(n).toBeGreaterThan(25)
  })
  test('a new set of bells takes over with its own pitches, and an empty one is silent', async () => {
    const b = browser(), bells = FOUR.map((f, i) => ({ ...f, x: i, y: 50, z: 60 })); await b.sound.start(); b.sound.play('bells', true); await vi.advanceTimersByTimeAsync(6000)
    b.sound.setBells({ bells: [{ ...bells[0], hz: 185 }], open: 1 }); await vi.advanceTimersByTimeAsync(2500); const low = b.played.at(-1)!.pace
    b.sound.setBells({ bells: [{ ...bells[0], hz: 370 }], open: 0.5 }); await vi.advanceTimersByTimeAsync(2500); expect(b.played.at(-1)!.pace).not.toBeCloseTo(low, 2)
    b.sound.setBells({ bells: [], open: 1 }); const n = b.played.length; await vi.advanceTimersByTimeAsync(20000); expect(b.played.length).toBe(n)
  })
  test('bells can be tried before the sound is switched on, and stopped', async () => {
    const b = browser(), bells = FOUR.map(f => ({ ...f, x: 0, y: 0, z: 0 })); const t = b.sound.previewBells(bells, 'peal'); await vi.advanceTimersByTimeAsync(4000); expect(b.played.length).toBeGreaterThan(4); t.stop()
    const n = b.played.length; await vi.advanceTimersByTimeAsync(8000); expect(b.played.length).toBe(n); expect(b.ctx.state).toBe('suspended')
    b.sound.previewBells(bells, 'one'); b.sound.previewBells(bells.slice(1), 'one'); await vi.advanceTimersByTimeAsync(20000); expect(b.played.length).toBe(n + 3); expect(b.ctx.state).toBe('suspended')
  })
  test('stop rests the machine, and start takes up again', async () => {
    const b = browser(); await b.sound.start(); b.sound.play('organ', true); await vi.advanceTimersByTimeAsync(5000); b.sound.stop(); await vi.advanceTimersByTimeAsync(3000); expect(b.ctx.state).toBe('suspended')
    const n = b.asked.length; await vi.advanceTimersByTimeAsync(60000); expect(b.asked.length).toBe(n); await b.sound.start(); await vi.advanceTimersByTimeAsync(1000); expect(b.ctx.state).toBe('running'); expect(b.asked.length).toBeGreaterThan(n); b.sound.dispose()
  })
  test('an organist takes the organ over, waits for the choir, and rests with the sound', async () => {
    const b = browser(), log: string[] = []; let end = () => {}
    const player = { play: (tell: (p: { by: 'organ'; id: string; title: string; about: string; verse: number; verses: number }) => void) => { log.push('play'); tell({ by: 'organ', id: 'mine', title: '', about: '', verse: 1, verses: 1 }); return new Promise<void>(r => { end = r }) }, stop: () => { log.push('stop'); end() } }
    b.sound.setOrganist(player); await b.sound.start(); b.sound.play('organ', true); await vi.advanceTimersByTimeAsync(1000); expect(log.at(-1)).toBe('play'); expect(b.asked.some(a => a.job === 'organ')).toBe(false)
    const n = log.length; end(); await vi.advanceTimersByTimeAsync(12000); expect(log.slice(n)).toEqual(['play'])
    b.sound.play('chant', true); await vi.advanceTimersByTimeAsync(3000); expect(log.at(-1)).toBe('stop'); b.sound.play('chant', false); await vi.advanceTimersByTimeAsync(500); expect(log.at(-1)).toBe('play')
    b.sound.stop(); expect(log.at(-1)).toBe('stop'); await vi.advanceTimersByTimeAsync(20000); expect(log.at(-1)).toBe('stop'); await b.sound.start(); await vi.advanceTimersByTimeAsync(500); expect(log.at(-1)).toBe('play')
    b.sound.setOrganist(null); await vi.advanceTimersByTimeAsync(3000); expect(b.asked.some(a => a.job === 'organ')).toBe(true); b.sound.dispose()
  })
})
