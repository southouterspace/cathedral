import type { Paint } from '../view/statueMaterials'

/** What a figure carries and why. Every source was looked up before it was written down; `note` says where the image is custom rather than text. */
export interface Attribute { what: string; meaning: string; source: string; note?: string }
export type StatuePlace = 'jamb' | 'trumeau' | 'rood' | 'altar'
export interface Statue { id: string; name: string; feast?: string; place: StatuePlace; attributes: Attribute[]; paint: Paint }

const gospel: Attribute = { what: 'Book', meaning: 'The Gospel the Apostles were sent to preach to every creature.', source: 'Mark 16:15' }
const grey = '#a9a294', white = '#d9d4c8', brown = '#5a3a22', dark = '#33241a', fair = '#a8763e'

export const STATUES: Statue[] = [
  { id: 'peter', name: 'Saint Peter', feast: '29 June', place: 'jamb', paint: { tunic: '#2f5488', mantle: '#c08a35', hair: grey }, attributes: [
    { what: 'Two keys, gold and silver', meaning: '“I will give to thee the keys of the kingdom of heaven.”', source: 'Matthew 16:19', note: 'The text gives no number or metal. Two keys, for binding and for loosing, are custom.' }, gospel] },
  { id: 'paul', name: 'Saint Paul', feast: '29 June', place: 'jamb', paint: { tunic: '#3f6b45', mantle: '#9b2f25', hair: dark }, attributes: [
    { what: 'Sword', meaning: '“The sword of the Spirit, which is the word of God”, and the sword that beheaded him in Rome.', source: 'Ephesians 6:17; Tertullian, Prescription against Heretics 36' },
    { what: 'Bald head', meaning: '“A man small in size, bald-headed.”', source: 'Acts of Paul and Thecla', note: 'An early apocryphal account, not Scripture.' }, gospel] },
  { id: 'andrew', name: 'Saint Andrew', feast: '30 November', place: 'jamb', paint: { tunic: '#7c3a2c', mantle: '#4a6a4c', hair: grey }, attributes: [
    { what: 'Diagonal cross', meaning: 'The cross he praised before the judge Aegeas and died upon.', source: 'Golden Legend, Saint Andrew', note: 'The text does not say what shape it was. The X is later custom.' }, gospel] },
  { id: 'james', name: 'Saint James the Greater', feast: '25 July', place: 'jamb', paint: { tunic: '#6a4a7a', mantle: '#8a6a3c', hair: brown }, attributes: [
    { what: 'Staff, satchel and scallop shell', meaning: 'The dress of the pilgrims who walk to his tomb at Compostela.', source: 'Golden Legend, Saint James the Greater', note: 'The text tells of the pilgrims and of his staff. The shell is their custom.' }, gospel] },
  { id: 'john', name: 'Saint John the Evangelist', feast: '27 December', place: 'jamb', paint: { tunic: '#3f6b45', mantle: '#a8322a', hair: fair }, attributes: [
    { what: 'Cup with a serpent', meaning: '“He drank venom without hurt or peril.”', source: 'Isidore, quoted in the Golden Legend, Saint John the Evangelist' },
    { what: 'Book', meaning: '“What thou seest, write in a book.”', source: 'Apocalypse 1:11' },
    { what: 'Young and beardless', meaning: 'The youngest of the Twelve.', source: 'Tradition', note: 'Scripture does not give his age.' }] },
  { id: 'thomas', name: 'Saint Thomas', feast: '21 December in the older calendar, 3 July in the present one', place: 'jamb', paint: { tunic: '#a8572c', mantle: '#35557a', hair: brown }, attributes: [
    { what: 'Builder’s square', meaning: 'A carpenter sent to India, where the king asked him for a palace.', source: 'Acts of Thomas', note: 'An early apocryphal account, not Scripture.' }, gospel] },
  { id: 'bartholomew', name: 'Saint Bartholomew', feast: '24 August', place: 'jamb', paint: { tunic: '#cfc7b4', mantle: '#d8d0bf', hair: dark }, attributes: [
    { what: 'Flaying knife', meaning: 'He was “flayed quick” in Armenia.', source: 'Golden Legend, Saint Bartholomew', note: 'The same chapter says other books give other deaths.' },
    { what: 'White tunic and cloak', meaning: '“He is clad in a white coat, and a white mantle.”', source: 'Golden Legend, Saint Bartholomew' }, gospel] },
  { id: 'matthew', name: 'Saint Matthew', feast: '21 September', place: 'jamb', paint: { tunic: '#35557a', mantle: '#8c4f2a', hair: grey }, attributes: [
    { what: 'Book and pen', meaning: 'The tax collector who rose from the custom house and wrote the first Gospel.', source: 'Matthew 9:9; Golden Legend, Saint Matthew' }] },
  { id: 'philip', name: 'Saint Philip', feast: '1 May in the older calendar, 3 May in the present one', place: 'jamb', paint: { tunic: '#8a6a3c', mantle: '#3f6b45', hair: brown }, attributes: [
    { what: 'Staff topped with a cross', meaning: 'He set up the cross in place of the idol, and was fastened to a cross “like unto his master”.', source: 'Golden Legend, Saint Philip' }, gospel] },
  { id: 'james-less', name: 'Saint James the Less', feast: '1 May in the older calendar, 3 May in the present one', place: 'jamb', paint: { tunic: '#6f7a86', mantle: '#7c3a2c', hair: grey }, attributes: [
    { what: 'Fuller’s club', meaning: 'A fuller “took the club with which he beat out clothes and struck the just man on the head”.', source: 'Hegesippus in Eusebius, Church History II.23' }, gospel] },
  { id: 'simon', name: 'Saint Simon', feast: '28 October', place: 'jamb', paint: { tunic: '#7a6a3a', mantle: '#5a3f6a', hair: grey }, attributes: [
    { what: 'Saw', meaning: 'The instrument of his martyrdom in later Western custom.', source: 'Tradition', note: 'The Golden Legend does not mention a saw. It reports a cross.' }, gospel] },
  { id: 'jude', name: 'Saint Jude Thaddeus', feast: '28 October', place: 'jamb', paint: { tunic: '#4f7a78', mantle: '#a87a34', hair: brown }, attributes: [
    { what: 'Letter', meaning: 'His own Epistle, “to them that are beloved in God the Father”.', source: 'Jude 1:1' },
    { what: 'Club', meaning: 'The instrument of his martyrdom in later Western custom.', source: 'Tradition', note: 'We found no early text for the club.' }] },

  { id: 'baptist', name: 'Saint John the Baptist', feast: '24 June', place: 'jamb', paint: { mantle: '#7a3f2c', wood: '#7a5636', hair: dark }, attributes: [
    { what: 'Garment of camel’s hair and leather belt', meaning: '“John had his garment of camels’ hair, and a leathern girdle about his loins.”', source: 'Matthew 3:4' },
    { what: 'Lamb on a disc, and a pointing hand', meaning: '“Behold the Lamb of God, behold him who taketh away the sin of the world.”', source: 'John 1:29' }] },
  { id: 'moses', name: 'Moses', place: 'jamb', paint: { tunic: '#8c4f2a', mantle: '#35557a', hair: white }, attributes: [
    { what: 'Two tablets', meaning: '“Two stone tables of testimony, written with the finger of God.”', source: 'Exodus 31:18' },
    { what: 'Serpent on a staff', meaning: 'The brazen serpent, set up so that whoever looked on it should live. Christ made it a sign of his cross.', source: 'Numbers 21:8–9; John 3:14' },
    { what: 'Horns', meaning: '“His face was horned from the conversation of the Lord.”', source: 'Exodus 34:29', note: 'The Vulgate’s word for the shining of his face.' }] },
  { id: 'david', name: 'King David', place: 'jamb', paint: { tunic: '#35557a', mantle: '#8f2a34', hair: brown }, attributes: [
    { what: 'Harp', meaning: '“David took his harp, and played with his hand, and Saul was refreshed.”', source: '1 Kings 16:23, called 1 Samuel in other Bibles' },
    { what: 'Crown', meaning: 'Anointed king over Israel at Hebron.', source: '2 Kings 5:3, called 2 Samuel in other Bibles' }] },
  { id: 'isaiah', name: 'Isaiah', place: 'jamb', paint: { tunic: '#5a3f6a', mantle: '#4a6a4c', hair: white }, attributes: [
    { what: 'Open scroll', meaning: 'His prophecy: “Behold a virgin shall conceive, and bear a son, and his name shall be called Emmanuel.”', source: 'Isaias 7:14' }] },

  { id: 'christ', name: 'Christ teaching', place: 'trumeau', paint: { tunic: '#8f2a34', mantle: '#2f5488', hair: brown }, attributes: [
    { what: 'Right hand raised, left hand on the book', meaning: '“You call me Master, and Lord; and you say well, for so I am.”', source: 'John 13:13' },
    { what: 'Cross in the halo', meaning: 'Worn by the persons of the Trinity alone.', source: 'Tradition' }] },
  { id: 'our-lady', name: 'Our Lady with the Child', place: 'trumeau', paint: { tunic: '#9b2f25', mantle: '#2f5488', hair: fair }, attributes: [
    { what: 'The Child, blessing and holding the world', meaning: '“Whence is this to me, that the mother of my Lord should come to me?”', source: 'Luke 1:43' },
    { what: 'Crown', meaning: '“On her head a crown of twelve stars.”', source: 'Apocalypse 12:1' },
    { what: 'Flowering sceptre', meaning: 'The branch of Jesse in flower.', source: 'Isaias 11:1' }] },

  { id: 'mary-sorrows', name: 'Our Lady at the Cross', place: 'rood', paint: { tunic: '#6a4a5a', mantle: '#27426e' }, attributes: [
    { what: 'Hands joined, head bowed', meaning: '“Now there stood by the cross of Jesus, his mother.” Simeon had told her: “Thy own soul a sword shall pierce.”', source: 'John 19:25; Luke 2:35' }] },
  { id: 'john-sorrows', name: 'Saint John at the Cross', place: 'rood', paint: { tunic: '#3f6b45', mantle: '#a8322a', hair: fair }, attributes: [
    { what: 'Hand raised to his cheek', meaning: 'The disciple who stood by the cross and heard, “Behold thy mother.”', source: 'John 19:26–27', note: 'The gesture is custom.' },
    { what: 'Book', meaning: 'The Gospel he would write of what he saw.', source: 'John 19:35' }] },

  { id: 'stephen', name: 'Saint Stephen', feast: '26 December', place: 'altar', paint: { red: '#9b2f25', hair: brown, tunic: '#4a6a3c' }, attributes: [
    { what: 'Dalmatic', meaning: 'One of the seven on whom the Apostles laid their hands, the first deacons.', source: 'Acts 6:5–6' },
    { what: 'Stones', meaning: '“They stoned Stephen, invoking, and saying: Lord Jesus, receive my spirit.”', source: 'Acts 7:58' },
    { what: 'Palm', meaning: 'The martyrs stand before the Lamb with “palms in their hands”.', source: 'Apocalypse 7:9' }] },
  { id: 'catherine', name: 'Saint Catherine of Alexandria', feast: '25 November', place: 'altar', paint: { tunic: '#3f6b45', mantle: '#9b2f25', hair: fair }, attributes: [
    { what: 'Bladed wheel', meaning: 'Wheels “environed with sharp razors”, which broke when she prayed.', source: 'Golden Legend, Saint Catherine' },
    { what: 'Sword', meaning: 'She was beheaded.', source: 'Golden Legend, Saint Catherine' },
    { what: 'Crown and book', meaning: 'A king’s daughter, taught in the liberal arts.', source: 'Golden Legend, Saint Catherine' }] },
  { id: 'nicholas', name: 'Saint Nicholas', feast: '6 December', place: 'altar', paint: { red: '#8f2a34', hair: white }, attributes: [
    { what: 'Mitre, crozier and pallium', meaning: 'Bishop of Myra.', source: 'Golden Legend, Saint Nicholas' },
    { what: 'Three gold balls', meaning: 'The gold he threw by night into a poor man’s house, so that his three daughters could marry.', source: 'Golden Legend, Saint Nicholas' }] },
  { id: 'francis', name: 'Saint Francis of Assisi', feast: '4 October', place: 'altar', paint: { wood: '#6b5238', hair: dark, leather: '#4a2f1c' }, attributes: [
    { what: 'Wounds in hands and feet', meaning: 'A crucified seraph printed them in him. “I bear the marks of the Lord Jesus in my body.”', source: 'Golden Legend, Saint Francis; Galatians 6:17' },
    { what: 'Rope belt', meaning: 'He “took a cord for his girdle”.', source: 'Golden Legend, Saint Francis', note: 'Its three knots, for poverty, chastity and obedience, are the custom of his friars.' },
    { what: 'Crucifix', meaning: '“God forbid that I should glory, save in the cross of our Lord Jesus Christ.”', source: 'Galatians 6:14' }] },
]

/** Height with the plinth, in metres, before any scaling. A few carried things rise higher. */
export const STATUE_HEIGHT = 2.2
export const statuesFor = (place: StatuePlace) => STATUES.filter(s => s.place === place)
