import { derive, type BayDesign } from '../model/params'
import { Facts, Hint } from '../ui/kit'
import { measures } from './stand'

const cm = (v: number) => `${Math.round(v * 100)} cm`
/** What the wave does to the wall and to its stones, under the sliders. */
export function WaveFacts({ design }: { design: BayDesign }) {
  const q = measures(design, derive(design)); if (!q) return null
  const { wave: w, stiff, out: lean } = q, side = (v: number) => (v ? `${cm(Math.abs(v))} ${v > 0 ? 'outwards' : 'inwards'}` : 'straight')
  return <>
    <Facts items={[['At the foot', side(w.foot.size)], ['At the top', side(w.top.size)], ['Stiffness, beside a straight wall', `${stiff[0].toFixed(1)}× foot, ${stiff[1].toFixed(1)}× top`], ['Wall at its thinnest', cm(q.thin)], lean > 0.005 && ['Twist in the face of a stone', `up to ${(q.twist * 1000).toFixed(1)} mm`]]} />
    <div className="fact">{w.bow ? 'The uprights bow, so they are no longer straight lines.' : lean > 0.005 ? 'Every upright is still a straight line.' : 'The wall stands plumb all along.'}<Hint about="how it is set out">{w.bow ? 'Straight cords no longer serve. The mason needs a curved template for the uprights, and every stone has a hollow or a belly of its own.' : lean > 0.005 ? 'The mason draws one curve on the ground and another on the scaffold, and stretches straight cords between them. The stones are laid to the cords. Builders call this a ruled surface.' : 'With the same wave at the foot and the top this is a serpentine wall, called crinkle-crankle in Suffolk.'} The wall stays straight beside each buttress, under the west towers, where a stair stands in the corner of an arm, and where a side chapel opens.</Hint></div>
  </>
}
