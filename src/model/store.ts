import { FINISHES } from './finishes'
import { mendOrgan, type OrganDesign } from '../organ/design'
import { readBelfry, type BelfryDesign } from '../belfry/design'
import { readChapels, type ChapelsDesign } from '../chapels/design'
import { readSanctuary, type SanctuaryDesign } from '../sanctuary/design'
import { readSeating, type SeatingDesign } from '../seating/design'
import { readHeights, type HeightsDesign } from '../heights/design'
import { readMasonry, type MasonryDesign } from '../masonry/design'
import { readLighting, type LightingDesign } from '../lighting/design'
import { readLand, type LandDesign } from '../land/design'
import { readDrawings, type DrawingsDesign } from '../drawings/design'
import type { Placement } from '../mosaic/library'
import { DEFAULT, type BayDesign } from './params'
import { readDrawn, writeDrawn } from './compass'
import { readPictures, writePictures } from './glazing'
import { readOwn, writeOwn } from './own'
import { readTracery, writeTracery } from '../tracery/design'
import { readMaze, writeMaze } from '../labyrinth/design'
import { readSaints, writeSaints } from './saints'

/** What a design holds besides its own figures. */
export interface Extras { belfry?: BelfryDesign; mosaic?: Placement[]; /** The organ, or null for a church without one. */ organ?: OrganDesign | null; heights?: HeightsDesign; chapels?: ChapelsDesign; land?: LandDesign; masonry?: MasonryDesign; seating?: SeatingDesign; sanctuary?: SanctuaryDesign; lighting?: LightingDesign; /** Where the church is cut for its drawings. */ drawings?: DrawingsDesign }
export interface Version extends Extras { id: string; name: string; at: number; design: BayDesign }
const KEY = 'cathedral.bay.v1'
interface Saved extends Extras { design: BayDesign; versions: Version[] }
/** Limits for a placement read from a file, so that a damaged one cannot ask for a million stones. */
const LAID = { tessera: [4, 60, 10], scale: [0.1, 5, 1], x: [-50, 50, 0], y: [-50, 50, 0], borderWidth: [0, 3, 0.3], variety: [0, 1, 0.5], joint: [0, 0.4, 0.06], tilt: [0, 45, 8] } as const
const readMosaic = (x: unknown): Placement[] => (Array.isArray(x) ? x : []).slice(0, 2000).flatMap(p => (p && typeof p.surface === 'string' && typeof p.design === 'string'
  ? [{ surface: p.surface, design: p.design, ...(typeof p.beside === 'string' && /^scene:[a-z0-9-]{1,40}$/.test(p.beside) ? { beside: p.beside } : {}), border: String(p.border ?? 'gems'), ground: String(p.ground ?? 'gold'), ...Object.fromEntries(Object.entries(LAID).map(([k, [a, b, c]]) => [k, Number.isFinite(p[k]) ? Math.min(b, Math.max(a, p[k])) : c])) } as unknown as Placement] : []))
const extrasIn = (x: { belfry?: unknown; mosaic?: unknown; organ?: unknown; heights?: unknown; chapels?: unknown; land?: unknown; masonry?: unknown; seating?: unknown; sanctuary?: unknown; lighting?: unknown; drawings?: unknown } | null | undefined): Extras => ({ ...(x?.drawings && typeof x.drawings === 'object' ? { drawings: readDrawings(x.drawings) } : {}), ...(x?.lighting ? { lighting: readLighting(x.lighting) } : {}), ...(x?.organ === null ? { organ: null } : x?.organ ? { organ: mendOrgan(x.organ) ?? undefined } : {}), ...(x?.belfry && typeof x.belfry === 'object' ? { belfry: readBelfry(x.belfry) } : {}), ...(x?.mosaic ? { mosaic: readMosaic(x.mosaic) } : {}), ...(x?.heights && typeof x.heights === 'object' ? { heights: readHeights(x.heights) } : {}), ...(x?.chapels && typeof x.chapels === 'object' ? { chapels: readChapels(x.chapels) } : {}), ...(x?.seating && typeof x.seating === 'object' ? { seating: readSeating(x.seating) } : {}), ...(x?.sanctuary && typeof x.sanctuary === 'object' ? { sanctuary: readSanctuary(x.sanctuary) } : {}), ...(x?.land && typeof x.land === 'object' ? { land: readLand(x.land) } : {}), ...(x?.masonry && typeof x.masonry === 'object' ? { masonry: readMasonry(x.masonry) } : {}) })

