import type { Act } from './engine'
import type { OrganDesign } from './design'
import { seats, type Part } from './pieces'

interface Heard { at: number; long: number; key: number; from: string; track: number }
/** Reads a Standard MIDI File. Notes come back in seconds, with the track they were written in. */
export function readMidi(data: ArrayBuffer): { notes: Heard[]; names: string[] } {
  const v = new DataView(data), text = (at: number, n: number) => { let s = ''; for (let i = 0; i < n && at + i < v.byteLength; i++) s += String.fromCharCode(v.getUint8(at + i)); return s }
  if (v.byteLength < 14 || text(0, 4) !== 'MThd') throw new Error('not a MIDI file')
  const beat = v.getUint16(12), tempi: [tick: number, usec: number][] = [[0, 500000]], raw: { on: number; off: number; key: number; from: string; track: number }[] = [], names: string[] = []
  let at = 8 + v.getUint32(4)
  for (let track = 0; at + 8 <= v.byteLength; track++) {
    const kind = text(at, 4), end = Math.min(v.byteLength, at + 8 + v.getUint32(at + 4)); at += 8; names.push('')
    if (kind !== 'MTrk') { at = end; continue }
    let tick = 0, last = 0; const open = new Map<number, number>(), num = () => { let n = 0; for (let i = 0; i < 4 && at < end; i++) { const b = v.getUint8(at++); n = (n << 7) | (b & 127); if (b < 128) break } return n }
    while (at < end) {
      tick += num(); if (at >= end) break
      let s = v.getUint8(at); if (s >= 128) at++; else s = last
      if (s === 0xff) { const what = v.getUint8(at++), n = num(); if (what === 0x51 && n === 3) tempi.push([tick, (v.getUint8(at) << 16) | (v.getUint8(at + 1) << 8) | v.getUint8(at + 2)]); if (what === 3) names[track] = text(at, Math.min(n, 60)); at += n; continue }
      if (s === 0xf0 || s === 0xf7) { at += num(); continue }
      if (s < 128) break // damaged
      last = s; const cmd = s >> 4, ch = s & 15, a = v.getUint8(at++), b = cmd === 12 || cmd === 13 ? 0 : v.getUint8(at++), id = ch * 128 + a
      if (cmd === 9 || cmd === 8) { const began = open.get(id); if (began !== undefined) { raw.push({ on: began, off: tick, key: a, from: `${track}:${ch}`, track }); open.delete(id) } if (cmd === 9 && b > 0 && ch !== 9) open.set(id, tick) }
    }
    at = end
  }
  tempi.sort((a, b) => a[0] - b[0])
  const fixed = beat & 0x8000 ? 1 / ((256 - (beat >> 8)) * (beat & 255)) : 0
  const clock = (t: number) => { if (fixed) return t * fixed; let s = 0; for (let i = 0; i < tempi.length && tempi[i][0] < t; i++) s += ((Math.min(t, tempi[i + 1]?.[0] ?? t) - tempi[i][0]) * tempi[i][1]) / beat / 1e6; return s }
  return { names, notes: raw.map(n => ({ at: clock(n.on), long: Math.max(0.03, clock(n.off) - clock(n.on)), key: n.key, from: n.from, track: n.track })).sort((a, b) => a.at - b.at) }
}

/** Gives the voices of a file to keyboards. One named for the pedal goes there; of three or more, the lowest does. */
export function midiActs(data: ArrayBuffer, o: OrganDesign): { acts: Act[]; length: number } {
  const { notes, names } = readMidi(data), voices = [...new Set(notes.map(n => n.from))], mean = (f: string) => { const m = notes.filter(n => n.from === f); return m.reduce((t, n) => t + n.key, 0) / m.length }
  if (!notes.length) throw new Error('no notes')
  const feet = voices.find(f => /ped/i.test(names[Number(f.split(':')[0])])) ?? (voices.length > 2 ? [...voices].sort((a, b) => mean(a) - mean(b))[0] : null), at = seats(o), out: Act[] = [], first = notes[0].at; let length = 0
  const named = (f: string): Part => { const n = names[Number(f.split(':')[0])]; return f === feet ? 'P' : /swell|r[ée]cit|\bIII\b/i.test(n) ? 'III' : /positi|choir|\bII\b/i.test(n) ? 'II' : 'I' }
  for (const n of notes) {
    const id = at[named(n.from)], d = o.divisions.find(q => q.id === id)!; let key = n.key; while (key < d.from) key += 12; while (key > d.to) key -= 12
    if (key < d.from) continue
    const t = n.at - first + 0.05; out.push({ at: t, do: 'on', div: id, key }, { at: t + n.long, do: 'off', div: id, key }); length = Math.max(length, t + n.long)
  }
  return { acts: out.sort((a, b) => a.at - b.at || Number(a.do === 'on') - Number(b.do === 'on')), length }
}

/** Listens to keyboards that are plugged in. Channels go to the manuals in order, and the last answers for the rest. */
export async function plugIn(heard: (on: boolean, channel: number, key: number) => void, names: (n: string[]) => void): Promise<() => void> {
  const access = await navigator.requestMIDIAccess(), hear = (e: MIDIMessageEvent) => { const [s, key, v] = e.data ?? []; if (s === undefined) return; const cmd = s >> 4; if (cmd === 9 || cmd === 8) heard(cmd === 9 && v > 0, s & 15, key) }
  const join = () => { const all = [...access.inputs.values()]; for (const i of all) i.onmidimessage = hear; names(all.map(i => i.name ?? 'Keyboard')) }
  access.onstatechange = join; join()
  return () => { access.onstatechange = null; for (const i of access.inputs.values()) i.onmidimessage = null }
}
