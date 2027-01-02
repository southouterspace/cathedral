import { MATERIALS, type MaterialId } from '../structure/materials'
import { canMix, shareOf, type Dresses } from './dress'

/** The places in a church that may each have a stone of their own. */
export const PLACES = { wall: 'Walls', pier: 'Piers', shaft: 'Shafts', carving: 'Capitals and bases', arch: 'Arches and ribs', web: 'Vault webs', tracery: 'Window stone', buttress: 'Buttresses', tower: 'Towers and spires', floor: 'Floor' } as const
export type StonePlace = keyof typeof PLACES
export const PLACE_IDS = Object.keys(PLACES) as StonePlace[]
export const STONE_KEYS = { wall: 'stoneWall', pier: 'stonePier', shaft: 'stoneShaft', carving: 'stoneCarving', arch: 'stoneArch', web: 'stoneWeb', tracery: 'stoneTracery', buttress: 'stoneButtress', tower: 'stoneTower', floor: 'stoneFloor' } as const satisfies Record<StonePlace, string>
/** The quarry chosen for each place, or nothing where the plain material stays. */
export type Stones = Record<(typeof STONE_KEYS)[StonePlace], string>
export const NO_STONES: Stones = { stoneWall: '', stonePier: '', stoneShaft: '', stoneCarving: '', stoneArch: '', stoneWeb: '', stoneTracery: '', stoneButtress: '', stoneTower: '', stoneFloor: '' }

export const HUES = { white: 'White', cream: 'Cream', gold: 'Gold', red: 'Red', green: 'Green', grey: 'Grey', dark: 'Dark' } as const
export type Hue = keyof typeof HUES
/** One bed of one quarry. Patterns are given as [colour, how strong, cells in a metre, ...]. */
export interface Quarry {
  id: string; name: string; from: string; hue: Hue
  /** The plain material whose weight and strength it takes, unless it has its own. */
  kin: Exclude<MaterialId, 'oak' | 'brick'>; density?: number; strength?: number
  tone: string
  /** Its colour when polished, for those that take a polish. Shafts are polished. */
  shine?: string
  /** A second colour in soft patches. The last number draws them out along the bed: 1 is round. */
  cloud?: [string, number, number, number]
  /** Veins, with their width. */
  vein?: [string, number, number, number]
  /** Crystals, shells or grains. The last number is how rare they are: 0 is half of the stone, 0.5 very few. */
  speck?: [string, number, number, number]
  /** Open holes along the bed. */
  pores?: number
  used: string; note: string; source: string
}
const W = 'https://en.wikipedia.org/wiki/', CORSI = 'https://www.oum.ox.ac.uk/corsi/stones/view/', IUGS = 'https://iugs-geoheritage.org/geoheritage_stones/', COLOGNE = 'https://link.springer.com/article/10.1007/s12665-011-1077-x', WELLS = 'https://bathgeolsoc.org.uk/journal/articles/2012/2012_Wells_Cathedral_Stone.pdf', EXETER = 'https://designingbuildings.co.uk/wiki/Sourcing_stone_to_repair_Exeter_Cathedral', FLORENCE = 'https://www.stoneworld.com/articles/86323-stone-grandeur-beneath-the-dome', VAULTS = 'https://www.tracingthepast.org.uk/2021/04/11/making_medieval_vaults_materials/'

