import type { BayDesign } from './params'

/** Suggestions only. Every source here was looked up before it was written down. */
export interface Meaning { key: keyof BayDesign; value: number; title: string; text: string; source: string }

const twelve = { value: 12, title: 'Twelve, the Apostles', text: 'The wall of the heavenly city has twelve foundations, and in them the names of the twelve Apostles. Abbot Suger raised his choir on twelve columns for the same reason.', source: 'Apocalypse 21:14; Suger, De consecratione' }
const eight = { value: 8, title: 'Eight, the day of Resurrection', text: 'The Lord’s day as “an eighth and eternal day, consecrated by the resurrection of Christ”.', source: 'Augustine, City of God XXII.30' }
const six = { value: 6, title: 'Six, the perfection of creation', text: 'God finished his works in six days, “because the perfection of the works was signified by the number six”.', source: 'Augustine, City of God XI.30' }
const four = { value: 4, title: 'Four, the Gospels', text: 'The Church is spread through four zones of the world, so “it is fitting that she should have four pillars”.', source: 'Irenaeus, Against Heresies III.11.8' }
const three = { value: 3, title: 'Three, the Holy Trinity', text: 'Baptism “in the name of the Father, and of the Son, and of the Holy Ghost”.', source: 'Matthew 28:19' }
const seven = { value: 7, title: 'Seven, the gifts of the Holy Ghost', text: 'The spirit of the Lord that rests upon the branch of Jesse.', source: 'Isaias 11:2–3' }

export const MEANINGS: Meaning[] = [
  { key: 'pierShafts', ...four }, { key: 'pierShafts', ...eight }, { key: 'pierShafts', ...twelve },
  { key: 'triforiumArches', ...three }, { key: 'triforiumArches', ...four }, { key: 'triforiumArches', ...six }, { key: 'triforiumArches', ...seven },
  { key: 'lights', ...three }, { key: 'lights', ...four },
  { key: 'foils', ...three }, { key: 'foils', ...four }, { key: 'foils', ...six }, { key: 'foils', ...eight }, { key: 'foils', ...twelve },
  { key: 'mouldings', ...three },
  { key: 'vaultHeight', value: 144, title: 'One hundred and forty-four', text: 'The measure of the wall of the heavenly Jerusalem, given there in cubits. Here it would be feet.', source: 'Apocalypse 21:17' },
]

export const PART_READINGS: Partial<Record<string, { text: string; source: string }>> = {
  pier: { text: '“The piers of the church are bishops and doctors: who specially sustain the Church of God by their doctrine.”', source: 'Durandus, Rationale I.27' },
  window: { text: '“The glass windows in a church are Holy Scriptures, which expel the wind and the rain, that is all things hurtful, but transmit the light of the true Sun.”', source: 'Durandus, Rationale I' },
}
