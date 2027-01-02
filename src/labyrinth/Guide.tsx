import { Heading, Panel, Quote } from '../ui/kit'
import { MODELS } from './library'
import { Plan } from './Plan'

const SAWARD = 'J. Saward, Chartres FAQs, labyrinthos.net', EISENBERG = 'M. Eisenberg, Performing the Passion, Trans 13, 2009'
/** What a labyrinth in a church is, for someone who has never laid one. sources.md says where each line was read. */
export function Guide() {
  return <div className="maze-guide">
    <Panel title="What it is">
      <div className="told"><Plan z={MODELS[0].maze} label="The labyrinth of Chartres" /><div>
        <p>A church labyrinth has one way. It turns back many times, and it never forks, so no one can be lost in it. Whoever keeps walking comes to the middle.</p>
        <p>The rings lie inside each other. They are cut by axes, and the way turns where it meets one. In the great French churches there are eleven rings and four axes, so that the turns draw a cross.</p></div></div>
    </Panel>
    <Panel title="What the Church did with it">
      <Quote title="Easter at Auxerre" text="An ordinance of 1396 tells how the dean took a ball on Easter Monday and danced with the canons round the labyrinth, while they sang the sequence of Easter to the organ." quote="Victimae paschali laudes immolent Christiani" source={EISENBERG} />
      <Quote title="Christ in the depths" text="Commentaries on Ovid in the Middle Ages read Theseus as a figure of Christ. He goes in where death waits, overcomes it, and comes out alive." source={EISENBERG} />
      <Quote title="The Miserere" text="A drawing of the labyrinth of Chartres from about 1640 writes the words of Psalm 50 along the way. This is why they are read as you walk it here." quote="Have mercy on me, O God, according to thy great mercy." source={`Psalm 50:3, Douay-Rheims; ${SAWARD}`} />
    </Panel>
    <Panel title="What is not known">
      <p>No writer of the time says what the labyrinth of Chartres was for. The name “way to Jerusalem” is not found before the end of the 18th century. The name “lunations” for the cusps, and the idea that they count the moon, come from the 1970s.</p>
      <cite>{SAWARD}</cite>
    </Panel>
    <Panel title="How to make a good one">
      <Heading>Give the feet room</Heading><p>Chartres leaves 34 cm between its lines. Less than 28 cm is hard to keep to.</p>
      <Heading>Keep the prize for last</Heading><p>In the best of them the way soon comes near the middle, and is then led far out again. Ways that begin with the outermost ring and go steadily inwards have nothing to hide.</p>
      <Heading>Let it answer itself</Heading><p>At Chartres the way out turns just as the way in did. Variations can keep to this rule.</p>
      <Heading>Lay it where people can walk</Heading><p>It lies in the nave, between the west door and the crossing. At Chartres the chairs are cleared from it on Fridays for part of the year.</p>
    </Panel>
  </div>
}
