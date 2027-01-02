import { STORY } from '../model/story'
import { ICON_IDS, paintIcon, type IconContext, type IconId } from './iconArt'

export type { IconContext, IconId } from './iconArt'
export type IconGroup = 'christ' | 'spirit' | 'evangelists' | 'church' | 'mary' | 'passion' | 'apostles' | 'figures' | 'old' | 'new'

/** One stained-glass medallion. `paint` draws it centred on 0,0 in radius r; it needs no DOM, so it runs in a worker. */
export interface Icon { id: IconId; group: IconGroup; title: string; meaning: string; source: string; paint(ctx: IconContext, r: number, /** How thick its lead is beside the usual. */ came?: number): void }

export const ICON_GROUPS: Record<IconGroup, string> = {
  christ: 'Signs of Christ', spirit: 'The Father and the Holy Ghost', evangelists: 'The four Evangelists', church: 'The Church',
  mary: 'Our Lady', passion: 'The Passion', apostles: 'The Apostles', figures: 'Figures and scenes', old: 'The Old Testament', new: 'The life of Christ',
}

/*
 * Every source was read before it was written down. Scripture is quoted from the Catholic Public Domain Version and named as
 * the Douay Bible names it, Psalms in the Vulgate numbering. Durandus is quoted from Neale and Webb's translation of Rationale I.
 * Where an attribute rests on custom or legend, and not on the text cited, the meaning says so.
 * The scenes of salvation history are not here: they take their words from model/story.ts.
 */
