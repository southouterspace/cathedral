/**
 * When a church rings, and why. All of it is from Durandus, Rationale divinorum officiorum, Book I, chapter 4, in the
 * translation of Neale and Webb (1843), and uses.passages.json keeps the passage that each quotation came from.
 * What the parts of a belfry signify is in src/model/symbols.ts, under `bells`.
 */
export interface Use { title: string; text: string; quote: string; source: string; /** How many bells it takes. */ bells: number }
export const USES: Use[] = [
  { title: 'Blessed before they ring', text: 'A bell is consecrated for its work, so that its sound may strengthen faith and gather people in.', quote: 'such as hear them may flee for refuge to the bosom of our holy Mother the Church', source: 'Durandus, Rationale I.4.2', bells: 1 },
  { title: 'The hours of prayer', text: 'Once at Prime, three times each at Terce, Sext and None, many times at Vespers, and often in the night for Matins.', quote: 'At tierce they are rung three times', source: 'Durandus, Rationale I.4.9', bells: 1 },
  { title: 'For the dying', text: 'So that all who hear will pray for a soul at the hour of death. The number of strokes told them who it was.', quote: 'that the people hearing this may pray for him', source: 'Durandus, Rationale I.4.13', bells: 1 },
  { title: 'Mass and Vespers', text: 'Two bells on common days in the weeks before Easter.', quote: 'For a mass or for vespers only two bells be rung', source: 'Durandus, Rationale I.4.12', bells: 2 },
  { title: 'Sundays and feasts', text: 'All together and for longer, because a feast is a season of grace.', quote: 'on festivals which pertain to grace, the bells do sound more pressingly and are rung for a longer time', source: 'Durandus, Rationale I.4.12', bells: 3 },
  { title: 'Silence', text: 'No bell rings in the three days before Easter.', quote: 'for three days before Easter the bells be silent', source: 'Durandus, Rationale I.4.15', bells: 1 },
]
