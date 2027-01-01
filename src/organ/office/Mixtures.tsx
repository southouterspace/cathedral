import { pipesOf } from '../design'
import { noteName } from '../parts'
import { rankHz } from '../pipes'
import { COMPOUND, feetName, SMALLEST, stopName, type Break } from '../stops'
import type { Desk } from './desk'

/** Lengths a rank may have: octaves, fifths and thirds, from 16 feet to the smallest. */
const LENGTHS = [16, 10.667, 8, 6.4, 5.333, 4, 3.2, 2.667, 2, 1.6, 1.333, 1, 0.8, 0.667, 0.5, 0.4, 0.333, 0.25, 0.2, 0.167, 0.125], near = (f: number) => LENGTHS.reduce((b, q) => (Math.abs(Math.log(q / f)) < Math.abs(Math.log(b / f)) ? q : b))
const sort = (f: number[]) => [...f].sort((a, b) => b - a)
/** Writes out, break by break, what a mixture does by rule. */
export function written(k: Pick<Desk, 'd' | 's'>): Break[] {
  const { d, s } = k, out: Break[] = [], from = Math.max(d.from, s.from ?? 0), to = Math.min(d.to, s.to ?? 127)
  for (let key = from; key <= to; key++) { const feet = pipesOf(d, s, key).flatMap(r => Array<number>(r.count).fill(near(r.feet))), last = out.at(-1); if (!last || last.feet.join() !== feet.join()) out.push({ key, feet }) }
  return out
}
const COLOURS = { octave: '#d6a84c', fifth: '#7fa8dc', third: '#dd8068' }, colour = (f: number) => { const o = Math.log2(f) - Math.round(Math.log2(f)); return Math.abs(o) < 0.05 ? COLOURS.octave : Math.abs(Math.abs(o) - 0.415) < 0.06 ? COLOURS.fifth : COLOURS.third }

