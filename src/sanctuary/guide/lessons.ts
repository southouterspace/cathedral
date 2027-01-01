import type { CoursePage } from '../../guide/Course'
import type { SanctuaryDesign } from '../design'
import type { Lit } from '../Drawing'

/** A page to learn from, with the part of the altar it speaks of, and what the picture changes to make the point. */
export interface Lesson extends CoursePage { lit?: Lit; plan?: true; show?: Partial<SanctuaryDesign> }
const DURANDUS = 'https://www.gutenberg.org/ebooks/43319', CE = (id: string) => `https://www.newadvent.org/cathen/${id}.htm`
export const MISSAL = 'https://www.usccb.org/prayer-and-worship/the-mass/general-instruction-of-the-roman-missal/girm-chapter-5'

export const LESSONS: Lesson[] = [
  { id: 'why', name: 'What it is for', title: 'Everything leads here', line: 'The church is built for the altar, and the altar for the one offering of Christ.',
    source: { quote: 'For as often as you shall eat this bread, and drink the chalice, you shall shew the death of the Lord, until he come.', text: '1 Corinthians 11:26', url: 'https://www.drbo.org/chapter/53011.htm' },
    more: ['At Mass the sacrifice of the Cross is made present, and the Lord feeds his people from one table. So the altar is both a place of sacrifice and a table.', 'Judge every choice by this: does it help people to see that, and to adore?'] },
  { id: 'table', name: 'The table', title: 'The altar is Christ', line: 'One stone on top, firmly fixed, free on every side.', lit: 'altar',
    source: { quote: 'it signifieth Christ, without whom no gift is offered acceptable to the Father', text: 'Durandus, Rationale I.2.4', url: DURANDUS },
    more: ['A high altar is consecrated by walking round it, so leave a way behind it.', 'About a metre high suits a man who stands. Old rules give no set width. Chartres was very wide, and two and a half to three and a half metres is usual here.', 'White linen covers it. Durandus reads the linen as the flesh of the Saviour.'] },
  { id: 'steps', name: 'The steps', title: 'We go up to God', line: 'Three, five or seven. The top one is deep enough to kneel on.', lit: 'steps',
    source: { quote: 'By these steps the ascent of virtues is sufficiently made manifest, by which we go up to the altar, that is, to Christ', text: 'Durandus, Rationale I.2.15', url: DURANDUS },
    more: ['Steps also let the far end of the nave see. Each one lifts the table by about 16 cm.', 'The Catholic Encyclopedia asks for a top step about 1.07 m deep, and steps about 30 cm broad and 15 cm high. Gentle steps are safer for a priest who carries the chalice.'] },
  { id: 'cross', name: 'Cross and candles', title: 'The Cross stands in the middle', line: 'With a light on either side of it.', lit: 'cross',
    source: { quote: 'Between the two candlesticks the cross is placed on the altar: because Christ standeth in the church, the Mediator between two peoples.', text: 'Durandus, Rationale I.3.31', url: DURANDUS },
    more: ['Two candles were enough in the thirteenth century. Six became the custom for a solemn Mass later on.', 'For Durandus the two lights are the joy of Jews and Gentiles at the birth of Christ.', 'Today’s Missal still asks for a cross with the figure of Christ crucified, on the altar or near it, where the people can see it.'] },
  { id: 'veil', name: 'Veils and canopies', title: 'What is holy is veiled', line: 'Curtains, or a roof on pillars, set the altar apart.', lit: 'over',
    source: { quote: 'on Holy Saturday all the curtains are taken away, because on the Passion of the Lord the veil of the temple was rent', text: 'Durandus, Rationale I.3.36', url: DURANDUS },
    more: ['In Rome a canopy of stone stood over the altar. In France it went out of use by the middle of the thirteenth century, and curtains on copper columns took its place, with an angel on each.', 'A high altarpiece behind the altar hides the apse and its windows. That is why many great French altars had none.'] },
  { id: 'sacrament', name: 'The Sacrament', title: 'He stays with his people', line: 'The Eucharist is kept for the sick and for adoration, with a lamp always burning.', lit: 'sacrament',
    source: { quote: 'that a lamp may burn always', text: 'Exodus 27:20, of the lamp in the tabernacle', url: 'https://www.drbo.org/chapter/02027.htm' },
    more: ['In the High Gothic it hung above the altar in a small vessel of gold, often a dove, under a veil.', 'Later it was kept in tall towers of stone at the north side, and from the sixteenth century in a tabernacle on the altar itself.', 'The lamp hangs clear of the steps, where no oil can fall on anyone.'] },
  { id: 'relics', name: 'The saints', title: 'The martyrs lie beneath', line: 'An altar is consecrated over the relics of those who died for Christ.', lit: 'relics',
    source: { quote: 'I saw under the altar the souls of them that were slain for the word of God', text: 'Apocalypse 6:9', url: 'https://www.drbo.org/chapter/73006.htm' },
    more: ['They can be sealed in the stone, seen under the table, or raised in a golden shrine behind it, as at Paris.', 'Pilgrims came round the apse to them. That is one use of the walk behind the choir.'] },
  { id: 'word', name: 'The Word', title: 'God speaks before he feeds', line: 'The Gospel is read from a raised place at the north side.', lit: 'word', show: { ambo: 'one', forward: 2 },
    source: { quote: 'the life of the perfect', text: 'Durandus on the pulpit, Rationale I.1.33', url: DURANDUS },
    more: ['Facing the altar, the left is the side of the Gospel, and the right that of the Epistle.', 'Great stone ambos were at their height in the twelfth century. Today’s Missal asks for one fixed place for the Word, and that it be dignified.', 'The eagle that carries the book is the sign of Saint John.'] },
  { id: 'room', name: 'Room to serve', title: 'Leave floor for the ministers', line: 'Two metres or more before the steps, clear of seats and candles.', plan: true,
    source: { text: 'Catholic Encyclopedia, “Altar Steps”', url: CE('01356f') },
    more: ['Priest, deacon and subdeacon stand in a line there, turn, kneel, and go up. Others carry the candles, the incense and the book.', 'On the south side stand the three seats, a small table for the bread and wine, and the basin whose water runs into the ground.', 'The two metres are our own measure, not a rule.'] },
]
/** What the questions of the second half lean on. */
export const SOURCES = { colour: { text: 'Catholic Encyclopedia, “Liturgical Colours”', url: CE('04134a') }, over: { text: 'Viollet-le-Duc, “Autel”', url: 'https://fr.wikisource.org/wiki/Dictionnaire_raisonn%C3%A9_de_l%E2%80%99architecture_fran%C3%A7aise_du_XIe_au_XVIe_si%C3%A8cle/Autel' }, kept: { text: 'Catholic Encyclopedia, “Altar Lamp”', url: CE('01354b') }, missal: { text: 'General Instruction of the Roman Missal, chapter V', url: MISSAL } }
export const WORDS: [string, string][] = [
  ['Altarpiece', 'A painted or carved picture that stands behind an altar.'], ['Ambo', 'A raised place from which Scripture is read.'], ['Ciborium', 'A roof on four pillars over an altar. Also the covered cup that holds the Hosts.'], ['Credence', 'The side table for the bread, wine and water.'], ['Crozier', 'A bishop’s staff with a curled head. A large one could hold the hanging pyx.'],
  ['Dossal', 'A cloth that hangs behind an altar.'], ['Epistle side', 'The south side, at the right as you face the altar.'], ['Frontal', 'The cloth or plate that covers the front of an altar.'], ['Gospel side', 'The north side, at the left as you face the altar.'], ['High altar', 'The chief altar of a church.'],
  ['Mensa', 'Latin for table: the one stone on top of an altar.'], ['Piscina', 'A basin whose water runs into the ground, for what has touched holy things.'], ['Predella', 'The top step, where the priest stands. Also the painted base of an altarpiece.'], ['Pyx', 'The small vessel in which the Eucharist is kept.'], ['Relics', 'What remains of the bodies of saints, or things that touched them.'], ['Retable', 'A low carved or gilded panel at the back of an altar.'],
  ['Sanctuary', 'The part of the church round the altar.'], ['Sanctuary lamp', 'The light that burns always before the Sacrament.'], ['Sedilia', 'Three seats for the priest, deacon and subdeacon.'], ['Tabernacle', 'The locked chest in which the Eucharist is kept.'],
]