const CHOICES: Partial<Record<keyof BayDesign, string[]>> = {
  scheme: ['quadratum', 'triangulum', 'free'], pierStone: ['limestone', 'sandstone', 'brick', 'granite', 'marble', 'oak'], buttressStone: ['limestone', 'sandstone', 'brick', 'granite', 'marble', 'oak'],
  vaultStone: ['limestone', 'sandstone', 'brick', 'tufa'], glass: ['cobalt', 'ruby', 'grisaille'], soil: ['rock', 'gravel', 'sand', 'clay'], ribShape: ['roll', 'keel', 'chamfer'],
  pierCore: ['solid', 'concrete', 'steel', 'tendons'], vaultCore: ['solid', 'concrete', 'tendons'], flyerCore: ['solid', 'concrete', 'tendons', 'ornament'], buttressCore: ['solid', 'concrete', 'tendons'], towerCore: ['solid', 'concrete', 'steel', 'tendons'], waveCore: ['solid', 'tendons'], roofFrame: ['oak', 'glulam', 'steel'], foundation: ['footings', 'piles', 'isolated'],
  dome: ['no', 'yes'], domePlan: ['round', 'eight', 'twelve', 'sixteen'], domeWindowShape: ['arched', 'round'], domeOrder: ['plain', 'shafts', 'columns', 'pilasters'], domeInside: ['smooth', 'ribs', 'gores', 'coffers', 'star'], domeShells: ['one', 'two'], domeCover: ['lead', 'tile', 'stone'], domeChain: ['none', 'oak', 'iron', 'steel'],
  hiddenSteel: ['ordinary', 'stainless'], roofGuard: ['none', 'divided'], moveJoints: ['none', 'hidden'],
  statueStone: [...FINISHES], statueInside: [...FINISHES],
  choirScreen: ['rood', 'screen', 'open'], corpus: ['suffering', 'reigning', 'atrest', 'simple'], cross: ['gothic', 'gemmed', 'tree', 'plain'], stalls: ['yes', 'no'], labyrinth: ['yes', 'no'], crosses: ['yes', 'no'], great: ['yes', 'no'], floorPattern: ['plain', 'chequer', 'cosmati'],
}
/** Beyond these the shapes themselves stop making sense, however free the design. */
const HARD: Partial<Record<keyof BayDesign, [number, number]>> = {
  naveSpan: [8, 160], aisleSpan: [6, 90], bayLength: [6, 90], vaultHeight: [20, 500], figureLow: [0.05, 0.75], figureMid: [0.22, 0.78], figureHigh: [0.25, 0.95], arcadeShare: [0.15, 0.7], triforiumShare: [0.03, 0.35], pierDiameter: [0.5, 30], pierTop: [30, 200], flutesFoot: [0, 48], flutesTop: [0, 48], fluteDepth: [0.05, 1], pierShafts: [0, 32],
  shaftDiameter: [0.2, 6], arcadeRise: [1, 4], wallThickness: [0.5, 30], mouldings: [1, 8], triforiumArches: [1, 16], triforiumRise: [1, 4], lights: [1, 12], foils: [3, 24], windowWidth: [0.1, 0.96],
  windowRise: [1, 4], tracery: [0.05, 3], vaultRise: [1, 4], webThickness: [0.1, 8], ribDepth: [0.2, 8], flyerTiers: [0, 5], flyerDepth: [0.3, 20], flyerWidth: [0.3, 20], flyerSlope: [5, 70], flyerReach: [0, 1],
  buttressDepth: [1, 90], buttressWidth: [0.5, 30], pinnacleHeight: [0, 120], footingSpread: [0.5, 8], facing: [0.15, 3], rebar: [0.3, 6], squeeze: [0.2, 8], quake: [0, 120], fireFor: [0, 480], lasts: [0, 5000], wind: [0, 400],
  waveFoot: [-6, 12], waveTop: [-6, 12], waveCount: [1, 6], waveCountTop: [1, 6], waveSlideFoot: [-100, 100], waveSlideTop: [-100, 100], waveBreadth: [-100, 100], waveBoth: [0, 100], waveRest: [0, 20], waveBow: [-6, 6],
  naveBays: [1, 24], choirBays: [0, 12], transeptBays: [0, 8], apseSides: [3, 17], chapelDepth: [0, 4], portalDepth: [1, 30], portalOrders: [1, 12], portalGable: [0, 3], roseSize: [0.2, 1], rosePetals: [3, 48], roseRings: [0, 2], kings: [0, 60],
  towerHeight: [60, 700], belfryLights: [1, 6], towerWall: [1, 16], spireHeight: [0, 700], crossingPier: [0.6, 4], flecheHeight: [0, 500], leafRows: [0, 6], leafCount: [3, 48], leafCurl: [0, 4], capitalSize: [0.2, 3], baseSize: [0.1, 4], ringSize: [0, 4], stringSize: [0, 4],
  domeArches: [0, 64], domeTiers: [1, 5], domeDrum: [0, 160], domeWall: [1, 20], domeWindows: [0, 64], domeWindowWidth: [0.1, 0.95], domeWindowRise: [1, 3], domeWindowLights: [1, 4], domeRise: [0.3, 3], domeRibs: [3, 64], domeRibDepth: [0, 6], domeShell: [0.4, 16], domeOuterRise: [0.3, 4], domeSwell: [0, 60], domeOuterRibs: [0, 64], domeEye: [0, 40], domeLantern: [0, 160], domePinnacles: [0, 120],
  crockets: [0, 3], barRoll: [0, 4], statueAge: [0, 1], altarSteps: [0, 12], altarCandles: [0, 12], corona: [0, 96],
}
export const clamp = (key: keyof BayDesign, v: number) => { const h = HARD[key]; return h ? Math.min(h[1], Math.max(h[0], v)) : v }

