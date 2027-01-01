import { across, beam, lantern, readIes, type Web } from './photometry'

/** Where a kind of light belongs in the church. */
export const STATIONS = ['vault', 'aisles', 'crossing', 'apse', 'nave', 'lanterns', 'aisleLanterns', 'choir', 'altar', 'crucifix', 'statues', 'west', 'portals', 'towers', 'spires', 'belfry', 'walls', 'flyers', 'arms', 'chevet', 'fleche', 'path'] as const
export type Station = (typeof STATIONS)[number]
export type Fixture = 'projector' | 'linear' | 'inground' | 'lantern' | 'crown' | 'candles' | 'bollard'

export interface Group {
  id: string; station: Station; on: boolean; fixture: Fixture
  /** Full angle of half strength, in degrees, and the same along the fitting where the beam is oval. */
  beam: number; wide: number
  /** Lumens out of one fitting at full. */
  lumens: number
  kelvin: number
  /** Turned up or down and to the side from where it would point by itself, in degrees. */
  tilt: number; pan: number
  /** Metres up or down from its usual place. */
  lift: number
  /** One at every so many bays, and how many side by side. */
  every: number; rows: number
  /** Louvre: share of the stray light and the glare that it cuts. */
  louvre: number
  /** A photometric file in place of the beam, by its name among the imported ones. */
  ies?: string
}
export interface Scene { id: string; name: string; /** Share of full light of each group. Left out is dark. */ levels: Record<string, number>; /** What it must reach: for reading at Mass, or nothing in particular. */ task: 'mass' | 'none'; /** Hours in a year. */ hours: number; fade: number }
/** One fitting set apart from its group. */
export interface Own { off?: true; aim?: [number, number, number]; level?: number }
export interface File { name: string; text: string }
export interface LightingDesign { groups: Group[]; scenes: Scene[]; scene: string; own: Record<string, Own>; files: File[]; /** How bright the surroundings are by night, as the lighting trade grades them. */ zone: 'E1' | 'E2' | 'E3' | 'E4' }