/** Real stones, each with what was read of it. The colours are ours, mixed from those words; see sources.md. */
export const QUARRIES: Quarry[] = [
  // ---- White
  { id: 'carrara', name: 'Carrara marble', from: 'Tuscany', hue: 'white', kin: 'marble', tone: '#f0eeea', shine: '#eeecea', cloud: ['#d9dadb', 0.5, 2, 1.6], vein: ['#9a9da3', 0.6, 2.6, 0.06], used: 'The white of Florence Cathedral', note: 'White with soft grey veins.', source: FLORENCE },
  { id: 'candoglia', name: 'Candoglia marble', from: 'Piedmont', hue: 'white', kin: 'marble', tone: '#efe3dc', shine: '#ecdcd4', cloud: ['#e6c3b6', 0.6, 1.6, 2], vein: ['#9c9692', 0.5, 3, 0.07], used: 'Milan Cathedral', note: 'White to pale pink, coarse, with grey veins.', source: CORSI + '189.html' },
  { id: 'tuffeau', name: 'Tuffeau', from: 'Loire', hue: 'white', kin: 'limestone', density: 1300, strength: 3, tone: '#f1ead6', cloud: ['#e8dcbd', 0.5, 3, 2], speck: ['#fffdf4', 0.4, 170, 0.34], used: 'Nantes Cathedral', note: 'Chalky, soft and very light, with flakes of mica. Weak: use it where little rests on it.', source: W + 'Tuffeau_stone' },
  { id: 'beer', name: 'Beer stone', from: 'Devon', hue: 'white', kin: 'limestone', tone: '#eee6d2', cloud: ['#e2d8c0', 0.45, 2.2, 1.4], used: 'Window tracery at Exeter Cathedral', note: 'A fine, pale chalk. Soft when cut, harder in the air, best indoors.', source: EXETER },
  { id: 'portland', name: 'Portland stone', from: 'Dorset', hue: 'white', kin: 'limestone', tone: '#e6e3da', cloud: ['#d3d1c9', 0.5, 2.6, 2.4], speck: ['#f8f6ef', 0.55, 46, 0.36], used: "Saint Paul's Cathedral, London", note: 'Light grey and even, with a few shells.', source: 'https://www.designingbuildings.co.uk/wiki/Portland_Stone' },
  // ---- Cream
  { id: 'caen', name: 'Caen stone', from: 'Normandy', hue: 'cream', kin: 'limestone', tone: '#ecdfbd', cloud: ['#e2d0a4', 0.45, 1.8, 1.5], used: 'Canterbury Cathedral', note: 'Creamy yellow, and so even that it takes any carving.', source: W + 'Caen_stone' },
  { id: 'lutetian', name: 'Paris limestone', from: 'Île-de-France', hue: 'cream', kin: 'limestone', tone: '#e3d6b6', cloud: ['#c9bea4', 0.55, 2.4, 3], speck: ['#f5ecd4', 0.5, 62, 0.3], pores: 0.25, used: 'The Louvre and much of old Paris', note: 'From white to butter yellow to cream grey.', source: W + 'Oise_stone' },
  { id: 'bercheres', name: 'Berchères stone', from: 'Beauce', hue: 'cream', kin: 'limestone', tone: '#d6ccb4', cloud: ['#bdb5a2', 0.6, 5, 1.3], vein: ['#9f947c', 0.35, 9, 0.07], pores: 0.6, used: 'Chartres Cathedral', note: 'Too coarse for fine carving, sound for walls.', source: 'https://pedagogie.ac-orleans-tours.fr/fileadmin/user_upload/svt/Lithotheque/EURE_ET_LOIR/28_001_BERCHERES.pdf' },
  { id: 'indiana', name: 'Indiana limestone', from: 'Indiana', hue: 'cream', kin: 'limestone', tone: '#ddd2bb', cloud: ['#cfc5b0', 0.4, 2, 2], speck: ['#eae2cf', 0.45, 130, 0.22], used: 'Washington National Cathedral', note: 'Light tan to nearly white, fine and close.', source: 'https://pubs.usgs.gov/gip/stones/descriptions.html' },
  { id: 'meleke', name: 'Meleke', from: 'Jerusalem', hue: 'cream', kin: 'limestone', tone: '#ead9b0', cloud: ['#dcbf88', 0.55, 2.4, 1.3], vein: ['#c9a36c', 0.3, 3, 0.05], speck: ['#f7edd2', 0.4, 90, 0.26], used: 'The Western Wall', note: 'White from the quarry, turning gold in the air.', source: W + 'Jerusalem_stone' },
  { id: 'travertine', name: 'Travertine', from: 'Tivoli', hue: 'cream', kin: 'limestone', tone: '#dfcfae', cloud: ['#c6ae84', 0.75, 1.4, 9], pores: 1, used: "The front of Saint Peter's Basilica", note: 'Banded by the water that laid it down, and full of holes.', source: 'https://www.vatican.va/content/vatican/en/ra/facciata-basilica.html' },
  { id: 'salcombe', name: 'Salcombe stone', from: 'Devon', hue: 'cream', kin: 'limestone', tone: '#cbbb98', cloud: ['#aaa491', 0.55, 2.4, 1.8], speck: ['#e6dabb', 0.5, 85, 0.24], used: 'The walls of Exeter Cathedral', note: 'Fawn, weathering to grey. Rather coarse, and it lasts.', source: EXETER },
  { id: 'kent-tufa', name: 'Calcareous tufa', from: 'Southern England', hue: 'cream', kin: 'tufa', tone: '#cdbf9f', cloud: ['#b3a27e', 0.6, 6, 1], pores: 1, used: 'Vaults at Canterbury, Worcester and Salisbury', note: 'Light and full of holes, for the webs of vaults. Too weak to carry.', source: VAULTS },
  // ---- Gold
  { id: 'doulting', name: 'Doulting stone', from: 'Somerset', hue: 'gold', kin: 'limestone', tone: '#d3b47c', cloud: ['#bfa276', 0.5, 2.2, 2.2], speck: ['#ead6a8', 0.5, 105, 0.24], used: 'Wells Cathedral', note: 'Golden yellow, made of tiny round grains.', source: WELLS },
  { id: 'jaumont', name: 'Jaumont stone', from: 'Lorraine', hue: 'gold', kin: 'limestone', tone: '#dcae52', cloud: ['#c9923a', 0.55, 2, 2.8], speck: ['#f0cd80', 0.45, 120, 0.22], used: 'Metz Cathedral', note: 'Iron rust gives it its yellow. The people of Metz call it sunny stone.', source: W + 'Pierre_de_Jaumont' },
  { id: 'villamayor', name: 'Villamayor stone', from: 'Salamanca', hue: 'gold', kin: 'sandstone', tone: '#d7a765', cloud: ['#c58347', 0.6, 1.5, 3.2], speck: ['#eed0a0', 0.35, 190, 0.2], used: 'Both cathedrals of Salamanca', note: 'A fine sandstone that weathers to gold.', source: IUGS + 'villamayor-stone-golden-stone/' },
  { id: 'ham', name: 'Ham stone', from: 'Somerset', hue: 'gold', kin: 'limestone', tone: '#c48d42', cloud: ['#a56c2c', 0.65, 1.8, 6], speck: ['#e0b878', 0.5, 70, 0.3], used: 'All Saints, Martock', note: 'Honey coloured and shelly. Weather cuts furrows along its beds.', source: 'https://www.bgs.ac.uk/discovering-geology/maps-and-resources/office-geology/ham-hill-somerset/' },
  { id: 'posta', name: 'Elbe sandstone', from: 'Saxony', hue: 'gold', kin: 'sandstone', tone: '#cdb588', cloud: ['#a98b60', 0.65, 1.7, 2], speck: ['#e6d6b4', 0.4, 150, 0.16], used: 'The Frauenkirche, Dresden, as rebuilt', note: 'Yellow, brown and grey in cloudy shapes, and strong enough for a stone dome.', source: 'https://www.stone-ideas.com/107402/posta-postaer-sandstone-from-saxony/' },
  { id: 'siena', name: 'Siena yellow marble', from: 'Tuscany', hue: 'gold', kin: 'marble', tone: '#dfae55', shine: '#d99f3a', cloud: ['#ecc987', 0.6, 3.4, 1.2], vein: ['#6e4a52', 0.75, 5, 0.06], used: 'The chancel of Bristol Cathedral', note: 'The finest yellow marble, broken and healed with dark seams.', source: CORSI + '37.html' },
  { id: 'giallo', name: 'Giallo antico', from: 'Chemtou, Tunisia', hue: 'gold', kin: 'marble', tone: '#e6c283', shine: '#e0b468', cloud: ['#f0dcb4', 0.6, 2, 1], vein: ['#a8572f', 0.6, 4, 0.05], used: 'Columns and floors of Roman public buildings', note: 'Yellow to almost white, with reddish veins.', source: W + 'Giallo_antico' },
  // ---- Red
  { id: 'vosges', name: 'Vosges sandstone', from: 'Alsace', hue: 'red', kin: 'sandstone', tone: '#c98d78', cloud: ['#b06c5a', 0.6, 1.5, 4], speck: ['#e3b9a6', 0.35, 190, 0.18], used: 'Strasbourg Cathedral', note: 'Pink to red, of very fine grain.', source: 'https://frenchmoments.eu/vosges-sandstone/' },
  { id: 'clarte', name: 'Pink granite of La Clarté', from: 'Brittany', hue: 'red', kin: 'granite', tone: '#c78f7f', shine: '#b5705f', cloud: ['#a9a29d', 0.75, 62, 1], speck: ['#2c2828', 0.9, 88, 0.33], used: 'Monuments and paving', note: 'Large crystals: pink feldspar, grey quartz, black mica.', source: 'https://www.perros-guirec.com/app/uploads/perros-guirec/2022/11/expo_origine_du_granit_roseBD.pdf' },
  { id: 'verona', name: 'Red Verona marble', from: 'Veneto', hue: 'red', kin: 'marble', tone: '#c9805f', shine: '#b9603f', cloud: ['#dcae94', 0.75, 13, 1.6], vein: ['#8c3f2c', 0.6, 9, 0.09], used: 'The floor and the lions of San Zeno, Verona', note: 'Warm red, almost orange, knotted and full of ammonites.', source: 'https://www.visitverona.it/en/explore/veronas-precious-stones' },
  { id: 'trap', name: 'Exeter trap', from: 'Devon', hue: 'red', kin: 'tufa', density: 2000, tone: '#9b6455', cloud: ['#7b4f49', 0.55, 4, 1], speck: ['#d9c6b6', 0.55, 85, 0.42], pores: 0.8, used: 'Webs of the nave vault, Exeter Cathedral', note: 'A reddish volcanic stone with tiny holes, for the webs of vaults.', source: VAULTS },
  { id: 'woolton', name: 'Woolton sandstone', from: 'Lancashire', hue: 'red', kin: 'sandstone', tone: '#a2604e', cloud: ['#824538', 0.6, 1.5, 4.5], speck: ['#c38b76', 0.35, 170, 0.18], used: 'Liverpool Cathedral', note: 'A deep red sandstone.', source: 'https://historicengland.org.uk/listing/the-list/list-entry/1361681' },
  { id: 'porphyry', name: 'Imperial porphyry', from: 'Gebel Dokhan, Egypt', hue: 'red', kin: 'granite', tone: '#7a4450', shine: '#5c2431', cloud: ['#69303d', 0.5, 5, 1], speck: ['#dfb9b4', 0.85, 150, 0.36], used: 'Quarried only by the Romans, for about five centuries', note: 'Purple, sown with white crystals. So hard that it is best kept for shafts.', source: CORSI + '784.html' },
  // ---- Green
  { id: 'soest', name: 'Soest green sandstone', from: 'Westphalia', hue: 'green', kin: 'sandstone', tone: '#a5a982', cloud: ['#8a9069', 0.6, 2, 2], speck: ['#5f7048', 0.5, 170, 0.22], used: 'The Wiesenkirche, Soest', note: 'A whole old town is built of this soft green.', source: 'https://www.so-ist-soest.de/de-wAssets/docs/service/medienbereich-downloads/WMS_Stadtrundgang_Flyer_englisch_20210224-final.pdf' },
  { id: 'connemara', name: 'Connemara marble', from: 'Galway', hue: 'green', kin: 'marble', tone: '#8da47d', shine: '#6f9163', cloud: ['#3f6347', 0.9, 3, 5], vein: ['#dfe3cd', 0.6, 3.4, 0.06], used: 'Galway Cathedral', note: 'Bands of light and dark green, white and brown.', source: IUGS + 'connemara-marble/' },
  { id: 'prato', name: 'Green of Prato', from: 'Tuscany', hue: 'green', kin: 'marble', tone: '#5b6f5e', shine: '#3a5344', cloud: ['#3d5347', 0.65, 3, 1], vein: ['#a7b7ab', 0.45, 4, 0.035], used: 'Florence Cathedral and its Baptistery', note: 'Serpentine, light to dark green, with a net of thin veins.', source: 'https://iris.cnr.it/retrieve/68e46be8-06ac-40c1-85fc-849a0c38337f/AM%20serpentinite%20and%20Ophicalcite.pdf' },
  { id: 'thessaly', name: 'Thessalian green', from: 'Larissa, Greece', hue: 'green', kin: 'marble', tone: '#56745f', shine: '#2f5a43', cloud: ['#1f3b2e', 0.9, 11, 1], vein: ['#e1e8dc', 0.65, 5, 0.06], speck: ['#e9efe4', 0.8, 26, 0.38], used: 'Hagia Sophia, and San Vitale in Ravenna', note: 'Broken green serpentine, mottled and veined with white.', source: W + 'Verd_antique' },
  // ---- Grey
  { id: 'galicia', name: 'Galician granite', from: 'Galicia', hue: 'grey', kin: 'granite', tone: '#bdb7aa', shine: '#a8a39a', cloud: ['#98948b', 0.65, 75, 1], speck: ['#3b3935', 0.75, 120, 0.34], used: 'The Portico of Glory, Santiago de Compostela', note: 'Hard and pale, with dark mica. Keep its mouldings broad.', source: 'https://artsandculture.google.com/story/IQVBcpdeUMCMqw' },
  { id: 'drachenfels', name: 'Drachenfels trachyte', from: 'Rhineland', hue: 'grey', kin: 'granite', density: 2300, strength: 9, tone: '#b0aca0', cloud: ['#a29a86', 0.5, 3, 1], speck: ['#ece8dc', 0.9, 42, 0.42], pores: 0.25, used: 'The medieval part of Cologne Cathedral', note: 'Light grey, with crystals up to 7 cm long.', source: COLOGNE },
  { id: 'serena', name: 'Pietra serena', from: 'Fiesole', hue: 'grey', kin: 'sandstone', tone: '#8e9698', cloud: ['#8a847c', 0.5, 1.5, 2], speck: ['#b4bbbc', 0.35, 200, 0.18], used: 'The Pazzi Chapel, Florence', note: "Blue grey and fine: Brunelleschi's stone for columns and arches. It browns with age.", source: W + 'Pietra_serena' },
  { id: 'lias', name: 'Blue Lias', from: 'Somerset', hue: 'grey', kin: 'limestone', tone: '#8d959c', shine: '#69737c', cloud: ['#7b828a', 0.5, 2, 3], speck: ['#e1e4e4', 0.55, 48, 0.46], used: 'Columns on the west front of Wells', note: 'Grey blue and fine, with white shells.', source: WELLS },
  { id: 'tournai', name: 'Tournai stone', from: 'Hainaut', hue: 'grey', kin: 'limestone', tone: '#767d86', shine: '#2b2f35', cloud: ['#656b74', 0.5, 2, 3], used: 'Tournai Cathedral, and carved fonts', note: 'Blue grey in a wall, and almost black when polished.', source: W + 'Tournai_font' },
  { id: 'petit', name: 'Petit granit', from: 'Hainaut', hue: 'grey', kin: 'limestone', tone: '#818a91', shine: '#353a40', cloud: ['#6f777e', 0.4, 2.2, 1.5], speck: ['#c9d0d3', 0.7, 92, 0.36], used: 'Sainte-Waudru, Mons', note: 'A limestone, not a granite: grey blue, and crowded with sea lilies.', source: IUGS + 'petit-granit-pierre-bleue-de-belgique/' },
  // ---- Dark
  { id: 'purbeck', name: 'Purbeck marble', from: 'Dorset', hue: 'dark', kin: 'limestone', tone: '#87826f', shine: '#68655a', cloud: ['#5f6152', 0.6, 3, 2], speck: ['#b9b49b', 0.75, 72, 0.24], used: 'Shafts at Salisbury Cathedral', note: 'Packed with freshwater snails. Polished, it makes dark shafts against pale walls.', source: 'https://bathgeolsoc.org.uk/journal/articles/2012/2012_Salisbury_Cathedral_Rocks.pdf' },
  { id: 'volvic', name: 'Volvic lava', from: 'Auvergne', hue: 'dark', kin: 'granite', density: 2300, strength: 10, tone: '#5b5b5d', cloud: ['#4b4b4e', 0.5, 3, 1.5], speck: ['#85858a', 0.35, 150, 0.3], pores: 0.5, used: 'Clermont-Ferrand Cathedral', note: 'Dark lava. The whole cathedral is built of it.', source: 'https://clermontauvergnevolcans.com/fiches/cathedrale-notre-dame-de-lassomption' },
  { id: 'etna', name: 'Etna lava', from: 'Sicily', hue: 'dark', kin: 'granite', density: 2300, strength: 10, tone: '#484644', cloud: ['#3a3837', 0.5, 4, 1], speck: ['#8d8a84', 0.45, 110, 0.38], pores: 0.8, used: 'The apses of Catania Cathedral', note: 'Great blocks of lava, taken from Roman buildings.', source: W + 'Catania_Cathedral' },
  { id: 'orvieto', name: 'Orvieto basalt', from: 'Umbria', hue: 'dark', kin: 'granite', density: 2300, strength: 10, tone: '#656d76', cloud: ['#565d66', 0.5, 3, 1.5], speck: ['#8d949b', 0.35, 130, 0.3], pores: 0.3, used: 'The stripes of Orvieto Cathedral', note: 'Blue grey, laid in courses between white travertine.', source: W + 'Orvieto_Cathedral' },
  { id: 'siena-dark', name: 'Dark marble of Siena', from: 'Tuscany', hue: 'dark', kin: 'marble', tone: '#47524b', shine: '#2b352f', cloud: ['#333d37', 0.6, 3, 1.3], vein: ['#9fb0a4', 0.4, 4, 0.03], used: 'The stripes of Siena Cathedral', note: 'Greenish black, laid in courses between white marble.', source: W + 'Siena_Cathedral' },
  { id: 'frosterley', name: 'Frosterley marble', from: 'County Durham', hue: 'dark', kin: 'limestone', tone: '#56544f', shine: '#23221f', cloud: ['#45433f', 0.5, 3, 1.5], speck: ['#dedace', 0.85, 34, 0.42], used: 'Columns in Durham Cathedral', note: 'Black, with pale corals all through it.', source: W + 'Frosterley_Marble' },
]
const byId = new Map(QUARRIES.map(q => [q.id, q]))
/** A stone of the library, or one that was mixed for this church. */
export const quarry = (id: string | undefined, own?: readonly Quarry[]) => (id ? (byId.get(id) ?? own?.find(q => q.id === id)) : undefined)
/** How light a colour looks, from 0 to 1. */
export const lightness = (hex: string) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.3 * r + 0.59 * g + 0.11 * b }
export const LIGHT_TO_DARK = [...QUARRIES].sort((a, b) => lightness(b.tone) - lightness(a.tone))

