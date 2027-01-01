import { palletsOf, touchOf } from './action'
import { calledOf, pipesOf, temperOf, windOf, type OrganDesign } from './design'
import { noteName } from './parts'
import { metalOf, pipe, rankHz, reckon, settings, sheet } from './pipes'
import { AT_C, feetName, KINDS, stopName, type Kind } from './stops'

/** A cell that a spreadsheet reads as it is meant. A name that begins like a formula is kept from being one. */
const cell = (v: string | number) => { const s = typeof v === 'number' ? String(v) : /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
const csv = (rows: (string | number)[][]) => `\uFEFF${rows.map(r => r.map(cell).join(',')).join('\r\n')}\r\n`
const r1 = (v: number) => Math.round(v * 10000) / 10, two = (v: number) => Math.round(v * 100) / 100

/** Every pipe of the organ, with what the pipe maker needs to cut it. */
export function pipeList(o: OrganDesign) {
  const rows: (string | number)[][] = [['Keyboard', 'Stop', 'Key', 'Key number', 'Rank', 'Pipes alike', 'Pitch Hz', 'Made of', 'Body length mm', 'Inside diameter mm', 'Plate width mm', 'Inside width of wood mm', 'Inside depth of wood mm', 'Wall mm', 'Mouth width mm', 'Cut-up mm', 'Slit mm', 'Toe hole mm', 'Foot length mm', 'Ising number', 'Wind pressure mm', 'Wind l/s', 'Weight kg']]
  for (const d of o.divisions) for (const s of d.stops) {
    const k = KINDS[s.kind] as Kind, tin = metalOf(s), wind = windOf(o, d), reed = k.family === 'reed'
    for (let key = d.from; key <= d.to; key++) for (const r of pipesOf(d, s, key)) for (const off of k.beat ? [0, k.beat] : [0]) {
      const hz = rankHz(o, key, r.feet) * 2 ** (off / 1200), p = pipe(s, hz, wind, key), wood = tin === null, round = p.width
      // A wooden pipe of the same section is a quarter deeper than it is wide, and its mouth is the whole of its width.
      rows.push([d.name, stopName(s), noteName(key), key - d.from + 1, `${feetName(r.feet)}${off ? ' tuned off' : ''}`, r.count, two(hz), wood ? 'oak' : `${Math.round(tin * 100)}% tin`, r1(p.length), wood ? '' : r1(round), wood || reed ? '' : r1(Math.PI * (round + p.skin)), wood ? r1(round * Math.sqrt(Math.PI / 5)) : '', wood ? r1(round * Math.sqrt(Math.PI / 5) * 1.25) : '', two(p.skin * 1000), reed ? '' : r1(p.mouth), reed ? '' : r1(p.cut), reed ? '' : two(p.slit * 1000), reed ? '' : r1(p.toe), r1(p.foot), reed ? '' : two(settings(s, key).voice), wind, Math.round(p.flow * 1000) / 1000, Math.round(p.mass * 1000) / 1000])
    }
  }
  return csv(rows)
}
/** Widths and mouths at every C, a line for each stop. */
export function scaleList(o: OrganDesign) {
  const rows: (string | number)[][] = [['Keyboard', 'Stop', ...AT_C.flatMap(c => [`${noteName(c)} width mm`, `${noteName(c)} half tones`, `${noteName(c)} mouth mm`, `${noteName(c)} cut-up mm`])]]
  for (const d of o.divisions) for (const s of d.stops) rows.push([d.name, stopName(s), ...AT_C.flatMap(c => { const r = pipesOf(d, s, c)[0]; if (!r) return ['', '', '', '']; const p = pipe(s, rankHz(o, c, r.feet), windOf(o, d), c); return [r1(p.width), two(settings(s, c).scale), p.mouth ? r1(p.mouth) : '', p.cut ? r1(p.cut) : ''] })])
  return csv(rows)
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const table = (head: string[], rows: (string | number)[][]) => `<table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table>`
/** The organ as a builder would hand it over: what it is, what it is made of, and its drawings. */
export function dossier(o: OrganDesign, drawings: string[], size: { high: number; wide: number; deep: number; weight: number }) {
  const sum = reckon(o), t = temperOf(o), touch = touchOf(o)
  const stops = o.divisions.map(d => `<h3>${esc(d.name)}</h3><p>${noteName(d.from)} to ${noteName(d.to)}, ${d.to - d.from + 1} keys, ${windOf(o, d)} mm of wind${d.boxed ? ', in a swell box' : ''}</p>${table(['Stop', 'Kind', 'Made of', 'Keys', 'Pipes', 'Widest pipe, mm', 'Weight, kg'], d.stops.map(s => { const q = sheet(o, d, s), tin = metalOf(s), low = Math.max(d.from, s.from ?? 0), high = Math.min(d.to, s.to ?? 127); return [stopName(s), KINDS[s.kind].name, tin === null ? 'oak' : `${Math.round(tin * 100)}% tin`, low === d.from && high === d.to ? 'all' : `${noteName(low)} to ${noteName(high)}`, q.pipes, q.longest ? r1(q.longest.width) : '', q.mass.toFixed(1)] }))}`).join('')
  const mixed = o.divisions.flatMap(d => d.stops.filter(s => s.breaks || KINDS[s.kind].family === 'mixture').map(s => { const rows: (string | number)[][] = []; let was = ''; for (let key = d.from; key <= d.to; key++) { const now = pipesOf(d, s, key).map(r => `${r.count > 1 ? `${r.count} × ` : ''}${feetName(r.feet)}`).join('  '); if (now && now !== was) { rows.push([noteName(key), now]); was = now } } return `<h3>${esc(d.name)}, ${esc(stopName(s))}</h3>${table(['From', 'Ranks'], rows)}` })).join('')
  const scales = o.divisions.map(d => { const cs = AT_C.filter(c => c >= d.from && c <= d.to); return `<h3>${esc(d.name)}</h3>${table(['Width in mm, and half tones from the Normalmensur', ...cs.map(noteName)], d.stops.filter(s => KINDS[s.kind].family !== 'reed').map(s => [stopName(s), ...cs.map(c => { const r = pipesOf(d, s, c)[0]; if (!r) return ''; const p = pipe(s, rankHz(o, c, r.feet), windOf(o, d), c), v = settings(s, c).scale; return `${r1(p.width)} (${v > 0 ? '+' : ''}${two(v)})` })]))}` }).join('')
  const keys = table(['Keyboard', 'Coupled to it', ...AT_C.slice(0, 5).map(c => `${noteName(c)}, g`), 'Pallets at the lowest key'], touch.map(q => [q.division.name, q.joined.join(', ') || 'nothing', ...AT_C.slice(0, 5).map(c => (q.at(c) ? Math.round(q.at(c)) : '')), palletsOf(o, q.division)[0]?.count ?? 0]))
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Organ dossier</title><style>@page{size:A4;margin:16mm}body{font:10.5pt/1.45 'Iowan Old Style',Palatino,Georgia,serif;color:#2b2118;max-width:190mm;margin:10mm auto;padding:0 4mm}h1{font-size:24pt;margin:0 0 2mm}h2{font-size:15pt;margin:9mm 0 2mm;break-after:avoid}h2+p{break-after:avoid}h3{font-size:11.5pt;margin:5mm 0 1mm;break-after:avoid}p{margin:0 0 2mm}table{border-collapse:collapse;width:100%;font-size:8.8pt;font-variant-numeric:tabular-nums}th{text-align:left;font-weight:600;border-bottom:1px solid #2b2118}td,th{padding:1mm 2mm 1mm 0;vertical-align:top}td{border-bottom:1px solid #d9cfbd}tr{break-inside:avoid}figure{margin:5mm 0;break-inside:avoid}figure svg{width:100%;height:auto;max-height:240mm}</style></head><body>
<h1>Organ ${esc(calledOf(o))}</h1>${o.words ? `<p><i>${esc(o.words)}</i></p>` : ''}<p>${sum.count} stops, ${sum.pipes.toLocaleString('en')} pipes, ${o.divisions.filter(d => d.id !== 'pedal').length} keyboards${o.divisions.some(d => d.id === 'pedal') ? ' and pedal' : ''}. The case is ${size.high.toFixed(2)} m high, ${size.wide.toFixed(2)} m wide and ${size.deep.toFixed(2)} m deep, and the whole weighs about ${(size.weight / 1000).toFixed(1)} tonnes.</p><p>A at ${o.a} Hz. ${esc(t.name)}. ${o.bellows} bellows of ${o.bellowsArea} square metres, wind at ${o.wind} mm of water. ${o.action === 'lever' ? 'Pneumatic lever action.' : 'Tracker action.'}</p><p>${o.couplers.length ? `Couplers: ${o.couplers.map(c => `${esc(o.divisions.find(d => d.id === c.adds)?.name ?? '')} to ${esc(o.divisions.find(d => d.id === c.on)?.name ?? '')}`).join(', ')}.` : ''}</p>
<h2>Stops</h2>${stops}<h2>Mixtures</h2>${mixed || '<p>None.</p>'}<h2>Scales</h2>${scales}<h2>Tuning</h2>${table(['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'], [t.cents.map(c => two(c))])}<h2>Keys</h2><p>Weight to break at each C, alone.</p>${keys}<h2>Drawings</h2>${drawings.map(d => `<figure>${d}</figure>`).join('')}
<p>Made for study. Sizes follow published rules of organ building, and a builder would check and change them.</p></body></html>`
}
