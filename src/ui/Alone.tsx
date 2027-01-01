import { alike, facing, OWNABLE, patchOf, readOwn, withPatch, type Own } from '../model/own'
import type { BayDesign } from '../model/params'
import type { Section, SectionDef } from './controls'
import { Button, Segmented } from './kit'

const NAME: Record<Own['set'], [string, string]> = { frame: ['Every pier', 'This pier'], panel: ['Every bay', 'This bay'], aisle: ['Every bay', 'This bay'], buttress: ['Every buttress', 'This buttress'] }
/** Which parts a list of controls is about. */
const ABOUT: Partial<Record<Section, Own['set'][]>> = { pier: ['frame'], carving: ['frame', 'panel', 'aisle', 'buttress'], arcade: ['panel'], triforium: ['panel'], window: ['panel', 'aisle'], buttress: ['buttress'] }

export const concerns = (o: Own | null, s: Section): o is Own => !!o && !!ABOUT[s]?.includes(o.set)
/** The controls that one part may have to itself. */
export const aloneDef = (def: SectionDef, o: Own): SectionDef => ({ ...def, controls: def.controls.filter(c => (OWNABLE[o.set] as readonly string[]).includes(c.key)) })

/** One pier, bay or buttress may leave the rule that shapes all the others. */
export function Alone({ own, alone, onAlone, design, onOwn }: { own: Own; alone: boolean; onAlone: (a: boolean) => void; design: BayDesign; onOwn: (text: string) => void }) {
  const [all, one] = NAME[own.set], patch = patchOf(design, own), changed = Object.keys(patch).length, other = facing(own)
  return <div className="alone">
    <Segmented label="What the controls shape" value={alone ? 'one' : 'all'} options={[{ value: 'all', label: all }, { value: 'one', label: one }]} onChange={v => onAlone(v === 'one')} />
    <p className="fact">{own.place[0].toUpperCase() + own.place.slice(1)}{own.set === 'panel' ? ', arcade to clerestory' : own.set === 'aisle' ? ', aisle' : ''}. {alone ? 'What you change here changes nowhere else.' : changed ? 'It has choices of its own.' : ''}</p>
    {alone && changed > 0 && <div className="row">{other.place !== own.place && <Button onClick={() => onOwn(withPatch(design, other, patch))}>Match the one opposite</Button>}<Button onClick={() => onOwn(alike(design, own))}>Make it like the others</Button></div>}
  </div>
}
/** How many parts stand alone, and a way back for all of them. */
export function Standing({ design, onOwn }: { design: BayDesign; onOwn: (text: string) => void }) {
  const n = Object.keys(readOwn(design.own)).length
  return n ? <p className="fact">{n === 1 ? 'One part is' : `${n} parts are`} shaped by {n === 1 ? 'itself' : 'themselves'}. <Button onClick={() => onOwn('')}>Make all alike</Button></p> : null
}
