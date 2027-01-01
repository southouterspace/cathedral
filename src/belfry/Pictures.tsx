import type { Carry } from './carry'
import { swallowed } from './carry'
import { Section } from './Drawing'
import { km, type Known, type LessonId } from './lessons'
import { castRing } from './ring'
import type { Whole } from './whole'

const n = (v: number) => Math.round(v * 10) / 10

/** The country round the church, with how far the bells call by day and on a still evening. */
export function Reach({ carry: c, then }: { carry: Carry; then?: Carry }) {
  const most = Math.max(c.reaches, then?.reaches ?? 0, 2000), far = [3000, 6000, 9000, 12000, 16000, 24000, 40000].find(x => x >= most) ?? 40000, r = (m: number) => n((m / far) * 148), show = then ?? c
  // Small settlements, set out once and for all, to give the distances a face.
  const towns = [[1.7, 0.5], [2.2, 2.5], [3.4, 4.9], [4.6, 1.2], [5.8, 3.5], [7.1, 5.6], [8.4, 0.2], [10.5, 2.2], [13, 4.2], [18, 1.7], [26, 3.1]].filter(([d]) => d * 1000 < far)
  return <svg className="reach" viewBox="-160 -160 320 320" role="img" aria-label={`Heard over the day’s work to ${km(show.calls)} and on a still evening to ${km(show.reaches)}`}>
    <circle className="evening" r={r(show.reaches)} /><circle className="day" r={r(show.calls)} />
    {then && <><circle className="ghost" r={r(c.reaches)} /><circle className="ghost" r={r(c.calls)} /></>}
    {towns.map(([d, a]) => { const x = r(d * 1000) * Math.cos(a), y = r(d * 1000) * Math.sin(a), on = d * 1000 < show.reaches; return <path key={d} className={on ? 'town on' : 'town'} d={`M${n(x - 4)} ${n(y + 3)}v-4l3-3l3 3v4zM${n(x + 3)} ${n(y + 3)}v-3h4v3z`} /> })}
    <path className="church" d="M-2.5 5V-4L0-10L2.500-4V5ZM-6 0V5H6V0Z" />
    <text y={n(-r(show.reaches) + 13)}>{km(show.reaches)}</text>{r(show.calls) > 14 && <text className="gold" y={n(r(show.calls) + 12)}>{km(show.calls)}</text>}
  </svg>
}

const Frame = ({ label, children }: { label: string; children: React.ReactNode }) => <svg className="lesson" viewBox="0 0 640 260" role="img" aria-label={label}>{children}</svg>
const bell = (x: number, y: number, w: number) => `M${n(x - w / 2)} ${n(y)}Q${n(x - w * 0.3)} ${n(y - w * 0.2)} ${n(x - w * 0.27)} ${n(y - w * 0.52)}Q${n(x - w * 0.25)} ${n(y - w * 0.78)} ${n(x)} ${n(y - w * 0.78)}Q${n(x + w * 0.25)} ${n(y - w * 0.78)} ${n(x + w * 0.27)} ${n(y - w * 0.52)}Q${n(x + w * 0.3)} ${n(y - w * 0.2)} ${n(x + w / 2)} ${n(y)}Z`
const arc = (x: number, y: number, r: number, a: number, b: number) => `M${n(x + r * Math.cos(a))} ${n(y + r * Math.sin(a))}A${n(r)} ${n(r)} 0 ${Math.abs(b - a) > Math.PI ? 1 : 0} 1 ${n(x + r * Math.cos(b))} ${n(y + r * Math.sin(b))}`
const tower = (x: number, top: number, w = 26) => `M${x - w / 2} 232V${top}L${x} ${top - 30}L${x + w / 2} ${top}V232Z`
const house = (x: number) => `M${x - 9} 232V220L${x} 211L${x + 9} 220V232Z`