type Text = [group: IconGroup, title: string, meaning: string, source: string]
const TEXT: Partial<Record<IconId, Text>> = {
  'chi-rho': ['christ', 'Chi-Rho', 'Chi and rho, the first two letters of “Christ” in Greek. Peter’s confession in two strokes: “You are the Christ, the Son of the living God.”', 'Matthew 16:16'],
  'alpha-omega': ['christ', 'Alpha and Omega', 'The first and last Greek letters: “I am the Alpha and the Omega, the First and the Last, the Beginning and the End.”', 'Apocalypse 22:13'],
  lamb: ['christ', 'Lamb of God', '“Because John Baptist pointed to Him, saying, ‘Behold the Lamb of God,’ therefore some represented Christ under the form of a lamb.” He stands though slain, with the banner of the cross.', 'John 1:29; Apocalypse 5:6; Durandus, Rationale I.3.6'],
  pelican: ['christ', 'Pelican in her piety', 'The Psalmist says, “I have become like a pelican in solitude.” An old story has the bird feed her young with her own blood, and Christians saw in it him who says, “Whoever eats my flesh and drinks my blood has eternal life.”', 'Psalm 101:7; John 6:55'],
  'lion-judah': ['christ', 'Lion of Juda', '“Behold, the lion from the tribe of Judah, the root of David, has prevailed to open the book and to break its seven seals.”', 'Apocalypse 5:5'],
  vine: ['christ', 'The true vine', '“I am the vine; you are the branches. Whoever abides in me, and I in him, bears much fruit.”', 'John 15:5'],
  chalice: ['christ', 'Chalice and Host', '“For whenever you eat this bread and drink this cup, you proclaim the death of the Lord, until he returns.”', '1 Corinthians 11:26'],
  dove: ['spirit', 'Dove of the Holy Ghost', 'At the baptism of Jesus “the Holy Spirit, in a corporal appearance like a dove, descended upon him”.', 'Luke 3:22'],
  'hand-of-god': ['spirit', 'Hand of God', 'The Father, whom no one has seen, is shown by a hand from the cloud. “The souls of the just are in the hand of God.”', 'Wisdom 3:1; John 1:18'],
  'seven-lamps': ['spirit', 'Seven lamps', '“Seven burning lamps before the throne, which are the seven spirits of God.” Durandus: “If the seven lamps be added, the gifts of the Holy Spirit are represented.”', 'Apocalypse 4:5; Durandus, Rationale I.3.8'],
  matthew: ['evangelists', 'Saint Matthew, the man', '“Matthew hath the figure of a man.” His Gospel opens with the human lineage of Christ.', 'Matthew 1:1; Apocalypse 4:7; Durandus, Rationale I.3.9'],
  mark: ['evangelists', 'Saint Mark, the lion', 'The lion “roareth in the desert”, and this Gospel begins with “the voice of one crying out in the desert”.', 'Mark 1:3; Apocalypse 4:7; Durandus, Rationale I.3.9 and VII.44'],
  luke: ['evangelists', 'Saint Luke, the ox', '“Luke is the ox: because he beginneth from Zachary the priest, and treateth more specially of the Passion and Sacrifice of Christ: now the ox is an animal fitted for sacrifice.”', 'Luke 1:5; Apocalypse 4:7; Durandus, Rationale I.3.9'],
  john: ['evangelists', 'Saint John, the eagle', '“John hath the figure of the eagle: because, soaring to the utmost height, he saith, ‘In the beginning was the word.’”', 'John 1:1; Apocalypse 4:7; Durandus, Rationale I.3.9'],
  keys: ['church', 'Keys of Saint Peter', '“And I will give you the keys of the kingdom of heaven.” One key binds and the other looses.', 'Matthew 16:19'],
  ark: ['church', 'Noe’s ark', 'Eight souls “were saved by water” in the ark, and “now you also are saved, in a similar manner, by baptism”. The dove returns with the olive branch.', '1 Peter 3:20–21; Genesis 8:11'],
  'star-of-jacob': ['mary', 'Star of Jacob', 'Balaam foretold it: “A star shall rise out of Jacob.” Durandus sees it in the new star that appeared to the wise men, who found the child with Mary his mother.', 'Numbers 24:17; Matthew 2:2, 11; Durandus, Rationale I.3.27'],
  lily: ['mary', 'Lily', '“Like a lily among the thorns, so is my loved one among the daughters.” Set here for Our Lady; Durandus says that painted lilies “denote chastity”.', 'Canticle 2:2; Durandus, Rationale I.3.15'],
  garden: ['mary', 'The enclosed garden', '“An enclosed garden is my sister, my spouse: an enclosed garden, a sealed fountain.” Set here for the virginity of Our Lady.', 'Canticle 4:12'],
  'twelve-stars': ['mary', 'Crown of twelve stars', '“A great sign appeared in heaven: a woman clothed with the sun, and the moon was under her feet, and on her head was a crown of twelve stars.”', 'Apocalypse 12:1'],
  maria: ['mary', 'Our Lady, called blessed', 'Mary, crowned, lifts her hands in praise. “For behold, from this time, all generations shall call me blessed.”', 'Luke 1:48'],
  thorns: ['passion', 'Crown of thorns', '“And the soldiers, plaiting a crown of thorns, imposed it on his head.” Durandus calls it “the crown of misery”, before the crown of glory. An angel carries it here.', 'John 19:2; Durandus, Rationale I.3.19'],
  scourges: ['passion', 'Pillar and scourges', '“Pilate then took Jesus into custody and scourged him.” The pillar is the painters’ addition, and an angel carries it. “And by his wounds, we are healed.”', 'John 19:1; Isaias 53:5'],
  nails: ['passion', 'The nails', '“Unless I will see in his hands the mark of the nails”, said Thomas. The Gospel gives no number; three is an artists’ custom.', 'John 20:25'],
  'lance-sponge': ['passion', 'Lance and sponge', 'The sponge full of vinegar was held to his mouth, and “one of the soldiers opened his side with a lance, and immediately there went out blood and water”.', 'John 19:29, 34'],
  andrew: ['apostles', 'Saint Andrew', 'A fisherman called to be a fisher of men. The slanting cross that bears his name is the custom of painters, who show martyrs “with the instruments of their torture”.', 'Matthew 4:18–19; Durandus, Rationale I.3.14'],
  'james-great': ['apostles', 'Saint James the Great', 'Son of Zebedee, killed by Herod “with the sword”. The shell and staff are those of the pilgrims to his shrine at Compostela.', 'Acts 12:2; Matthew 4:21'],
  'john-apostle': ['apostles', 'Saint John the Apostle', '“From my chalice, indeed, you shall drink.” The serpent is the poison that a later legend says he drank unhurt, as the Lord had promised: “if they drink anything deadly, it will not harm them”.', 'Matthew 20:23; Mark 16:18'],
  philip: ['apostles', 'Saint Philip', 'The Lord asked him, “From where should we buy bread, so that these may eat?” Five barley loaves fed them all.', 'John 6:5–9'],
  bartholomew: ['apostles', 'Saint Bartholomew', 'One of the Twelve. The knife recalls the tradition that he was flayed; martyrs are painted “with the instruments of their torture”.', 'Matthew 10:3; Durandus, Rationale I.3.14'],
  thomas: ['apostles', 'Saint Thomas', 'He doubted, and then confessed: “My Lord and my God.” By tradition he was a builder, so the square, and died by the spear.', 'John 20:28; Durandus, Rationale I.3.14'],
  'matthew-apostle': ['apostles', 'Saint Matthew the Apostle', 'The tax collector’s purse. “He said to him, ‘Follow me.’ And rising up, he followed him.”', 'Matthew 9:9'],
  'james-less': ['apostles', 'Saint James the Less', 'He carries a book because he wrote, as Durandus says of Paul, Peter, James and Jude. The fuller’s club is the weapon by which tradition says he died.', 'James 1:1; Durandus, Rationale I.3.11 and I.3.14'],
  simon: ['apostles', 'Saint Simon', '“Simon who is called the Zealot.” The saw, for his martyrdom, is the custom of painters.', 'Luke 6:15; Durandus, Rationale I.3.14'],
  jude: ['apostles', 'Saint Jude', 'His book is his letter, which begs us “to contend earnestly for the faith that was handed down once to the saints”. The halberd is the custom of painters for his martyrdom.', 'Jude 1:3; Durandus, Rationale I.3.11 and I.3.14'],
  matthias: ['apostles', 'Saint Matthias', '“The lot fell upon Matthias. And he was numbered with the eleven Apostles.” The axe is the custom of painters for his martyrdom.', 'Acts 1:26; Durandus, Rationale I.3.14'],
  paul: ['apostles', 'Saint Paul', '“Paul with a book and a sword: with a book, as a doctor, or with reference to his conversion: with a sword as a soldier.”', 'Durandus, Rationale I.3.16'],
  majesty: ['figures', 'Christ in majesty', '“There was One sitting upon the throne.” Durandus: “when on a state or lofty throne, we be taught His present power”.', 'Apocalypse 4:2; Durandus, Rationale I.3.7'],
  crucifixion: ['figures', 'The Crucifixion', 'Mary and the beloved disciple stand by the cross. “Woman, behold your son.” “Behold your mother.”', 'John 19:26–27'],
  'virgin-child': ['figures', 'Virgin and Child', '“Behold, a virgin will conceive, and she will give birth to a son, and his name will be called Immanuel.” Durandus names Christ on the bosom of his Mother among the three common images of him.', 'Isaias 7:14; Durandus, Rationale I.3.6'],
  annunciation: ['figures', 'The Annunciation', '“Hail, full of grace. The Lord is with you.” And Mary said, “Let it be done to me according to your word.”', 'Luke 1:28, 38'],
  jesse: ['figures', 'Tree of Jesse', '“And a rod will go forth from the root of Jesse, and a flower will ascend from his root.” Durandus reads it plainly: the Virgin Mary shall be born of the family of David, who was the son of Jesse.', 'Isaias 11:1; Durandus, Rationale, Proeme 10'],
  michael: ['figures', 'Saint Michael', '“Michael and his Angels were battling with the dragon.” Durandus says that he is shown trampling it.', 'Apocalypse 12:7; Durandus, Rationale I.3.8'],
  'censing-angel': ['figures', 'Angel with a censer', '“And the smoke of the incense of the prayers of the saints ascended, in the presence of God, from the hand of the Angel.”', 'Apocalypse 8:3–4'],
}

const SCENES = new Map(STORY.flatMap(p => ([['old', p.type], ['new', p.fulfilment]] as const).map(([group, s]): [string, Text] => [s.scene, [group, s.title, s.quote ? `${s.text} “${s.quote}”` : s.text, s.source]])))

export const ICONS: readonly Icon[] = ICON_IDS.map(id => {
  const [group, title, meaning, source] = TEXT[id] ?? SCENES.get(id)!
  return { id, group, title, meaning, source, paint: (ctx, r, came) => paintIcon(ctx, id, r, came) }
})

const BY_ID = new Map<string, Icon>(ICONS.map(i => [i.id, i]))
/** Undefined for an id that a saved design names and this version does not have. */
export const iconById = (id: string) => BY_ID.get(id)