export interface StationDef { name: string; about: string; outside?: true; fixtures: Fixture[]; start: Omit<Group, 'id' | 'station' | 'on'> }
const g = (fixture: Fixture, b: number, lumens: number, more: Partial<Group> = {}): StationDef['start'] => ({ fixture, beam: b, wide: b, lumens, kelvin: 3000, tilt: 0, pan: 0, lift: 0, every: 1, rows: 1, louvre: 0.5, ...more })
export const STATION: Record<Station, StationDef> = {
  vault: { name: 'High vaults', about: 'Hidden on the ledge below the high windows, and thrown across to the far side of the vault.', fixtures: ['projector', 'linear'], start: g('projector', 58, 5600) },
  aisles: { name: 'Aisle vaults', about: 'Small lights on the capitals, turned up into each aisle vault. Carlisle Cathedral lights its choir aisles so.', fixtures: ['projector', 'linear'], start: g('projector', 64, 900) },
  crossing: { name: 'Crossing vault', about: 'From the four great piers, up to where the arms meet.', fixtures: ['projector'], start: g('projector', 46, 6000) },
  apse: { name: 'Apse vault', about: 'From the piers round the altar, up into the vault behind it.', fixtures: ['projector', 'linear'], start: g('projector', 56, 3600) },
  nave: { name: 'Floor of the nave', about: 'Hidden on the ledge below the high windows. It falls on the people from behind, so that they do not face it.', fixtures: ['projector'], start: g('projector', 36, 6800, { louvre: 0.8 }) },
  lanterns: { name: 'Nave lanterns', about: 'Bronze lanterns on chains from the vault. They light faces, and bring the scale of the nave down to people.', fixtures: ['lantern', 'crown', 'candles'], start: g('lantern', 120, 7200, { kelvin: 2700, rows: 2, louvre: 0 }) },
  aisleLanterns: { name: 'Aisle lanterns', about: 'Smaller lanterns on chains from the aisle vaults.', fixtures: ['lantern', 'crown', 'candles'], start: g('lantern', 120, 4400, { kelvin: 2700, louvre: 0 }) },
  choir: { name: 'Choir stalls', about: 'From above the arcade, across to the books in the stalls on the other side.', fixtures: ['projector'], start: g('projector', 28, 8200, { rows: 3, louvre: 0.8 }) },
  altar: { name: 'Altar', about: 'From both sides and well in front, so that the priest’s face is lit and not only his head.', fixtures: ['projector'], start: g('projector', 24, 8400, { rows: 2, louvre: 0.8 }) },
  crucifix: { name: 'Crucifix', about: 'Two narrow beams that cross on the Cross over the way into the choir.', fixtures: ['projector'], start: g('projector', 14, 1500, { louvre: 0.8 }) },
  statues: { name: 'Statues', about: 'A small light on a bronze arm above each statue inside.', fixtures: ['projector'], start: g('projector', 26, 260, { kelvin: 2700, louvre: 0.8 }) },
  west: { name: 'West front', about: 'From the ground well before the doors, half the height away, so that the gables throw short shadows.', outside: true, fixtures: ['inground', 'projector'], start: g('inground', 22, 15000, { rows: 2, louvre: 0.9 }) },
  portals: { name: 'Portals', about: 'Low before each west door, up into the carving.', outside: true, fixtures: ['inground', 'projector'], start: g('inground', 36, 1300, { kelvin: 2700, louvre: 0.8 }) },
  towers: { name: 'Towers', about: 'On the ledge where the towers leave the front, close to the stone, so that every moulding throws a shadow.', outside: true, fixtures: ['projector', 'linear'], start: g('projector', 12, 4200, { rows: 2, louvre: 0.9 }) },
  spires: { name: 'Spires', about: 'From the walk at the top of each tower.', outside: true, fixtures: ['projector'], start: g('projector', 8, 2600, { louvre: 0.8 }) },
  belfry: { name: 'Bell chambers', about: 'A warm glow inside, seen through the openings.', outside: true, fixtures: ['projector'], start: g('projector', 110, 2200, { kelvin: 2200, louvre: 0 }) },
  walls: { name: 'Aisle walls', about: 'In the ground between the buttresses, close to the wall.', outside: true, fixtures: ['inground', 'linear'], start: g('inground', 20, 2000, { louvre: 0.9 }) },
  flyers: { name: 'Flying buttresses', about: 'At the edge of the aisle roofs, up through the arches to the high windows.', outside: true, fixtures: ['projector', 'linear'], start: g('projector', 18, 4200, { louvre: 0.9 }) },
  arms: { name: 'Transept fronts', about: 'From the ground before the north and south doors.', outside: true, fixtures: ['inground', 'projector'], start: g('inground', 26, 13000, { rows: 2, louvre: 0.6 }) },
  chevet: { name: 'East end', about: 'From the ground round the chapels of the apse.', outside: true, fixtures: ['inground', 'projector'], start: g('inground', 34, 8000, { louvre: 0.6 }) },
  fleche: { name: 'Flèche', about: 'From the foot of the roofs at the crossing, up the needle.', outside: true, fixtures: ['projector'], start: g('projector', 8, 2400, { louvre: 0.8 }) },
  path: { name: 'Way to the doors', about: 'Low lights beside the way, that shine on the ground and not in the eyes.', outside: true, fixtures: ['bollard'], start: g('bollard', 120, 500, { kelvin: 2700, louvre: 1 }) },
}
export const isOutside = (s: Station) => !!STATION[s].outside
/** What a fitting gives for each watt, its colour rendering and the lit area that is seen, in m². Estimates from present catalogues; see sources.md. */
export const FIXTURE: Record<Fixture, { name: string; perWatt: number; ra: number; area: number; note: string }> = {
  projector: { name: 'Hidden projector', perWatt: 95, ra: 95, area: 0.011, note: 'A small drum painted like the stone.' },
  linear: { name: 'Line of light', perWatt: 105, ra: 95, area: 0.05, note: 'A low strip along a ledge. Its beam is oval.' },
  inground: { name: 'Set in the ground', perWatt: 90, ra: 90, area: 0.03, note: 'Flush with the paving.' },
  lantern: { name: 'Bronze lantern', perWatt: 85, ra: 95, area: 0.42, note: 'Six panes under a pointed roof.' },
  crown: { name: 'Crown of lights', perWatt: 80, ra: 95, area: 0.3, note: 'A bronze ring with twelve candles.' },
  candles: { name: 'Cluster of candles', perWatt: 75, ra: 95, area: 0.1, note: 'Seven candles on bronze arms.' },
  bollard: { name: 'Low post', perWatt: 75, ra: 80, area: 0.05, note: 'Knee high, lit downwards.' },
}
export const isHung = (f: Fixture) => f === 'lantern' || f === 'crown' || f === 'candles'

/** How far each choice runs on its slider. */
export const SPAN = { beam: [6, 120, 1], wide: [6, 120, 1], lumens: [100, 20000, 100], kelvin: [1800, 5000, 100], tilt: [-45, 45, 1], pan: [-60, 60, 1], lift: [-8, 12, 0.25], every: [1, 4], rows: [1, 4], louvre: [0, 1, 0.05] } as const