export interface Rock { name: string; density: number; strength: number; tone: string }
export const rockOfQuarry = (q: Quarry): Rock => ({ name: q.name, density: q.density ?? MATERIALS[q.kin].density, strength: q.strength ?? MATERIALS[q.kin].strength, tone: q.tone })
/** What a design says of its stones. */
export interface StoneWork extends Stones { dress: Dresses; own: Quarry[] }
type Cut = { masonry?: Partial<StoneWork> }
type Chosen = Cut & { pierStone: MaterialId; vaultStone: MaterialId; buttressStone: MaterialId }
/** The place whose stone is really used: towers are built of the wall's stone until they have their own. */
const from = (d: Cut, place: StonePlace): StonePlace => (place === 'tower' && !d.masonry?.stoneTower ? 'wall' : place)
export const quarryAt = (d: Cut, place: StonePlace) => quarry(d.masonry?.[STONE_KEYS[from(d, place)]], d.masonry?.own)
/** The second stone of a place, and what share of the work it makes. Without a first stone there is no second. */
export function secondAt(d: Cut, place: StonePlace): { q: Quarry; share: number } | undefined {
  const at = from(d, place), x = d.masonry?.dress?.[at], q = quarryAt(d, at) && x && canMix(at) ? quarry(x.with, d.masonry?.own) : undefined
  return q && { q, share: shareOf(x!, at) }
}
const plainAt = (d: Chosen, place: StonePlace): MaterialId => (place === 'web' || place === 'arch' ? d.vaultStone : place === 'buttress' ? d.buttressStone : (place === 'wall' || place === 'tower') && d.pierStone === 'oak' ? 'limestone' : d.pierStone)
/** The plain material a place belongs with, for whatever is only known of its kind. */
export const kinAt = (d: Chosen, place: StonePlace): MaterialId => quarryAt(d, place)?.kin ?? plainAt(d, place)
/** How light a place is on the whole, if it has stones of its own. */
export const paleAt = (d: Cut, place: StonePlace) => { const q = quarryAt(d, place), b = secondAt(d, place); return q && (b ? lightness(q.tone) * (1 - b.share) + lightness(b.q.tone) * b.share : lightness(q.tone)) }
/** What a place is built of, as the checks need it. Where two stones are mixed the weaker sets the strength. Ribs and webs are judged together in the same way. */
export function rockAt(d: Chosen, place: StonePlace): Rock {
  const q = quarryAt(d, place), b = secondAt(d, place), own: Rock = q ? rockOfQuarry(q) : MATERIALS[plainAt(d, place)], other = b && rockOfQuarry(b.q)
  const both = other ? { ...own, name: `${own.name} and ${other.name}`, density: own.density * (1 - b.share) + other.density * b.share, strength: Math.min(own.strength, other.strength) } : own
  return place === 'web' && quarryAt(d, 'arch') ? { ...both, strength: Math.min(both.strength, rockAt(d, 'arch').strength) } : both
}
