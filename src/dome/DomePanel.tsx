import { PIED, type BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { Facts, Hint } from '../ui/kit'
import { domeStands } from './stand'

const both = (v: number) => `${(v / PIED).toFixed(0)} pieds, ${v.toFixed(1)} m`
/** What the sliders come to, and how such a dome is raised, for someone who has never built one. */
export function DomeFacts({ design }: { design: BayDesign }) {
  const l = lay(design), D = l.dome; if (!D) return <div className="fact">A dome takes the place of the vault and the flèche over the crossing.<Hint about="domes">High Gothic builders in the north raised towers full of light here, as at Coutances. The great masonry domes stand in Constantinople, Florence and Rome. Choose one above to begin from, then shape every part of it.</Hint></div>
  const s = domeStands(design, D, l), dark = D.shelf - D.ring
  return <>
    <Facts items={[['Width inside', both(D.R * 2)], ['Height under the top', both(D.crown)], ['Top of the cross', both(D.top)], ['Shell against its half width', `1 : ${(D.R / D.shell).toFixed(0)}`], ['Weight on the great piers', `${(s.weight / 9810).toFixed(0)} tonnes`]]} />
    <div className="fact">{D.crown / (D.R * 2) > 4 ? 'From the floor it is seen as a small ring of light, far up.' : 'From the floor the whole curve is in view.'}<Hint about="how it stands">
      Four great arches carry it. Triangles of stone between them, called pendentives, turn the square into a ring. Above the ring is a dark storey of {both(dark)}, because the roofs of the arms lean against it. Then comes the drum, whose windows light the church, and then the shell. A shell pushes outwards at its foot, as an arch does. A thick or heavy drum and a hidden chain hold it. A pointed curve pushes less than a round one.</Hint></div>
  </>
}