// ---- Scenes ------------------------------------------------------------------------------------------
const OUT_EVENING = { west: 0.8, portals: 0.8, towers: 0.8, spires: 0.8, belfry: 0.6, walls: 0.7, flyers: 0.8, arms: 0.7, chevet: 0.8, fleche: 0.8, path: 1 }
/** Our own beginnings. They follow how the church is used through the week; the hours are guesses. */
const SCENES: Scene[] = [
  { id: 'prayer', name: 'Open for prayer', task: 'none', hours: 2600, fade: 8, levels: { vault: 0.18, aisles: 0.3, crossing: 0.12, apse: 0.35, lanterns: 0.16, aisleLanterns: 0.25, altar: 0.3, crucifix: 0.8, statues: 0.8, path: 1, portals: 0.6 } },
  { id: 'weekday', name: 'Weekday Mass', task: 'mass', hours: 300, fade: 15, levels: { vault: 0.35, aisles: 0.3, crossing: 0.3, apse: 0.6, nave: 0.6, lanterns: 0.6, aisleLanterns: 0.8, choir: 0.9, altar: 0.9, crucifix: 0.8, statues: 0.6, path: 1, portals: 0.7 } },
  { id: 'sunday', name: 'Sunday Mass', task: 'mass', hours: 260, fade: 20, levels: { vault: 0.7, aisles: 0.6, crossing: 0.6, apse: 0.9, nave: 0.75, lanterns: 0.75, aisleLanterns: 0.75, choir: 1, altar: 1, crucifix: 0.9, statues: 0.7, ...OUT_EVENING } },
  { id: 'feast', name: 'Great feast', task: 'mass', hours: 40, fade: 30, levels: Object.fromEntries(STATIONS.map(s => [s, 1])) },
  { id: 'vigil', name: 'Easter Vigil, before the fire', task: 'none', hours: 1, fade: 6, levels: {} },
  { id: 'evening', name: 'Closed, evening', task: 'none', hours: 1500, fade: 20, levels: { vault: 0.22, apse: 0.3, crossing: 0.15, ...OUT_EVENING } },
  { id: 'late', name: 'After eleven at night', task: 'none', hours: 2500, fade: 60, levels: { portals: 0.25, path: 0.5, spires: 0.1, apse: 0.05 } },
]

const all = (off: Station[] = [], more: Partial<Record<Station, Partial<Group>>> = {}): Group[] => STATIONS.map(s => ({ ...STATION[s].start, id: s, station: s, on: !off.includes(s), ...more[s] }))
export const SCHEMES: { id: string; name: string; note: string; make: () => LightingDesign }[] = [
  { id: 'both', name: 'Lanterns and vaults', note: 'Warm lanterns for the people, hidden lights for the stone above them.', make: () => fresh(all()) },
  { id: 'hidden', name: 'Hidden light', note: 'No fitting hangs in the church. Only the stone is seen to glow.', make: () => fresh(all(['lanterns', 'aisleLanterns'], { vault: { lumens: 7000 }, nave: { lumens: 11000 }, aisles: { lumens: 1500 } })) },
  { id: 'lanterns', name: 'Lanterns alone', note: 'Candlelight’s heir. The vaults stay in shadow, and the altar is the brightest place.', make: () => fresh(all(['vault', 'aisles', 'crossing', 'nave'], { lanterns: { fixture: 'crown', lumens: 9000, kelvin: 2400 }, aisleLanterns: { lumens: 4200, kelvin: 2400 }, apse: { kelvin: 2700 }, altar: { kelvin: 2700 } })) },
]
const fresh = (groups: Group[]): LightingDesign => ({ groups, scenes: SCENES.map(s => ({ ...s, levels: { ...s.levels } })), scene: 'sunday', own: {}, files: [], zone: 'E3' })
export const LIGHTING_DEFAULT = SCHEMES[0].make()

export const sceneOf = (d: LightingDesign) => d.scenes.find(s => s.id === d.scene) ?? d.scenes[0]
export const levelOf = (d: LightingDesign, group: string, scene = sceneOf(d)) => scene?.levels[group] ?? 0
export const nameOf = (d: LightingDesign, q: Group) => { const same = d.groups.filter(x => x.station === q.station), i = same.indexOf(q); return STATION[q.station].name + (i > 0 ? ` ${i + 1}` : '') }