/** A drawing for each lesson, made from this belfry where that says something. */
export function Picture({ of, whole: w, known: k }: { of: LessonId; whole: Whole; known: Known }) {
  const ring = castRing(w), great = ring[0]
  if (of === 'strength' || of === 'stroke') return <div className="belfry frames"><Section design={w} towers={k.towers} label="The bells in their frames" /></div>
  if (of === 'praise') return <Frame label="The voice of the bell rises to God and goes out to the people">
    <path className="land" d="M0 232H640V260H0Z" /><path className="stone" d={tower(320, 128, 34)} /><path className="bronze" d={bell(320, 168, 22)} />
    {[1, 2, 3, 4, 5].map(i => <path key={i} className="wave" style={{ strokeOpacity: 1.1 - i * 0.18 }} d={arc(320, 158, 24 + i * 24, Math.PI, 2 * Math.PI)} />)}
    {[40, 74, 118, 500, 540, 590].map(x => <path key={x} className="stone" d={house(x)} />)}<text x={320} y={16}>Praise</text><text x={80} y={196}>The call</text><text x={548} y={196}>The call</text>
  </Frame>
  if (of === 'bronze') { const s = 84 / Math.max(1.6, great.diameter * 1.1), bells = ring.slice(0, 8), gap = Math.min(150, 560 / bells.length)
    return <Frame label="The bells of this ring, side by side, with their weights">{bells.map((b, i) => { const x = 320 + (i - (bells.length - 1) / 2) * gap, d = Math.min(gap * 0.94, b.diameter * s * 1.5); return <g key={i}>{i === 0 && [1, 2, 3].map(q => <path key={q} className="wave" style={{ strokeOpacity: 0.7 - q * 0.17 }} d={arc(x, 150, d * 0.55 + q * 14, Math.PI * 1.02, Math.PI * 1.98)} />)}<path className="bronze" d={bell(x, 190, d)} /><text x={x} y={212}>{b.diameter.toFixed(2)} m</text><text x={x} y={232} className="soft">{b.mass >= 1000 ? `${(b.mass / 1000).toFixed(1)} t` : `${Math.round(b.mass)} kg`}</text></g> })}</Frame> }
  if (of === 'depth') { const notes = [{ hz: great.hz, name: `${great.note}, the deepest bell` }, { hz: great.hz * 4, name: 'Two octaves up' }, { hz: great.hz * 16, name: 'Four octaves up' }]
    return <Frame label="How much of a low, a middle and a high note is left along the way">{notes.map((q, i) => { const y = 54 + i * 70, left = (x: number) => 10 ** ((-swallowed(q.hz) * x) / 200), pts = Array.from({ length: 221 }, (_, j) => { const x = j / 220; return `${n(150 + x * 460)} ${n(y + 24 * left(x * 4) * Math.sin(x * 460 * (i === 0 ? 0.16 : i === 1 ? 0.45 : 1.1)))}` }); return <g key={i}><text className="start" x={14} y={y + 4}>{q.name}</text><path className="tone" d={`M${pts.join('L')}`} /></g> })}{[0, 1, 2, 3, 4].map(d => <text key={d} className="soft" x={150 + d * 115} y={250}>{d ? `${d} km` : 'Here'}</text>)}</Frame> }
  if (of === 'height') { const high = Math.min(150, Math.max(70, k.carry.high * 2)), low = high * 0.5, graze = (from: number) => 29 * Math.sqrt(from), end = (from: number) => 74 + graze(from) * (1 + Math.sqrt(0.5)),
      // A ray that bends steadily upward and just grazes the ground: it gets there as the root of its height.
      lift = (from: number) => `M${Array.from({ length: 41 }, (_, i) => { const x = 74 + ((end(from) - 74) * i) / 40; return `${n(x)} ${n(230 - from * ((x - 74) / graze(from) - 1) ** 2)}` }).join('L')}`
    return <Frame label="By day sound bends upward. From a higher tower it touches the ground farther away"><path className="land" d="M0 232H640V260H0Z" /><path className="stone" d={tower(60, 232 - high - 8)} /><path className="ghost" d={tower(60, 232 - low - 8)} /><path className="wave" d={lift(high)} /><path className="wave dim" d={lift(low)} />{[210, 262, 318, 372, 430, 486, 545, 600].map(x => <path key={x} className="stone" d={house(x)} />)}<path className="sun" d="M600 40m-16 0a16 16 0 1 0 32 0a16 16 0 1 0-32 0" /><text x={n(end(high) - 20)} y={n(220 - high / 2)} className="gold">From your bells</text><text x={n(end(low) - 20)} y={n(220 - low / 2)} className="soft">From half as high</text></Frame> }
  if (of === 'chamber') { const share = k.carry.escapes, out = Math.max(1, Math.round(share * 8))
    return <Frame label={`Sound goes round the bell chamber, and ${Math.round(share * 100)} parts in a hundred leave by the openings`}><path className="stone" fillRule="evenodd" d="M200 20H440V240H200ZM222 42V218H418V42Z" />{[0, 1].map(i => <path key={i} className="gapway" d={`M${i ? 417 : 199} 62H${i ? 441 : 223}V${n(62 + 120 * Math.min(1, share))}H${i ? 417 : 199}Z`} />)}<path className="bronze" d={bell(320, 196, 60)} /><path className="wave thin" d="M320 150L232 66L408 52L236 196M320 150L410 74L230 48M330 150L404 206" />{Array.from({ length: out }, (_, i) => { const y = 70 + (i * 108 * Math.min(1, share)) / out; return <g key={i}><path className="wave" d={`M446 ${n(y)}q24-5 48 0t48 0t48 0`} /><path className="wave" d={`M194 ${n(y)}q-24-5-48 0t-48 0t-48 0`} /></g> })}</Frame> }
  if (of === 'louvres') { const a = (w.slope * Math.PI) / 180, steps = w.gap < 0.02 ? [] : Array.from({ length: Math.min(9, Math.ceil(2.1 / w.gap)) }, (_, i) => 46 + i * w.gap * 84), L = w.board * 84
    return <Frame label={`Boards at ${Math.round(w.slope)} degrees, turning the sound outward`}><path className="land" d="M0 232H640V260H0Z" /><path className="stone" d="M110 0H130V26H110ZM110 226H130V260H110Z" />{steps.map(y => <path key={y} className="board" d={`M${n(120 - (L / 2) * Math.cos(a))} ${n(y - (L / 2) * Math.sin(a))}L${n(120 + (L / 2) * Math.cos(a))} ${n(y + (L / 2) * Math.sin(a))}`} />)}{steps.slice(0, 5).map(y => { const q = a * 0.42, x1 = Math.min(600, 160 + (206 - y) / Math.tan(q)); return <path key={y} className="wave" d={`M160 ${n(y + 16)}L${n(x1)} ${n(y + 16 + (x1 - 160) * Math.tan(q))}`} /> })}{[250, 300, 350, 470, 540, 600].map(x => <path key={x} className="stone" d={house(x)} />)}<text x={300} y={252}>The square</text><text x={570} y={252}>The fields</text></Frame> }
  const at = (hz: number) => 190 - Math.log2(hz / great.hz) * 84, gap = Math.min(90, 520 / ring.length)
  return <Frame label="The notes of the ring">{[0, 1, 2, 3, 4].map(i => <path key={i} className="staff" d={`M40 ${206 - i * 30}H600`} />)}{ring.map((b, i) => <g key={i}><path className="bronze" d={bell(320 + (i - (ring.length - 1) / 2) * gap, at(b.hz) + 12, 22 + 12 * (b.diameter / great.diameter))} /><text x={n(320 + (i - (ring.length - 1) / 2) * gap)} y={n(at(b.hz) + 30)}>{b.note}</text></g>)}</Frame>
}
