import { CHANTS, read } from '../sound/chants'
import { setting } from '../sound/organ'
import type { DivisionId, OrganDesign, StyleId } from './design'
import type { Act } from './engine'
import { blend, type Blend } from './registrations'

/** The parts of a piece: chief hands, second and third keyboards, and feet. */
export type Part = 'I' | 'II' | 'III' | 'P'
type Note = [at: number, long: number, key: number]
interface Change { at: number; on: Partial<Record<Part, Blend>>; box?: number; couple?: boolean }
export interface Piece {
  id: string; title: string; by: string; year: string; for: StyleId; text: string
  /** Who made the edition it is played from, and under what terms. */
  edition: string; licence: string; source: string
  changes: Change[]
  notes: () => Promise<Partial<Record<Part, Note[]>>>
}

/** Notes are kept as steps in time, lengths and keys, to be small. */
const unpack = (x: number[]) => { const out: Note[] = []; let t = 0; for (let i = 0; i < x.length; i += 3) { t += x[i]; out.push([t / 1000, x[i + 1] / 1000, x[i + 2]]) } return out }
const kept = (id: 'banchieri' | 'grigny' | 'bach' | 'gigout') => async () => { const all = (await import('./recorded/pieces.json')).default as Record<string, Partial<Record<Part, number[]>>>; return Object.fromEntries(Object.entries(all[id]).map(([k, v]) => [k, unpack(v)])) as Partial<Record<Part, Note[]>> }

/** The hymn at Pentecost in the manner of Notre-Dame: a line of chant in long notes, with a voice above that moves. */
async function organum() {
  const hymn = CHANTS.find(c => /veni creator/i.test(c.title)) ?? CHANTS[0], out: Record<'I' | 'II' | 'P', Note[]> = { I: [], II: [], P: [] }; let at = 0
  for (const [i, line] of read(hymn.verses[0], hymn.clef).entries()) {
    const s = setting(hymn, line, i % 2 ? 'organum' : 'plenum', i + 3)
    for (const k of s.keys) out[k.rank === 'great' ? 'I' : k.rank === 'small' ? 'II' : 'P'].push([at + k.at, k.dur, Math.round(60 + 12 * Math.log2(k.hz / hymn.doh))])
    at += s.length
  }
  for (const v of Object.values(out)) v.sort((a, b) => a[0] - b[0])
  return out
}

export const PIECES: Piece[] = [
  { id: 'organum', title: 'Veni creator, for the block organ', by: 'The hymn, set in the manner of Notre-Dame', year: 'c. 1200', for: 'blockwerk', text: 'Bare fifths and octaves, and a chant in long notes under a moving voice. The setting is made here by rule. It is not an old piece.', edition: 'Set for this church', licence: 'Our own', source: '', changes: [{ at: 0, on: { I: 'plenum', II: 'principals', P: 'principals' } }], notes: organum },
  { id: 'banchieri', title: 'Suonata prima, fuga plagale', by: 'Adriano Banchieri', year: '1605', for: 'italian', text: 'Four voices enter one by one. The ripieno is drawn a rank at a time, as Italian players were taught to do.', edition: 'Giampaolo Orrigo, Mutopia Project', licence: 'Public domain', source: 'https://www.mutopiaproject.org/ftp/BanchieriA/Reg1_Suon1/', changes: [{ at: 0, on: { I: 'principals', P: 'none' } }, { at: 50, on: { I: 'plenum', P: 'none' } }], notes: kept('banchieri') },
  { id: 'bach', title: 'Toccata in D minor, BWV 565', by: 'Johann Sebastian Bach', year: 'c. 1704', for: 'north', text: 'The toccata alone, without its fugue. Every builder’s test of a room: bare octaves, silence, and then the whole organ piled up from the pedal.', edition: 'Mutopia Project, after the Bach-Gesellschaft', licence: 'Public domain', source: 'https://www.mutopiaproject.org/ftp/BachJS/BWV565/ToccataFugue/', changes: [{ at: 0, on: { I: 'plenum', P: 'plenum' }, couple: true }], notes: kept('bach') },
  { id: 'grigny', title: 'Fugue à 5', by: 'Nicolas de Grigny', year: '1699', for: 'french', text: 'Two voices on the cornet, two on the cromorne, and the pedal beneath, as the score asks. Three colours at once, which only an organ can do.', edition: 'Gérard Gréco, Mutopia Project', licence: 'Public domain', source: 'https://www.mutopiaproject.org/ftp/GrignyNd/Grigny-Fugue_a_5/', changes: [{ at: 0, on: { II: 'cornet', III: 'cromorne', P: 'flutes' } }], notes: kept('grigny') },
  { id: 'gigout', title: 'Toccata in B minor', by: 'Eugène Gigout', year: '1890', for: 'symphonic', text: 'Begins on the swell with the box shut. The stops are added where Gigout wrote them: the reeds of the Positif, the foundations of the Grand-Orgue, its reeds, and at the end the sixteen-foots.', edition: 'Gérard Gréco, Mutopia Project', licence: 'CC BY-SA 3.0', source: 'https://www.mutopiaproject.org/ftp/GigoutE/Toccata/', notes: kept('gigout'),
    changes: [{ at: 0, on: { I: 'foundations', II: 'foundations', III: 'reeds', P: 'foundations' }, box: 0.1, couple: true }, { at: 57.6, on: { I: 'foundations', II: 'foundations', III: 'reeds', P: 'foundations' }, box: 1, couple: true }, { at: 65.28, on: { I: 'foundations', II: 'reeds', III: 'reeds', P: 'foundations' }, box: 1, couple: true }, { at: 69.12, on: { I: 'foundations', II: 'reeds', III: 'reeds', P: 'reeds' }, box: 1, couple: true }, { at: 124.8, on: { I: 'reeds', II: 'reeds', III: 'reeds', P: 'tutti' }, box: 1, couple: true }, { at: 172.8, on: { I: 'tutti', II: 'tutti', III: 'tutti', P: 'tutti' }, box: 1, couple: true }] },
]

