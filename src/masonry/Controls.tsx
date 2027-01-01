import { Pick, Row, Segmented, Slider, SwitchRow } from '../ui/kit'
import { SPAN, type CHOICES, type MasonryDesign, type MasonryMeasure } from './design'

export type SetMasonry = (p: Partial<MasonryDesign>) => void
interface Props { m: MasonryDesign; set: SetMasonry }
const cm = (v: number) => `${Math.round(v * 100)} cm`
const MEASURES: Record<MasonryMeasure, { name: string; show: (v: number) => string }> = {
  course: { name: 'Height of a course', show: cm }, vary: { name: 'Courses differ by', show: v => `${Math.round(v * 100)}%` }, long: { name: 'Length of a stone', show: v => `${v.toFixed(2)} × its height` }, joint: { name: 'Joint', show: v => `${v} mm` }, bed: { name: 'Facing stones reach in', show: cm },
  drum: { name: 'Height of a pier course', show: cm }, voussoir: { name: 'Thickness of an arch stone', show: cm }, tas: { name: 'Level courses at the foot', show: v => (v ? String(v) : 'none') }, webCourse: { name: 'Height of a web course', show: cm },
}
export const Measure = ({ k, m, set }: Props & { k: MasonryMeasure }) => <Slider label={MEASURES[k].name} value={m[k]} min={SPAN[k][0]} max={SPAN[k][1]} step={SPAN[k][2]} show={MEASURES[k].show(m[k])} onChange={v => set({ [k]: Math.round(v * 1000) / 1000 })} />

type ChoiceKey = Exclude<keyof typeof CHOICES, 'draft' | 'through'>
export const SAYS: { [K in ChoiceKey]: { name: string; hint: string; options: { value: MasonryDesign[K]; label: string; note?: string }[] } } = {
  bond: { name: 'Bond', hint: 'How the stones of one course stand over those of the next. An upright joint should never stand over another.', options: [{ value: 'running', label: 'Even' }, { value: 'headers', label: 'Long and short' }, { value: 'random', label: 'As they come' }] },
  lime: { name: 'Lime', hint: 'Fat lime hardens over years and gives as the church settles. The others harden sooner and stronger.', options: [{ value: 'fat', label: 'Fat lime', note: 'Slow and yielding, as the Gothic masons had it' }, { value: 'hydraulic', label: 'Hydraulic lime', note: 'Burnt from clayey stone. Sets in the damp' }, { value: 'pozzolan', label: 'Lime and crushed tile', note: 'Roman practice. Sets even under water' }] },
  mortar: { name: 'Colour', hint: 'It comes from the sand, and from crushed tile for rose.', options: [{ value: 'white', label: 'White' }, { value: 'cream', label: 'Cream' }, { value: 'grey', label: 'Grey' }, { value: 'rose', label: 'Rose' }] },
  pointing: { name: 'Pointing', hint: 'How the face of the joint is finished.', options: [{ value: 'flush', label: 'Flush' }, { value: 'recessed', label: 'Set back' }, { value: 'proud', label: 'Proud' }] },
  tool: { name: 'Tooling', hint: 'The marks left on the face. Low light brings them out.', options: [{ value: 'axed', label: 'Axed', note: 'Slanting strokes of a plain blade. Older work' }, { value: 'claw', label: 'Toothed blade', note: 'The bretture of Gothic France. Fine crossing bands' }, { value: 'drove', label: 'Boasted', note: 'Even upright bands of a broad chisel' }, { value: 'pecked', label: 'Pecked', note: 'Struck with a point. Rough and sparkling' }, { value: 'rubbed', label: 'Rubbed', note: 'Ground smooth with sand and water' }] },
  heart: { name: 'Heart of thick work', hint: 'Medieval walls and piers were mostly two skins of cut stone with rubble and mortar between. It saves stone and costs strength.', options: [{ value: 'solid', label: 'Cut stone' }, { value: 'rubble', label: 'Rubble' }] },
  shafts: { name: 'Shafts', hint: 'Set on end, a shaft is one long stone stood against its bed. It hardly shortens under load, while the coursed pier beside it does.', options: [{ value: 'coursed', label: 'In courses' }, { value: 'monolith', label: 'Set on end' }] },
  crown: { name: 'At the crown', hint: 'Pointed arches were commonly closed with a joint. A keystone sits across the point.', options: [{ value: 'joint', label: 'Joint' }, { value: 'key', label: 'Keystone' }] },
  webs: { name: 'Webs', hint: 'French courses run level with the ridge. English ones lean across the corner and meet there in a saw edge.', options: [{ value: 'french', label: 'French' }, { value: 'english', label: 'English' }] },
}
export function Choose<K extends ChoiceKey>({ k, m, set }: Props & { k: K }) {
  const s = SAYS[k], props = { label: s.name, value: m[k] as string, options: s.options as { value: string; label: string; note?: string }[], onChange: (v: string) => set({ [k]: v }) }
  return <Row label={s.name} hint={s.hint}>{s.options.some(o => o.note) ? <Pick {...props} /> : <Segmented {...props} />}</Row>
}
export const Draft = ({ m, set }: Props) => <SwitchRow label="Smooth border round each face" hint="A band cut true first, to work the rest of the face from." checked={m.draft === 'yes'} onChange={on => set({ draft: on ? 'yes' : 'no' })} />
export const Through = ({ m, set }: Props) => <SwitchRow label="Through-stones" hint="Long stones that reach from one face to the other and tie them." checked={m.through === 'yes'} onChange={on => set({ through: on ? 'yes' : 'no' })} />