/** Reads a design from anywhere, keeping what makes sense and falling back to the default for the rest. */
export function readDesign(x: unknown): BayDesign | null {
  if (!x || typeof x !== 'object') return null
  const src = x as Record<string, unknown>, out = { ...DEFAULT } as Record<string, unknown>
  let found = 0
  for (const k of Object.keys(DEFAULT) as (keyof BayDesign)[]) {
    const v = src[k]
    if (k === 'drawn') { if (typeof v === 'string') out[k] = writeDrawn(readDrawn(v)); continue }
    if (k === 'own') { if (typeof v === 'string') out[k] = writeOwn(readOwn(v)); continue }
    if (k === 'pictures') { if (typeof v === 'string') out[k] = writePictures(readPictures(v)); continue }
    if (k === 'roseWest' || k === 'roseArms') { if (typeof v === 'string') out[k] = writeTracery(readTracery(v)); continue }
    if (k === 'maze') { if (typeof v === 'string') out[k] = writeMaze(readMaze(v)); continue }
    if (k === 'saints') { if (typeof v === 'string') out[k] = writeSaints(readSaints(v)); continue }
    if (typeof DEFAULT[k] === 'number' ? typeof v === 'number' && Number.isFinite(v) : CHOICES[k]?.includes(v as string)) { out[k] = typeof v === 'number' ? clamp(k, v) : v; found++ }
  }
  // Designs saved while one count served for the whole wall keep it at the top too.
  if (typeof src.waveCountTop !== 'number') out.waveCountTop = out.waveCount
  return found >= 5 ? (out as unknown as BayDesign) : null
}

export function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    const versions = Array.isArray(s?.versions) ? s.versions.flatMap(v => { const design = readDesign(v?.design); return design ? [{ id: String(v.id), name: String(v.name), at: Number(v.at) || 0, design, ...extrasIn(v) }] : [] }) : []
    return { design: readDesign(s?.design) ?? DEFAULT, versions, ...extrasIn(s) }
  } catch { return { design: DEFAULT, versions: [] } }
}
export function save(s: Saved) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private browsing: the file download still works */ } }

export function download(name: string, blob: Blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export const toFile = (name: string, design: BayDesign, extras: Extras = {}) => new Blob([JSON.stringify({ app: 'cathedral', kind: 'bay', version: 1, units: 'pieds du roi, 0.3248 m', name, design, ...extras }, null, 2)], { type: 'application/json' })
export function fromFile(text: string) {
  try { const f = JSON.parse(text) as { design?: unknown; name?: unknown; belfry?: unknown; mosaic?: unknown; organ?: unknown; heights?: unknown; chapels?: unknown; land?: unknown; masonry?: unknown; seating?: unknown; sanctuary?: unknown }; const design = readDesign(f.design); return design ? { name: typeof f.name === 'string' ? f.name : 'Opened design', design, ...extrasIn(f) } : null } catch { return null }
}