/** Finds a keyboard for each part. A small organ may have only one, and then the hands share it. */
export function seats(o: OrganDesign): Record<Part, DivisionId> {
  const has = (...ids: DivisionId[]) => ids.find(id => o.divisions.some(d => d.id === id && d.stops.length)), I = has('great', 'upper', 'swell', 'back') ?? o.divisions[0].id
  const III = has('back', 'upper', 'swell', 'breast', 'echo') ?? I, II = (['echo', 'swell', 'upper', 'back', 'breast'] as DivisionId[]).find(id => id !== III && has(id)) ?? I
  return { I, II: II === 'echo' && !o.divisions.some(d => d.id === 'echo' && d.stops.some(s => s.kind === 'cornet')) ? I : II, III, P: o.divisions.some(d => d.id === 'pedal') ? 'pedal' : I }
}

/** Turns a piece into acts for one organ. With `own`, the stops that are already drawn stay as they are. */
export async function acts(p: Piece, o: OrganDesign, own: boolean): Promise<{ acts: Act[]; length: number }> {
  const at = seats(o), notes = await p.notes(), out: Act[] = [], symphonic = p.id === 'gigout'
  // The score of the toccata names three keyboards, coupled, all played from the first.
  const place: Record<Part, DivisionId> = symphonic ? { I: at.I, II: o.divisions.find(d => d.id === 'back')?.id ?? at.II, III: o.divisions.find(d => d.boxed)?.id ?? at.III, P: at.P } : at
  if (!own) for (const c of p.changes) {
    const by = new Map<DivisionId, Set<string>>()
    for (const [part, b] of Object.entries(c.on) as [Part, Blend][]) { const d = o.divisions.find(q => q.id === place[part]); if (d) { const set = by.get(d.id) ?? new Set(); for (const s of blend(d, b)) set.add(s); by.set(d.id, set) } }
    const silent = !o.divisions.find(d => d.id === 'pedal')?.stops.length
    // In the toccata by Bach the second keyboard joins the first, as the couplers of a baroque organ allow.
    if (c.couple) for (const q of o.couplers) if (!by.has(q.adds)) { const d = o.divisions.find(x => x.id === q.adds); if (d) by.set(d.id, new Set(blend(d, 'plenum'))) }
    out.push({ at: c.at, do: 'draw', stops: [...by.values()].flatMap(s => [...s]), couplers: o.couplers.flatMap((q, i) => (c.couple || (q.on === 'pedal' && silent) ? [i] : [])) })
    if (c.box !== undefined) out.push({ at: c.at, do: 'box', open: c.box })
  }
  let length = 0
  for (const [part, list] of Object.entries(notes) as [Part, Note[]][]) {
    const d = o.divisions.find(q => q.id === place[part]) ?? o.divisions[0]
    for (const [t, long, key] of list) { let k = key; while (k < d.from) k += 12; while (k > d.to) k -= 12; if (k < d.from) continue; out.push({ at: t + 0.05, do: 'on', div: d.id, key: k }, { at: t + 0.05 + long, do: 'off', div: d.id, key: k }); length = Math.max(length, t + long) }
  }
  // At one moment keys are let go before others are pressed, and stops are drawn before either.
  const first = { draw: 0, box: 0, off: 1, on: 2 }
  return { acts: out.sort((a, b) => a.at - b.at || first[a.do] - first[b.do]), length: length + 0.1 }
}