/** Mixtures as a builder writes them: the ranks on each key from which they change, with the staircase they make. */
export function Mixtures({ k }: { k: Desk }) {
  const { o, d, s } = k, all = o.divisions.flatMap(q => q.stops.filter(t => COMPOUND.includes(t.kind)).map(t => ({ q, t })))
  const list = <div className="row">{all.map(({ q, t }) => <button key={q.id + t.id} aria-pressed={t === s} onClick={() => k.pick(q.id, t.id)}>{q.name}: {stopName(t)}</button>)}</div>
  if (!COMPOUND.includes(s.kind)) return <><header><h2>Mixtures</h2><p>{all.length ? 'Choose one to write out its ranks and where it breaks.' : 'This organ has no stop with several ranks. Add one in the specification.'}</p></header>{list}</>
  const rows = s.breaks ?? written(k), from = Math.max(d.from, s.from ?? 0), to = Math.min(d.to, s.to ?? 127), set = (b: Break[]) => k.stop({ breaks: [...b].sort((x, y) => x.key - y.key), ranks: Math.max(...b.map(q => q.feet.length)) })
  const end = (i: number) => (rows[i + 1]?.key ?? to + 1) - 1, W = 860, H = 300, x = (key: number) => 46 + ((key - from) / (to + 1 - from)) * (W - 60), top = Math.log2(13000), low = Math.log2(Math.max(30, rankHz(o, from, Math.max(...rows.flatMap(r => r.feet))) * 0.8)), y = (hz: number) => 10 + ((top - Math.log2(hz)) / (top - low)) * (H - 36)
  const limit = rankHz(o, 36, SMALLEST), small = rows.some((r, i) => r.feet.some(f => f / 2 ** ((end(i) - 36) / 12) < SMALLEST * 0.9)), gap = rows.some(r => r.key < to && !r.feet.length)
  return <>
    <header><h2>{stopName(s)}</h2><p>Each row holds from its key until the next. Octaves are gold, fifths blue, thirds red. Hold a key below to hear a break, or play the Cs.</p></header>{list}
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Pitch of every rank over the keys">
      {[65.4, 130.8, 261.6, 523.3, 1046.5, 2093, 4186, 8372].filter(h => Math.log2(h) > low).map(h => <g key={h}><line x1="46" x2={W - 14} y1={y(h)} y2={y(h)} /><text x="40" y={y(h) + 4} className="end">{h >= 1000 ? `${Math.round(h / 100) / 10}k` : Math.round(h)}</text></g>)}
      <rect className="beyond" x="46" width={W - 60} y="10" height={Math.max(0, y(limit) - 10)} />
      {rows.map((r, i) => <g key={r.key}>{i > 0 && <line className="break" x1={x(r.key)} x2={x(r.key)} y1="10" y2={H - 26} />}{[...new Set(r.feet)].map(f => <path key={f} style={{ stroke: colour(f), strokeWidth: 1.6 + 1.4 * (r.feet.filter(q => q === f).length - 1) }} d={Array.from({ length: Math.max(0, end(i) - r.key + 1) }, (_, j) => r.key + j).map((key, j) => `${j ? 'L' : 'M'}${x(key + 0.1).toFixed(1)} ${y(rankHz(o, key, f)).toFixed(1)}L${x(key + 0.9).toFixed(1)} ${y(rankHz(o, key, f)).toFixed(1)}`).join('')} />)}<text x={x(r.key) + 3} y={H - 9}>{noteName(r.key)}</text></g>)}
      <line className="now" x1={x(k.note + 0.5)} x2={x(k.note + 0.5)} y1="10" y2={H - 26} />
    </svg>
    <div className="scroll"><table className="ranks"><thead><tr><th>From</th><th>Ranks, longest first</th><th /></tr></thead><tbody>{rows.map((r, i) => <tr key={r.key} data-now={k.note >= r.key && k.note <= end(i)}>
      <th>{i ? <select aria-label="From the key" value={r.key} onChange={e => set(rows.map(q => (q === r ? { ...q, key: Number(e.target.value) } : q)))}>{Array.from({ length: to - from + 1 }, (_, j) => from + j).filter(q => q > rows[i - 1].key && q <= end(i)).map(q => <option key={q} value={q}>{noteName(q)}</option>)}</select> : noteName(from)}</th>
      <td className="chips">{r.feet.map((f, j) => <span key={j} style={{ borderColor: colour(f) }}><select aria-label={`Rank ${j + 1}`} value={f} onChange={e => set(rows.map(q => (q === r ? { ...q, feet: sort(q.feet.map((v, n) => (n === j ? Number(e.target.value) : v))) } : q)))}>{[...new Set([...LENGTHS, f])].sort((a, b) => b - a).map(v => <option key={v} value={v}>{feetName(v)}</option>)}</select><button aria-label={`Take out rank ${j + 1}`} disabled={r.feet.length < 2} onClick={() => set(rows.map(q => (q === r ? { ...q, feet: q.feet.filter((_, n) => n !== j) } : q)))}>×</button></span>)}
        <button onClick={() => set(rows.map(q => (q === r ? { ...q, feet: sort([...q.feet, near((q.feet.at(-1) ?? 1) / 1.45)]) } : q)))} disabled={r.feet.length > 23}>Add a rank</button></td>
      <td className="tools"><button disabled={end(i) - r.key < 2 || rows.length > 30} onClick={() => set([...rows, { key: Math.round((r.key + end(i) + 1) / 2), feet: sort(r.feet.map((f, n, a) => (n === a.length - 1 ? near(a[0] * 1.45) : f))) }])}>Break here</button><button disabled={!i} onClick={() => set(rows.filter(q => q !== r))}>Remove</button></td>
    </tr>)}</tbody></table></div>
    <div className="row"><button onClick={() => k.sweep()}>Play the Cs</button><button disabled={!s.breaks} onClick={() => k.stop({ breaks: undefined })}>Back to the rule</button></div>
    {small && <p className="warn">Ranks in the shaded band would be shorter than {Math.round(SMALLEST * 304.8)} mm, too small to make or to tune. Let them break back sooner.</p>}{gap && <p className="warn">One row has no ranks.</p>}
  </>
}