/** Webs are worked out once for each kind of beam. */
const made = new Map<string, Web>()
export function webOf(d: LightingDesign, q: Group): Web {
  const file = q.ies ? d.files.find(f => f.name === q.ies) : undefined, key = file ? `file ${file.name} ${file.text.length} ${file.text.slice(-200)}` : isHung(q.fixture) ? q.fixture : q.fixture === 'bollard' ? 'post' : `${q.beam} ${q.fixture === 'linear' ? q.wide : q.beam}`
  let w = made.get(key)
  if (!w) {
    const read = file && readIes(file.text)
    w = read && 'web' in read ? read.web : q.fixture === 'lantern' ? lantern(0.5, 0.2) : q.fixture === 'crown' ? lantern(0.35, 0.35) : q.fixture === 'candles' ? lantern(0.3, 0.3) : q.fixture === 'bollard' ? lantern(1, 0) : beam(q.beam, q.fixture === 'linear' ? q.wide : q.beam)
    if (made.size > 200) made.clear(); made.set(key, w)
  }
  return w
}
export const wattsOf = (d: LightingDesign, q: Group) => { const f = q.ies ? d.files.find(f => f.name === q.ies) : undefined, r = f && readIes(f.text); return r && 'watts' in r ? (r.watts * q.lumens) / Math.max(1, r.lumens) : q.lumens / FIXTURE[q.fixture].perWatt }
export const beamOf = (d: LightingDesign, q: Group) => Math.round(across(webOf(d, q)))

// ---- Reading what was saved ---------------------------------------------------------------------------
const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or)
const word = (v: unknown, n = 60) => (typeof v === 'string' ? v.slice(0, n) : '')
/** Keeps what makes sense of a design from anywhere. */
export function readLighting(x: unknown): LightingDesign {
  const s = (x ?? {}) as Partial<LightingDesign>, seen = new Set<string>()
  const groups = (Array.isArray(s.groups) ? s.groups : []).slice(0, 60).flatMap((q): Group[] => {
    if (!q || !STATIONS.includes(q.station) || !word(q.id) || seen.has(q.id)) return []
    seen.add(q.id); const def = STATION[q.station], a = def.start
    return [{ id: word(q.id), station: q.station, on: q.on !== false, fixture: def.fixtures.includes(q.fixture) ? q.fixture : a.fixture, ...Object.fromEntries((Object.keys(SPAN) as (keyof typeof SPAN)[]).map(k => { const v = num(q[k], k === 'beam' || k === 'wide' ? 4 : SPAN[k][0], k === 'lumens' ? 60000 : SPAN[k][1], a[k]); return [k, k === 'every' || k === 'rows' ? Math.round(v) : v] })) as Record<keyof typeof SPAN, number>, ...(word(q.ies) ? { ies: word(q.ies) } : {}) }]
  })
  if (!groups.length) return LIGHTING_DEFAULT
  const ids = new Set<string>(), scenes = (Array.isArray(s.scenes) ? s.scenes : []).slice(0, 40).flatMap((q): Scene[] => { if (!q || !word(q.id) || ids.has(q.id)) return []; ids.add(q.id); return [{ id: word(q.id), name: word(q.name) || 'Scene', task: q.task === 'mass' ? 'mass' : 'none', hours: num(q.hours, 0, 8784, 0), fade: num(q.fade, 0, 600, 10), levels: Object.fromEntries(Object.entries(q.levels ?? {}).filter(([k]) => seen.has(k)).map(([k, v]) => [k, num(v, 0, 1, 0)])) }] })
  const own = Object.fromEntries(Object.entries(s.own && typeof s.own === 'object' ? s.own : {}).slice(0, 600).flatMap(([k, v]) => { if (!v || !seen.has(k.split('/')[0])) return []; const aim = Array.isArray(v.aim) && v.aim.length === 3 && v.aim.every(n => Number.isFinite(n) && Math.abs(n) < 1000) ? { aim: v.aim as [number, number, number] } : {}; return [[k, { ...(v.off ? { off: true as const } : {}), ...aim, ...(typeof v.level === 'number' ? { level: num(v.level, 0, 1, 1) } : {}) }]] }))
  const files = (Array.isArray(s.files) ? s.files : []).slice(0, 20).flatMap(f => (word(f?.name) && typeof f.text === 'string' && f.text.length < 4e5 && 'web' in readIes(f.text) ? [{ name: word(f.name), text: f.text }] : []))
  const list = scenes.length ? scenes : LIGHTING_DEFAULT.scenes
  return { groups, scenes: list, scene: list.some(q => q.id === s.scene) ? s.scene! : list[0].id, own, files, zone: ['E1', 'E2', 'E3', 'E4'].includes(s.zone as string) ? s.zone! : 'E3' }
}
