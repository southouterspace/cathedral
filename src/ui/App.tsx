import type { Stones } from '../masonry/quarries'
import 'dialkit/styles.css'
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { analyseBelfry } from '../belfry/analyse'
import { BELFRY_DEFAULT, type BelfryDesign } from '../belfry/design'
import type { Whole } from '../belfry/whole'
import { stagesOf, type Stages } from '../belfry/stage'
import { recommend } from '../belfry/guide'
import { ringOf } from '../belfry/ring'
import type { BellSound } from '../belfry/listen'
import { BelfryPanel } from '../belfry/BelfryPanel'
import { ORGAN_DEFAULT, type OrganDesign } from '../organ/design'
import { LIGHTING_DEFAULT } from '../lighting/design'
import { forget, keepPast } from '../lighting/past'
import type { Lights } from '../lighting/rig'
import { layoutOrgan, settle as fitOrgan } from '../organ/layout'
import { flag } from '../flags'
import { CHAPELS_DEFAULT, type ChapelsDesign } from '../chapels/design'
import { ChapelsPanel } from '../chapels/ChapelsPanel'
import { DRAWINGS_DEFAULT } from '../drawings/design'
import { useDrawings } from '../drawings/use'
import { lay } from '../model/plan'
import { BLOCK, SEATING_DEFAULT } from '../seating/design'
import { seat as seatPeople } from '../seating/layout'
import { SANCTUARY_DEFAULT } from '../sanctuary/design'
import { SanctuaryPanel } from '../sanctuary/SanctuaryPanel'
import { SeatingPanel } from '../seating/SeatingPanel'
import { isLevel, LAND_DEFAULT } from '../land/design'
import { useLand } from '../land/history'
import { LandPanel } from '../land/LandPanel'
import { SIZE, type Hold } from '../land/tools'
import { facing, MASONRY_DEFAULT, shaping as shapingOf, type MasonryDesign } from '../masonry/design'
import { MasonryPanel } from '../masonry/MasonryPanel'
import { LabyrinthPanel } from '../labyrinth/LabyrinthPanel'
import { TraceryPanel } from '../tracery/TraceryPanel'
import { HEIGHTS_DEFAULT } from '../heights/design'
import { WaveFacts } from '../wave/WavePanel'
import { DomeFacts } from '../dome/DomePanel'
import { WavePlan } from '../wave/WavePlan'
import { HeightsPanel } from '../heights/HeightsPanel'
import { belfryTowers } from '../build/front'
import type { Scope } from '../build/church'
import { moveKnot, type Knot } from '../model/figure'
import { KINDS, readDrawn, writeDrawn, type Drawn, type Kind } from '../model/compass'
import { ownOf, patchOf, withPatch, type Own } from '../model/own'
import { DEFAULT, derive, PIED, PRESETS, type BayDesign } from '../model/params'
import { clamp, download, fromFile, load, save, toFile, type Extras, type Version } from '../model/store'
import { analyse, type Analysis, type PartId } from '../structure/analyse'
import { analyseChurch, bellsIn, churchChecks, judgeChurch } from '../structure/church'
import { isHidden } from '../structure/core'
import type { Still, StillState } from '../view/still'
import type { SkyTime } from '../view/sun'
import type { Repair } from '../structure/repair'
import { isDrawing, Viewer, type Face, type View } from '../view/viewer'
import { Hand, latest } from '../work/client'
import { partOf, periodOf, sectionOf, SECTIONS, sectionFor, showsControl, showsSection, type Section } from './controls'
import { Alone, aloneDef, concerns, Standing } from './Alone'
import { metres, SunDials } from './Dials'
import { Button, Dials, DialSheet, Disclosure, Facts, Hint, IconButton, Menu, Modal, NumberField, Panel, Pick, Popover, quiet, Segmented, Status, SwitchRow } from './kit'
import type { Sound } from '../sound'
import { Models } from './Models'
import { Within } from './Within'
import { SaintsPanel } from './Saints'
import { WalkBar } from './WalkBar'
import { hasMeaning, Meanings } from './Meanings'

const LightingPanel = lazy(() => import('../lighting/LightingPanel').then(m => ({ default: m.LightingPanel }))), MosaicSide = lazy(() => import('./MosaicSide')), OrganPanel = lazy(() => import('../organ/OrganPanel').then(m => ({ default: m.OrganPanel })))
const VIEWS: { id: View; name: string }[] = [
  { id: 'section', name: 'Section' }, { id: 'elevation', name: 'Elevation' }, { id: 'plan', name: 'Plan' }, { id: 'wire', name: 'Wireframe' }, { id: 'model', name: 'Model' }, { id: 'walk', name: 'Walk' },
]
const FACES: Partial<Record<View, { id: Face; name: string }[]>> = {
  elevation: [{ id: 'front', name: 'Front' }, { id: 'side', name: 'Side' }, { id: 'nave', name: 'Nave wall, inside' }],
  wire: [{ id: 'free', name: 'In the round' }, { id: 'front', name: 'Front' }, { id: 'side', name: 'Side' }],
}
const CHECK_SECTION: Record<PartId, Section> = { vault: 'vault', flyer: 'flyer', buttress: 'buttress', pier: 'pier', wall: 'arcade', ground: 'ground', crossing: 'crossing', fleche: 'crossing', tower: 'towers', spire: 'towers', crypt: 'chapels', footing: 'chapels', niche: 'chapels', aisle: 'waves', dome: 'dome' }
const WORD = { stands: 'Stands', risk: 'At risk', fails: 'Fails' } as const
/** What was mended in a crypt or a niche, in words. */
const mendedChapels = (a: ChapelsDesign, b: ChapelsDesign) => [a.footings !== b.footings && 'Footings beside the crypt: taken down to its floor', a.column !== b.column && `Columns of the crypt: ${Math.round(a.column * 100)} to ${Math.round(b.column * 100)} cm`, a.depth !== b.depth && `Niches: depth ${a.depth.toFixed(2)} to ${b.depth.toFixed(2)} m`].filter(Boolean).join('. ')
const DRAWING = 'Press for the middle and draw outwards. It settles on the lines of the church.', HOLDING = 'Drag any gold line onto your figure and it will hold there.', EDGE = 'A margin of 1 is the edge of collapse. Above 1.5 counts as safe here.'
const RULE = { quadratum: 'as high as the church is wide', triangulum: 'the height of an equilateral triangle on the full width' } as const
const margin = (s: number) => (s > 9.9 ? 'over 10' : s.toFixed(1))

/** Letting go of the figure keeps the height it gave, so that nothing jumps. */
const ownHeight = (d: BayDesign, p: Partial<BayDesign>) => (p.scheme === 'free' && d.scheme !== 'free' ? { vaultHeight: Math.round(derive(d).H / PIED) } : {})

export default function App() {
  const [saved] = useState(load)
  const [design, setDesign] = useState(saved.design)
  const [versions, setVersions] = useState<Version[]>(saved.versions)
  const [revision, setRevision] = useState(0)
  // The ways up and the chapels are kept beside the design, and join it only to be built.
  const [heights, setHeights] = useState(saved.heights ?? HEIGHTS_DEFAULT), high = flag('heights'), [chapels, setChapels] = useState(saved.chapels ?? CHAPELS_DEFAULT), fitted = flag('chapels')
  const [seating, setSeating] = useState(saved.seating ?? SEATING_DEFAULT), seats = flag('seating'), [bench, setBench] = useState<string>()
  const [sanctuary, setSanctuary] = useState(saved.sanctuary ?? SANCTUARY_DEFAULT), altared = flag('sanctuary')
  // The stone of the belfry joins it too. It is compared by what it says, so that new bells do not send the masons to work.
  const [chosen, setBelfry] = useState(saved.belfry), carved = flag('belfry') ? JSON.stringify(stagesOf(chosen ?? BELFRY_DEFAULT)) : ''
  // The shape of the ground stays beside the design too. The church is only told that it stands on a platform.
  const shaping = flag('land'), ground = useLand(saved.land ?? LAND_DEFAULT), { land, change: dig } = ground, seated = shaping && !isLevel(land), [hold, setHold] = useState<Hold>({ tool: 'raise', size: 24, force: 1 }), [using, setUsing] = useState(false), [brushes, setBrushes] = useState(0)
  // How the stone is laid joins the design too. Only what changes its shape sends the masons to work; the face is painted, and the rest is weighed.
  const [masonry, setMasonry] = useState(saved.masonry ?? MASONRY_DEFAULT), jointed = flag('masonry'), cutting = jointed ? JSON.stringify(shapingOf(masonry)) : '', faced = jointed ? JSON.stringify(facing(masonry)) : 'null'
  const dressed = useCallback((given: BayDesign) => { const bare: BayDesign = flag('masters') || given.great === 'no' ? given : { ...given, great: 'no' }, d: BayDesign = flag('crucifix') ? bare : { ...bare, corpus: 'simple' }; return high || fitted || seated || carved || cutting || seats || altared ? { ...d, ...(seats ? { seating } : {}), ...(altared ? { sanctuary } : {}), ...(seated ? { land: true as const } : {}), ...(high ? { heights } : {}), ...(fitted ? { chapels } : {}), ...(carved ? { stage: JSON.parse(carved) as Stages } : {}), ...(cutting ? { masonry: JSON.parse(cutting) as MasonryDesign } : {}) } : d }, [high, fitted, seated, heights, chapels, carved, cutting, seats, seating, altared, sanctuary]), built = useMemo(() => dressed(design), [dressed, design])
  // Until someone chooses, the belfry is the one that suits these towers.
  const towers = useMemo(() => (flag('belfry') ? belfryTowers(built) : []), [built])
  const belfry = useMemo(() => chosen ?? (towers.length ? recommend(BELFRY_DEFAULT, towers) : BELFRY_DEFAULT), [chosen, towers]), hung = useMemo(() => (towers.length ? analyseBelfry(belfry, towers) : null), [belfry, towers])
  // The same holds for the organ: until one is chosen, a Gothic block organ is fitted to the church. Null is a church without one.
  const [ownOrgan, setOrgan] = useState<OrganDesign | null | undefined>(saved.organ), [firstOrgan] = useState(ORGAN_DEFAULT), organ = useMemo(() => (ownOrgan === undefined ? fitOrgan(firstOrgan, design) : ownOrgan), [ownOrgan, firstOrgan, design])
  const lamplit = flag('lighting'), [lighting, setLighting] = useState(saved.lighting ?? LIGHTING_DEFAULT), [lights, setLights] = useState<Lights | null>(null), [rig, setRig] = useState<{ group: string; lamp: string | null; aim: boolean }>({ group: 'vault', lamp: null, aim: false }), [meter, setMeter] = useState(false)
  const sheets = flag('drawings'), [drawings, setDrawings] = useState(saved.drawings ?? DRAWINGS_DEFAULT)
  const [mosaic, setMosaic] = useState(saved.mosaic ?? []), [surface, setSurface] = useState<string>()
  const [section, setSection] = useState<Section>(flag('church') ? 'plan' : 'bay')
  const [view, setView] = useState<View>('model')
  const [faces, setFaces] = useState<Partial<Record<View, Face>>>({ elevation: 'front', wire: 'free' })
  const [mended, setMended] = useState<{ before: BayDesign; after: BayDesign; text: string; sound: boolean; chapels?: [before: ChapelsDesign, after: ChapelsDesign] } | null>(null)
  const [mending, setMending] = useState(false)
  const [analysis, setAnalysis] = useState<Analysis>(() => (flag('church') ? analyseChurch : analyse)(saved.design))
  const [shown, setShown] = useState({ drawn: { forces: true, geometry: true, within: true }, solid: { forces: !flag('church'), geometry: !flag('church'), within: true } })
  const sort = view === 'model' ? 'solid' : 'drawn', overlays = shown[sort], setOverlays = (f: (o: typeof overlays) => typeof overlays) => setShown(s => ({ ...s, [sort]: f(s[sort]) }))
  const [time, setTime] = useState<SkyTime>({ place: 'chartres', month: 6, day: 21, hour: flag('church') ? 17.5 : 15 })
  // On a real site the sun keeps to its latitude, and to the way the church is turned.
  const real = seated && land.form === 'real' ? land.real : undefined, turn = real?.turn, lat = real?.lat, sky = useMemo<SkyTime>(() => (turn === undefined ? time : { ...time, turn, ...(lat === undefined ? {} : { lat }) }), [time, turn, lat]), setHour = (t: SkyTime) => setTime({ place: t.place, month: t.month, day: t.day, hour: t.hour })
  const [bays, setBays] = useState(5)
  const [scope, setScope] = useState<Scope>(() => (flag('church') ? 'church' : 'bay'))
  const people = useMemo(() => (seats && scope === 'church' ? seatPeople(seating, built, lay(built)) : null), [seats, scope, seating, built])
  const [light, setLight] = useState(1)
  const [locked, setLocked] = useState(false)
  const [ready, setReady] = useState<'wait' | 'yes' | 'nogpu'>('wait')
  const [verdict, setVerdict] = useState<{ fell: boolean; analysis: Analysis } | null>(null)
  const [rendering, setRendering] = useState(false)
  const [comparing, setComparing] = useState(false)
  const [notice, setNotice] = useState('')
  const [guide, setGuide] = useState<Parameters<NonNullable<Viewer['onGuide']>>[0]>(null)
  // The pier or bay last clicked, and whether the controls shape it alone.
  const [part, setPart] = useState<Own | null>(null), [single, setSingle] = useState(false)
  const [tool, setTool] = useState<Kind | null>(null)
  const [saint, setSaint] = useState<string | null>(null)
  const host = useRef<HTMLDivElement>(null), viewer = useRef<Viewer | null>(null), file = useRef<HTMLInputElement>(null)
  const extras = useMemo<Extras>(() => ({ belfry: chosen, mosaic: mosaic.length ? mosaic : undefined, organ: ownOrgan, heights: high ? heights : saved.heights, chapels: fitted ? chapels : saved.chapels, land: shaping ? (isLevel(land) ? undefined : land) : saved.land, masonry: jointed ? masonry : saved.masonry, seating: seats ? seating : saved.seating, sanctuary: altared ? sanctuary : saved.sanctuary, drawings: !sheets ? saved.drawings : drawings === DRAWINGS_DEFAULT ? undefined : drawings, lighting: !lamplit ? saved.lighting : lighting === LIGHTING_DEFAULT ? undefined : lighting }), [chosen, mosaic, ownOrgan, high, heights, saved.heights, fitted, chapels, saved.chapels, shaping, land, saved.land, jointed, masonry, saved.masonry, seats, seating, saved.seating, altared, sanctuary, saved.sanctuary, lamplit, lighting, saved.lighting, sheets, drawings, saved.drawings])

  const change = useCallback((p: Partial<BayDesign>) => {
    setDesign(d => ({ ...d, ...ownHeight(d, p), ...p })); setVerdict(null)
    // Choosing a plain material for a place takes its stone of the library out again.
    const plain: Partial<Stones> = { ...(p.pierStone ? { stoneWall: '', stonePier: '' } : {}), ...(p.vaultStone ? { stoneArch: '', stoneWeb: '' } : {}), ...(p.buttressStone ? { stoneButtress: '' } : {}) }
    if (Object.keys(plain).length) setMasonry(m => ({ ...m, ...plain }))
  }, [])
  useEffect(() => {
    const v = new Viewer(host.current!); let gone = false
    v.onPick = (p, place, set) => { const o = ownOf(set, place); setPart(o); if (p === 'seat') setBench(place && BLOCK.test(place) ? place : undefined); if (!o) setSingle(false); if (p) { setSection(s => (s === 'carving' && o ? s : p === 'stair' && !flag('heights') ? 'towers' : (p === 'chapel' || p === 'crypt') && flag('chapels') ? 'chapels' : p === 'aisle' && flag('waves') ? 'waves' : place === 'podium' ? 'land' : sectionOf[p])) } }
    v.onLand = moved => dig({ moved })
    v.onSaint = id => { setSaint(id); setSection('saints') }
    v.onSurface = setSurface; v.onTrouble = setNotice
    v.onGuide = setGuide; v.onShape = (p, done) => { change(p); if (done) setRevision(r => r + 1) }
    v.onLock = setLocked; v.onLight = setLight
    v.init().then(() => { if (gone) return v.dispose(); viewer.current = v; if (import.meta.env.DEV) (window as unknown as { viewer: Viewer }).viewer = v; setReady('yes') }, e => { console.error(e); if (!gone) setReady('nogpu') })
    return () => { gone = true; if (viewer.current) { viewer.current = null; v.dispose() } }
  }, [change, dig])

  // The stone and the arithmetic of the forces each follow the hand on a thread of their own.
  useEffect(() => {
    if (ready !== 'yes') return
    const a = requestAnimationFrame(() => { viewer.current?.setScope(scope, built); viewer.current?.setDesign(built) })
    return () => cancelAnimationFrame(a)
  }, [built, scope, ready])
  useEffect(() => { if (ready === 'yes') viewer.current?.setMasonry(JSON.parse(faced) as MasonryDesign | null) }, [faced, ready])
  useEffect(() => { if (ready === 'yes') viewer.current?.setStones(jointed ? masonry : null) }, [masonry, jointed, ready])
  useEffect(() => { if (ready === 'yes' && shaping) viewer.current?.setLand(land) }, [land, shaping, ready])
  const landing = shaping && section === 'land' && scope === 'church', digging = landing && using && view === 'model'
  useEffect(() => { if (ready === 'yes' && shaping) viewer.current?.setSpade(digging ? hold : null, landing && view !== 'walk') }, [hold, digging, landing, shaping, ready, view])
  useEffect(() => {
    if (!landing) { setUsing(false); return }
    const key = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('input, textarea, select, [contenteditable]')) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { const f = e.shiftKey ? ground.redo : ground.undo; if (f) { e.preventDefault(); f() } return }
      if (e.key === 'Escape') setUsing(false)
      if (e.key === '[' || e.key === ']') { setHold(h => ({ ...h, size: Math.min(SIZE[1], Math.max(SIZE[0], Math.round(h.size * (e.key === ']' ? 1.2 : 1 / 1.2)))) })); setBrushes(b => b + 1) }
    }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [landing, ground.undo, ground.redo])
  const ring = useMemo(() => (hung ? { bells: ringOf(belfry, towers), open: hung.open } : undefined), [hung, belfry, towers])
  // The panel shapes the belfry and its towers together, in metres.
  const whole = useMemo((): Whole => ({ ...belfry, height: design.towerHeight * PIED, wall: design.towerWall * PIED, spire: design.spireHeight * PIED, openings: Math.round(design.belfryLights) }), [belfry, design.towerHeight, design.towerWall, design.spireHeight, design.belfryLights])
  const latestBuilt = useRef(built); latestBuilt.current = built
  const clad = useCallback((w: Whole): BayDesign => ({ ...latestBuilt.current, towerHeight: w.height / PIED, towerWall: w.wall / PIED, spireHeight: w.spire / PIED, belfryLights: w.openings, stage: stagesOf(w) }), [])
  const towersFor = useCallback((w: Whole) => belfryTowers(clad(w)), [clad, built]), steadies = useCallback((w: Whole) => { const d = clad(w); return churchChecks(d, bellsIn(d, w)).checks.filter(c => c.part === 'tower' || c.part === 'spire') }, [clad, built]) // eslint-disable-line react-hooks/exhaustive-deps
  const reshapeTowers = useCallback((w: Whole) => {
    const { height, wall, spire, openings, ...rest } = w, was = whole, p: Partial<BayDesign> = {}, near = (v: number) => Math.round((v / PIED) * 100) / 100
    if (Math.abs(height - was.height) > 1e-6) p.towerHeight = near(height); if (Math.abs(wall - was.wall) > 1e-6) p.towerWall = near(wall); if (Math.abs(spire - was.spire) > 1e-6) p.spireHeight = near(spire); if (openings !== was.openings) p.belfryLights = openings
    if (Object.keys(p).length) change(p)
    if (JSON.stringify(rest) !== JSON.stringify(belfry)) setBelfry(rest)
  }, [whole, belfry, change])
  // A choice that the hand rests on is built for a moment in the church itself.
  const resting = useRef(0), tryTowers = useCallback((w: Whole | null) => {
    clearTimeout(resting.current)
    if (w) resting.current = window.setTimeout(() => viewer.current?.tryBelfry(clad(w), w), 450); else viewer.current?.tryBelfry(null, null)
  }, [clad])
  const hanging = JSON.stringify(belfry)
  useEffect(() => { if (ready === 'yes' && flag('belfry')) viewer.current?.setBelfry(JSON.parse(hanging) as BelfryDesign) }, [hanging, ready])
  // Only what is seen of the organ sets the masons to work. Voicing and tuning change nothing in the church.
  const standing = useMemo(() => JSON.stringify(organ && { ...organ, own: undefined, action: undefined, case: { ...organ.case, deep: Math.round(layoutOrgan(organ, design).main.depth * 20) / 20 }, temper: 'equal', wind: 80, bellows: 2, bellowsArea: 1, give: 0, couplers: [], divisions: organ.divisions.map(d => ({ id: d.id, name: '', from: 36, to: 84, stops: d.stops.map(s => ({ id: s.id, kind: s.kind, name: '', feet: s.feet, ranks: s.ranks })) })) }), [organ, design])
  useEffect(() => { if (ready === 'yes' && flag('organ')) viewer.current?.setOrgan(JSON.parse(standing) as OrganDesign | null) }, [standing, ready])
  useEffect(() => { if (ready === 'yes' && lamplit) { const v = viewer.current!; v.onLights = setLights; v.setLighting(scope === 'church' ? lighting : null) } }, [lighting, scope, ready, lamplit])
  const setting = lamplit && section === 'lighting' && scope === 'church'
  useEffect(() => {
    if (ready !== 'yes' || !lamplit) return
    const v = viewer.current!; v.setRigging(setting ? rig : null); v.setMeter(setting && meter)
    v.onLamp = id => setRig({ group: id.split('/')[0], lamp: id, aim: false }); v.onAim = aim => { const id = rig.lamp; if (id) setLighting(x => keepPast(x, { ...x, own: { ...x.own, [id]: { ...x.own[id], aim } } })); setRig(r => ({ ...r, aim: false })) }
  }, [setting, rig, meter, ready, lamplit])
  const laying = section === 'mosaic'
  useEffect(() => { if (ready === 'yes' && flag('mosaic')) { const v = viewer.current!; v.laying = laying; v.setMosaic(mosaic, laying || mosaic.length > 0) } }, [mosaic, laying, ready])
  const bellsound = useSound(section === 'belfry') as BellSound | null, organsound = useSound(section === 'organ' && view !== 'walk')
  const statics = useRef<((a: { d: BayDesign; scope: Scope; belfry: BelfryDesign | null }) => void) | null>(null), mason = useRef<Hand | null>(null)
  useEffect(() => { const h = new Hand(); mason.current = h; statics.current = latest((a: { d: BayDesign; scope: Scope; belfry: BelfryDesign | null }) => h.run('forces', a.d, a.scope, a.belfry), setAnalysis); return () => h.end() }, [])
  useEffect(() => { statics.current?.({ d: { ...design, ...(fitted ? { chapels } : {}), ...(jointed ? { masonry } : {}) }, scope, belfry: flag('belfry') ? JSON.parse(hanging) as BelfryDesign : null }) }, [design, scope, hanging, fitted, chapels, jointed, masonry])
  useEffect(() => { const t = setTimeout(() => save({ design, versions, ...extras }), 300); return () => clearTimeout(t) }, [design, versions, extras])
  useEffect(() => { if (ready === 'yes') viewer.current?.setAnalysis(analysis) }, [analysis, ready])
  useEffect(() => { if (ready === 'yes') viewer.current?.setView(view, faces[view]) }, [view, faces, ready])
  useEffect(() => { if (ready === 'yes') viewer.current?.setOverlays(overlays) }, [overlays, ready])
  useEffect(() => { if (ready === 'yes') viewer.current?.setTime(sky) }, [sky, ready])
  useEffect(() => { if (ready === 'yes') viewer.current?.setBays(bays) }, [bays, ready])
  useEffect(() => { if (ready === 'yes') /* The belfry is judged by its own stone and oak, so it is not tinted there. */ viewer.current?.select(section === 'belfry' && view === 'model' ? null : partOf[section] ?? null) }, [section, ready, view])
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 4000); return () => clearTimeout(t) }, [notice])

  /** For changes that do not come from the dials, which must then be redrawn. */
  const replace = useCallback((p: Partial<BayDesign>) => { change(p); setRevision(r => r + 1) }, [change])

  /** Choices for the one part that was singled out. */
  const drawn = useMemo(() => readDrawn(design.drawn), [design.drawn]), draws = isDrawing(view)
  const redraw = (list: Drawn[]) => change({ drawn: writeDrawn(list) })
  useEffect(() => { if (ready === 'yes') { viewer.current!.setTool(draws ? tool : null); viewer.current!.onDrawn = d => change({ drawn: writeDrawn([...readDrawn(latestDesign.current.drawn), d]) }) } }, [tool, draws, ready, change])
  const shapeOne = (p: Partial<BayDesign>) => { if (part) change({ own: withPatch(latestDesign.current, part, p) }) }

  /** A line of the figure carries the storeys with it, however it is moved. */
  const type = (p: Partial<BayDesign>) => { const [k, v] = Object.entries(p)[0]; replace(k.startsWith('figure') ? moveKnot(design, k as Knot, v as number) : p) }
  const bent = (['figureLow', 'figureMid', 'figureHigh'] as const).some(k => Math.abs(design[k] - DEFAULT[k]) > 1e-3)
  const straighten = () => replace((['figureMid', 'figureLow', 'figureHigh'] as const).reduce<BayDesign>((d, k) => ({ ...d, ...moveKnot(d, k, DEFAULT[k]) }), design))

  const latestDesign = useRef(design), latestChapels = useRef(chapels); useEffect(() => { latestDesign.current = design; latestChapels.current = chapels }, [design, chapels])

  /** The control under the pointer or the keyboard is pointed out in the building. */
  const hinted = useRef('')
  const hint = (id: string, what: Parameters<Viewer['setHint']>[0]) => { if (hinted.current !== id) { hinted.current = id; viewer.current?.setHint(what) } }
  const point = (e: { target: EventTarget }) => {
    const row = (e.target as Element).closest?.('.dialkit-lock-row, .exact [data-slot="field"], .numbers')
    const label = (row?.querySelector('.dialkit-pin')?.getAttribute('aria-label')?.replace(/^\w+ /, '') ?? row?.querySelector('label, .for')?.textContent ?? '').toLowerCase()
    const c = label ? def.controls.find(c => c.label.toLowerCase() === label) : undefined
    hint(c?.key ?? '', c && !one ? showsControl(c.key) : null)
  }
  const unpoint = () => hint('', null)

  const one = single && scope === 'church' && concerns(part, section) ? part : null
  useEffect(() => { if (ready === 'yes') viewer.current?.single(one) }, [one, ready])
  const shaped = useMemo(() => (one ? { ...design, ...patchOf(design, one) } : design), [design, one])
  const def = useMemo(() => { const s = sectionFor(section, design); return one ? aloneDef(s, one) : s }, [section, design, one]), dims = useMemo(() => derive(design), [design])
  const preset = PRESETS.find(p => JSON.stringify(p.design) === JSON.stringify(design))

  // The chapels are kept beside the design, and join it to be weighed.
  const laden = useCallback((d: BayDesign, c: Extras['chapels'] = chapels, m: MasonryDesign = masonry): BayDesign => ({ ...d, ...(jointed ? { masonry: d.masonry ?? m } : {}), ...(fitted && scope === 'church' ? { chapels: d.chapels ?? c } : {}) }), [fitted, scope, chapels, jointed, masonry])
  const judge = useCallback((bare: BayDesign, its?: Extras['chapels'], stones?: MasonryDesign) => { const d = laden(bare, its, stones); return scope === 'church' ? judgeChurch(d, flag('belfry') ? belfry : null) : analyse(d) }, [scope, belfry, laden])
  const test = () => {
    const now = judge(design); setAnalysis(now)
    const fell = now.status === 'fails'
    setVerdict({ fell, analysis: now })
    if (fell) { void viewer.current?.collapse(now.worst.part); if (isDrawing(view) || view === 'wire') setView('model') }
  }
  /** Makes the whole building sound with the least change, and says what was done. */
  const mend = async () => {
    if (!mason.current || mending) return
    const before = design, held = chapels; setMending(true)
    try {
      const r: Repair = await mason.current.run('repair', laden(before), scope, flag('belfry') ? belfry : null)
      if (latestDesign.current !== before || latestChapels.current !== held) return
      const { chapels: dug, masonry: _, ...after } = r.design
      const text = r.changed.map(k => { if (k === 'chapels') return mendedChapels(held, dug!); if (k === 'own') return 'A part that was weaker than its neighbours is like them again'; const c = SECTIONS.flatMap(s => s.controls.map(c => ({ ...c, part: s.name }))).find(c => c.key === k)!; const say = (v: unknown) => (c.kind === 'choice' ? c.options.find(o => o.value === v)?.label.toLowerCase() : v); return `${c.part}: ${c.label.toLowerCase()} ${say(before[k])} to ${say(r.design[k])}${c.kind === 'length' ? ' pieds' : ''}` }).join('. ')
      viewer.current?.reset(); replace(after); if (dug && r.changed.includes('chapels')) setChapels(dug); setMended({ before, after, text, sound: r.sound, ...(dug ? { chapels: [held, dug] as [ChapelsDesign, ChapelsDesign] } : {}) })
    } catch (e) { console.error(e); setNotice('The fix could not be worked out.') } finally { setMending(false) }
  }
  const mendedNow = mended && JSON.stringify(mended.after) === JSON.stringify(design) && (!mended.chapels || JSON.stringify(mended.chapels[1]) === JSON.stringify(chapels)) ? mended : null
  const fallen = !!verdict?.fell
  const rebuild = () => { viewer.current?.reset(); setVerdict(null) }
  const keep = () => { const n = versions.length + 1; setVersions(v => [...v, { id: crypto.randomUUID(), name: `Version ${n}`, at: Date.now(), design, ...extras }]); setNotice(`Saved as Version ${n}`) }
  const take = (x: Extras) => { setBelfry(x.belfry); setMosaic(x.mosaic ?? []); setOrgan(x.organ); setHeights(x.heights ?? HEIGHTS_DEFAULT); setChapels(x.chapels ?? CHAPELS_DEFAULT); setMasonry(x.masonry ?? MASONRY_DEFAULT); setSeating(x.seating ?? SEATING_DEFAULT); setSanctuary(x.sanctuary ?? SANCTUARY_DEFAULT); setDrawings(x.drawings ?? DRAWINGS_DEFAULT); forget(); setLighting(x.lighting ?? LIGHTING_DEFAULT); if (shaping) { dig({ ...LAND_DEFAULT, ...x.land }); setRevision(r => r + 1) } }
  const open = async (f?: File) => {
    if (!f) return
    const got = f.size < 1e6 ? fromFile(await f.text()) : null
    if (got) { replace(got.design); take(got); setNotice(`Opened ${got.name}`) } else setNotice('That file is not a saved design.')
  }

  const starts = <Pick label="Start from" className="churches" placeholder="Your own design" value={preset?.id ?? null} options={PRESETS.map(p => ({ value: p.id, label: p.name, note: p.note, image: `/churches/begin-${p.id}.jpg` }))} onChange={id => { const p = PRESETS.find(x => x.id === id); if (p) { replace(p.design); viewer.current?.anew() } }} />
  const scopes = flag('church') && <Segmented label="How much to build" value={scope} options={[{ value: 'church', label: 'Whole church' }, { value: 'bay', label: 'Bays alone' }]} onChange={v => { if (fallen) rebuild(); setScope(v); if (v === 'bay' && SECTIONS.find(s => s.id === section)?.church) setSection('bay') }} />
  const compass = draws && <div className="compass" role="group" aria-label="Draw your own figure">{KINDS.map(k => <IconButton key={k.id} icon={k.id} label={`Draw a ${k.name.toLowerCase()}`} aria-pressed={tool === k.id} onClick={() => setTool(t => (t === k.id ? null : k.id))} />)}
    {drawn.length > 0 && <><Button onClick={() => redraw(drawn.slice(0, -1))}>Undo</Button><Button onClick={() => redraw([])}>Clear</Button></>}
    {!quiet && (tool ? <p className="fact">{DRAWING}</p> : drawn.length > 0 && <p className="fact">{HOLDING}</p>)}{quiet && <Hint about="drawing your own figure">{DRAWING} {HOLDING}</Hint>}</div>
  const floorplan = useMemo(() => lay(built), [built])
  const { bar, card, marks } = useDrawings({ viewer: ready === 'yes' ? viewer.current : null, on: sheets && scope === 'church', view, l: floorplan, design: built, value: drawings, onChange: setDrawings, onView: setView, north: turn ?? 90, tools: quiet && compass })
  const showing = <>
    <SwitchRow label="Governing geometry" checked={overlays.geometry} onChange={geometry => setOverlays(o => ({ ...o, geometry }))} />{!quiet && compass}
    <SwitchRow label="Lines of thrust" checked={overlays.forces} onChange={forces => setOverlays(o => ({ ...o, forces }))} />
    {isHidden(design) && (view === 'section' || view === 'wire') && <SwitchRow label="What stands inside the stone" checked={overlays.within} onChange={within => setOverlays(o => ({ ...o, within }))} />}
  </>
  const filing = [
    { id: 'keep', label: 'Save version', act: keep }, { id: 'compare', label: `Compare${quiet ? ' versions' : ''}${versions.length ? ` (${versions.length})` : ''}`, disabled: !versions.length, act: () => setComparing(true) },
    { id: 'save', label: 'Save file', act: () => download(scope !== 'bay' ? 'cathedral.json' : 'cathedral-bay.json', toFile(scope !== 'bay' ? 'Cathedral' : 'Cathedral bay', design, extras)) }, { id: 'open', label: 'Open file', act: () => file.current?.click() },
  ]
  const sides = FACES[view] && <Segmented label="Which side" value={faces[view]!} options={FACES[view]!.map(f => ({ value: f.id, label: f.name }))} onChange={f => setFaces(x => ({ ...x, [view]: f }))} />
  const flatView = isDrawing(view) || view === 'wire', fix = <Button variant="primary" onClick={mend} disabled={mending}>{mending ? 'Working' : 'Fix it'}</Button>
  const reshape = (p: Partial<BayDesign>) => { shapeOne(p); setRevision(r => r + 1) }

  return (
    <div className="app" data-view={view} data-locked={locked}>
      <div className="stage" ref={host} />{marks}
      {ready === 'nogpu' && <div className="hush"><p>This needs a browser with WebGPU. On a Mac, use a current Chrome, Edge or Safari.</p></div>}

      <header className="bar">
        {quiet ? <div className="crumbs"><h1>Cathedral</h1><span aria-hidden>/</span>{starts}</div> : <h1>Cathedral</h1>}
        <Segmented label="View" value={view} options={VIEWS.map(v => ({ value: v.id, label: v.name }))} onChange={setView} />
        <div className="row">
          {quiet && <><Popover label="Show">{scopes}{showing}</Popover><Menu label="File" items={filing} /></>}
          <Button onClick={() => setRendering(true)} disabled={ready !== 'yes' || flatView || fallen} title={flatView ? 'Switch to Model or Walk to render' : undefined}>Render</Button>
          <Button variant="primary" onClick={test} disabled={ready !== 'yes' || fallen}>Test</Button>
        </div>
      </header>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={e => { void open(e.target.files?.[0]); e.target.value = '' }} />

      {bar ?? ((sides || (quiet && compass)) && <div className="faces">{sides}{quiet && compass}</div>)}

      <aside className="panel left">
        {!quiet && <>{scopes}<div><span className="k-label">Start from</span>{starts}</div></>}
        <nav aria-label="Parts" onPointerLeave={unpoint}>
          {SECTIONS.filter(s => (!s.church || scope === 'church') && (s.id !== 'belfry' || flag('belfry')) && (s.id !== 'mosaic' || flag('mosaic')) && (s.id !== 'organ' || flag('organ')) && (s.id !== 'lighting' || lamplit) && (s.id !== 'heights' || high) && (s.id !== 'chapels' || fitted) && (s.id !== 'seating' || seats) && (s.id !== 'sanctuary' || altared) && (s.id !== 'labyrinth' || flag('labyrinth')) && (s.id !== 'land' || shaping) && (s.id !== 'masonry' || jointed) && (s.id !== 'waves' || flag('waves')) && (s.id !== 'dome' || flag('dome') || design.dome === 'yes') && (s.id !== 'within' || flag('modern'))).map((s, i, list) => {
            const mine: { safety: number; status: keyof typeof WORD }[] = s.id === 'belfry' ? hung?.checks ?? [] : analysis.checks.filter(c => CHECK_SECTION[c.part] === s.id), worst = mine.reduce<(typeof mine)[number] | undefined>((a, c) => (!a || c.safety < a.safety ? c : a), undefined)
            return <Fragment key={s.id}>{s.group !== list[i - 1]?.group && <h3>{s.group}</h3>}<button aria-current={s.id === section} onPointerEnter={() => hint(s.id, showsSection(s.id))} onFocus={e => { if (e.target.matches(':focus-visible')) hint(s.id, showsSection(s.id)) }} onBlur={unpoint} onClick={() => setSection(s.id)}><span>{s.name}</span>{worst && <i data-status={worst.status} title={`${WORD[worst.status]}, margin ${margin(worst.safety)}`}>{margin(worst.safety)}</i>}</button></Fragment>
          })}
        </nav>
        {!quiet && <><div className="switches">{showing}</div><div className="files">{filing.map(f => <Button key={f.id} disabled={f.disabled} onClick={f.act}>{f.label}</Button>)}</div></>}
      </aside>

      <aside className="panel right" onPointerOver={point} onPointerLeave={unpoint} onFocus={point} onBlur={unpoint}>
        {card}
        {section === 'lighting' ? <Suspense><LightingPanel value={lighting} lights={lights} viewer={viewer.current} time={sky} group={rig.group} lamp={rig.lamp} aiming={rig.aim} meter={meter} onGroup={group => setRig({ group, lamp: null, aim: false })} onLamp={lamp => setRig(r => ({ ...r, lamp, aim: false }))} onAiming={aim => setRig(r => ({ ...r, aim }))} onMeter={setMeter} onHour={hour => setTime(t => ({ ...t, hour }))} onModel={() => { if (view !== 'model') setView('model') }} onChange={setLighting} /></Suspense> : section === 'land' ? <LandPanel value={land} design={built} hold={hold} using={digging} brushes={brushes} onChange={dig} onHold={setHold} onUse={on => { setUsing(on); if (on && view !== 'model') setView('model') }} undo={ground.undo} redo={ground.redo} revision={ground.revision + revision} onSoil={() => setSection('ground')} /> : section === 'masonry' ? <MasonryPanel value={masonry} design={design} worst={analysis.worst} onChange={m => { setMasonry(m); setVerdict(null) }} /> : section === 'heights' ? <HeightsPanel value={heights} design={built} onChange={setHeights} onWalk={() => setView('walk')} /> : section === 'chapels' ? <ChapelsPanel value={chapels} design={design} checks={scope === 'church' ? analysis.checks.filter(c => CHECK_SECTION[c.part] === 'chapels') : []} onChange={f => { setChapels(f); setVerdict(null) }} onSaints={() => setSection('saints')} onCrypt={() => { setScope('church'); setView('walk'); requestAnimationFrame(() => viewer.current?.descend()) }} /> : section === 'seating' && people ? <SeatingPanel value={seating} church={built} seats={people} at={bench} onChange={setSeating} onChurch={change} onSit={(x, z, sitting) => { setView('walk'); requestAnimationFrame(() => viewer.current?.sitAt(x, z, sitting)) }} /> : section === 'sanctuary' && altared ? <SanctuaryPanel value={sanctuary} church={built} onChange={setSanctuary} onChurch={change} onStand={(x, z, kneeling) => { setView('walk'); requestAnimationFrame(() => viewer.current?.sitAt(x, z, kneeling)) }} onSee={() => { setView('walk'); requestAnimationFrame(() => viewer.current?.sitAt(0, 2, false)) }} /> : section === 'labyrinth' ? <LabyrinthPanel design={built} covered={!!people && seating.maze === 'covered' && people.blocks.some(b => b.rows.length > 0)} meaning={<Meanings def={def} design={design} onChange={replace} />} onChange={replace} onSee={() => { if (view !== 'model') setView('model'); requestAnimationFrame(() => viewer.current?.seekLabyrinth()) }} onWalk={() => { setView('walk'); setTimeout(() => viewer.current?.lead('maze'), 80) }} /> : section === 'belfry' ? <BelfryPanel value={whole} towersFor={towersFor} judge={steadies} onChange={reshapeTowers} onPreview={tryTowers} onSee={where => { if (view !== 'model') setView('model'); requestAnimationFrame(() => viewer.current?.seekBelfry(where)) }} onRing={on => viewer.current?.swing(on)} sound={bellsound} /> : section === 'organ' ? <Suspense fallback={<Panel title="Organ"><p className="fact">Fetching the organ.</p></Panel>}><OrganPanel value={organ} church={design} souls={people?.people} onChange={setOrgan} sound={organsound} space={() => viewer.current?.space() ?? null} onSee={() => { if (view !== 'model') setView('model'); requestAnimationFrame(() => viewer.current?.seekOrgan()) }} /></Suspense> : section === 'mosaic' && viewer.current ? <Suspense fallback={<Panel title="Mosaic"><p className="fact">Fetching the mosaics.</p></Panel>}><MosaicSide viewer={viewer.current} value={mosaic} onChange={setMosaic} at={surface} /></Suspense> : <Panel key={section} title={def.name} about={def.note} meaning={hasMeaning(def) && <Meanings key={`${section}${one ? one.place : ''}`} def={def} design={shaped} onChange={one ? reshape : replace} />}>
        {scope === 'church' && concerns(part, section) && <Alone own={part} alone={!!one} onAlone={setSingle} design={design} onOwn={own => replace({ own })} />}
        {section === 'rose' && flag('tracery') && <TraceryPanel design={design} onChange={replace} />}
        <Models section={section} design={shaped} now={analysis} judge={p => judge(one ? { ...design, own: withPatch(design, one, p) } : { ...design, ...p })} onChoose={p => { if (one) shapeOne(p); else change(p); setRevision(r => r + 1) }} />
        {section === 'waves' && <WavePlan design={design} onChange={(p, done) => { change(p); if (done) setRevision(r => r + 1) }} />}
        {section === 'light'
          ? <SunDials key="light" time={time} bays={bays} onTime={setTime} onBays={setBays} />
          : <Dials key={`${section}-${revision}-${design.scheme === 'free'}-${one ? one.set + one.place : ''}`} section={def} design={shaped} onChange={one ? shapeOne : change} />}
        <DialSheet />
        {section === 'light' && real && <p className="fact">{real.lat === undefined ? 'The sun follows the way the church is turned on its site.' : `The sun follows the site: latitude ${real.lat.toFixed(2)}°, with the altar at ${real.turn.toFixed(0)}° from north. The place above is not used.`}</p>}
        {section === 'bay' && <><Facts items={[['Vault height', `${(dims.H / PIED).toFixed(0)} pieds, ${dims.H.toFixed(1)} m`]]} />
          <div className="fact">{quiet ? <>Drag any gold line to reshape it.<Hint about="the gold lines">{design.scheme === 'free' ? '' : `The vault is ${RULE[design.scheme]}. `}The storeys follow the lines. Hold Option to move freely, and press Esc to put a line back.</Hint></> : <>{design.scheme === 'free' ? '' : `The vault is ${RULE[design.scheme]}. `}Drag any gold line in the drawing to change the proportions. The storeys follow. Hold Option to move freely, and press Esc to put it back.</>}{bent && <> <Button onClick={straighten}>Even out the lines</Button></>}</div></>}
        {section === 'waves' && <WaveFacts design={design} />}
        {section === 'dome' && <DomeFacts design={design} />}
        {section === 'within' && <Within design={design} scope={scope} belfry={flag('belfry') ? belfry : null} onChange={replace} onShow={() => setView('section')} />}
        {section === 'saints' && viewer.current && <SaintsPanel viewer={viewer.current} chosen={saint} onChoose={setSaint} design={design} onChange={change} />}
        <Exact def={def} design={shaped} onChange={one ? reshape : type} />
        {scope === 'church' && !one && <Standing design={design} onOwn={own => replace({ own })} />}
        </Panel>}
      </aside>

      <footer className="verdict" data-status={verdict ? (verdict.fell ? 'fails' : verdict.analysis.status) : analysis.status}>
        {verdict ? <>
          <div><b>{verdict.fell ? `It fell. ${verdict.analysis.worst.label} gave way first.` : verdict.analysis.status === 'risk' ? 'It stands, but only just.' : 'It stands.'}</b><p>{verdict.fell || verdict.analysis.status === 'risk' ? `${verdict.analysis.worst.why} ${verdict.analysis.worst.fix}` : `Its own weight and a storm of ${design.wind} km/h pass safely to the ground. The least margin is ${margin(verdict.analysis.safety)}, in: ${verdict.analysis.worst.label.toLowerCase()}.`}</p></div>
          <div className="row">{verdict.analysis.status !== 'stands' && fix}<Button onClick={rebuild}>{verdict.fell ? 'Rebuild' : 'Close'}</Button></div>
        </> : mendedNow ? <>
          <div><b><Status state={analysis.status} />{mendedNow.sound ? `Fixed. Every part now stands, with a margin of ${margin(analysis.safety)}` : `Better, but not sound. ${analysis.worst.label}: margin ${margin(analysis.safety)}`}</b><p>{mendedNow.text ? `${mendedNow.text}.` : 'Nothing that keeps your proportions would help.'}{!mendedNow.sound && ` ${analysis.worst.fix}`}</p></div>
          <div className="row"><Button onClick={() => { replace(mendedNow.before); if (mendedNow.chapels) setChapels(mendedNow.chapels[0]) }}>Undo</Button><Button onClick={() => setMended(null)}>Keep</Button></div>
        </> : <>
          <div><b><Status state={analysis.status} />{WORD[analysis.status]}. {analysis.worst.label}: margin {margin(analysis.safety)}{quiet && <Hint about="the margin">{EDGE}</Hint>}</b>{(!quiet || analysis.status !== 'stands') && <p>{analysis.status === 'stands' ? EDGE : `${analysis.worst.why} ${analysis.worst.fix}`}</p>}</div>
          <div className="row">{analysis.status !== 'stands' && fix}<Button onClick={() => setSection(CHECK_SECTION[analysis.worst.part])}>Show part</Button></div>
        </>}
      </footer>

      {view === 'walk' && !rendering && viewer.current && <WalkBar viewer={viewer.current} time={sky} onTime={setHour} light={light} locked={locked} ring={ring} organ={flag('organ') ? organ : null} />}
      {guide && <div className="guide" data-snapped={guide.snapped} style={{ left: guide.x, top: guide.y }}><b>{guide.name}</b><span>{guide.ratio}</span><small>{guide.size}</small></div>}
      {notice && <p className="notice" role="status">{notice}</p>}
      {rendering && viewer.current && <RenderPanel viewer={viewer.current} onClose={() => setRendering(false)} />}
      <Compare judge={judge} open={comparing} onOpen={setComparing} design={design} versions={versions} onLoad={v => { replace(v.design); take(v); setComparing(false) }} onDelete={id => setVersions(v => v.filter(x => x.id !== id))} onRename={(id, name) => setVersions(v => v.map(x => (x.id === id ? { ...x, name } : x)))} />
    </div>
  )
}

/** The walk's own sound, fetched only once a part that is heard is opened. It stays silent until a click. */
function useSound(wanted: boolean) {
  const [sound, setSound] = useState<Sound | null>(null)
  useEffect(() => {
    if (!wanted) return
    let gone = false, mine: { dispose(): void } | null = null
    void import('../sound').then(({ Sound }) => { if (gone) return; const s = new Sound(); mine = s; setSound(s) }).catch(e => console.error(e))
    return () => { gone = true; mine?.dispose(); setSound(null) }
  }, [wanted])
  return sound
}

/** Any value may be typed, in pieds, past the span of its slider. */
function Exact({ def, design, onChange }: { def: (typeof SECTIONS)[number]; design: BayDesign; onChange: (p: Partial<BayDesign>) => void }) {
  const rows = def.controls.filter(c => c.kind !== 'choice')
  if (!rows.length) return null
  return (
    <Disclosure className="exact" label="Exact values" hint="Type any value, past what the period built if you like.">
      {rows.map(c => {
        const v = design[c.key] as number, [least, most] = periodOf(c.key) ?? c.range
        return <NumberField key={c.key} label={c.label} value={v} step={c.kind === 'count' ? 1 : 0.01} unit={c.kind === 'length' ? metres(v) : c.kind === 'number' ? c.unit : ''} beyond={'later' in c && c.later ? (c.kind === 'length' && v ? 'Later than High Gothic work' : undefined) : !('free' in c) && (v < least || v > most) ? `High Gothic work runs from ${least} to ${most}` : undefined} onCommit={n => onChange({ [c.key]: clamp(c.key, n) })} />
      })}
    </Disclosure>
  )
}

function Compare({ judge, open, onOpen, design, versions, onLoad, onDelete, onRename }: { judge: (d: BayDesign, chapels?: ChapelsDesign, masonry?: MasonryDesign) => Analysis; open: boolean; onOpen: (o: boolean) => void; design: BayDesign; versions: Version[]; onLoad: (v: Version) => void; onDelete: (id: string) => void; onRename: (id: string, n: string) => void }) {
  const cols = useMemo(() => (open ? [{ id: 'now', name: 'Now', design, chapels: undefined, masonry: undefined }, ...versions].map(v => ({ ...v, a: judge(v.design, v.id === 'now' ? undefined : v.chapels ?? CHAPELS_DEFAULT, v.id === 'now' ? undefined : v.masonry ?? MASONRY_DEFAULT), g: derive(v.design) })) : []), [open, design, versions, judge])
  const controls = SECTIONS.flatMap(s => s.controls), rows = controls.filter(c => new Set(cols.map(v => String(v.design[c.key]))).size > 1)
  const show = (v: BayDesign[keyof BayDesign], c: (typeof controls)[number]) => (c.kind === 'choice' ? c.options.find(o => o.value === v)?.label : c.kind === 'length' ? `${v} (${metres(v as number)})` : String(v))
  return (
    <Modal title="Versions" about="Only the choices that differ are listed. Lengths are in pieds, with metres beside them." open={open} onOpen={onOpen}>
        <div className="table"><table>
          <thead><tr><th />{cols.map(v => <th key={v.id}>{v.id === 'now' ? 'Now' : <input aria-label="Version name" value={v.name} onChange={e => onRename(v.id, e.target.value)} />}</th>)}</tr></thead>
          <tbody>
            <tr><th>Verdict</th>{cols.map(v => <td key={v.id}><i data-status={v.a.status} />{WORD[v.a.status]}, {margin(v.a.safety)}</td>)}</tr>
            <tr><th>Weakest part</th>{cols.map(v => <td key={v.id}>{v.a.worst.label}</td>)}</tr>
            <tr><th>Vault height</th>{cols.map(v => <td key={v.id}>{v.g.H.toFixed(1)} m</td>)}</tr>
            {rows.filter(c => c.key !== 'vaultHeight').map(c => <tr key={c.key}><th>{SECTIONS.find(s => s.controls.includes(c))!.name}: {c.label.toLowerCase()}</th>{cols.map(v => <td key={v.id}>{show(v.design[c.key], c)}</td>)}</tr>)}
            <tr><th />{cols.map(v => <td key={v.id}>{v.id !== 'now' && <><Button onClick={() => onLoad(versions.find(x => x.id === v.id)!)}>Open</Button> <Button onClick={() => onDelete(v.id)}>Delete</Button></>}</td>)}</tr>
          </tbody>
        </table></div>
    </Modal>
  )
}

const STAGE = { building: 'Measuring every stone', compiling: 'Preparing the light', rendering: 'Following the light', denoising: 'Clearing the grain', done: 'Finished', failed: 'The render could not be made' } as const
const QUALITY = [{ value: '48', label: 'Sketch' }, { value: '200', label: 'Good' }, { value: '800', label: 'Finest' }]

function RenderPanel({ viewer, onClose }: { viewer: Viewer; onClose: () => void }) {
  const [quality, setQuality] = useState('200'), [state, setState] = useState<StillState>({ stage: 'building', progress: 0, samples: 0 }), still = useRef<Still | null>(null)
  useEffect(() => {
    let gone = false, mine: Still | null = null
    setState({ stage: 'building', progress: 0, samples: 0 })
    void import('../view/still').then(async ({ Still }) => {
      if (gone) return
      mine = still.current = new Still(viewer); mine.onState = s => { if (!gone) setState(s) }
      await mine.start(Number(quality), true)
    }).catch(e => { console.error(e); if (!gone) setState(s => ({ ...s, stage: 'failed' })) })
    return () => { gone = true; mine?.stop(); still.current = null }
  }, [viewer, quality])
  const total = Number(quality), part = state.stage === 'done' ? 1 : state.stage === 'rendering' ? Math.min(1, state.samples / total) : state.progress
  return (
    <div className="render" role="dialog" aria-label="Render">
      <div><b>{STAGE[state.stage]}</b><small>{state.stage === 'rendering' ? `${state.samples} of ${total} passes` : state.stage === 'failed' ? 'Try again, or a smaller window.' : ''}</small></div>
      <progress max={1} value={part} />
      <Segmented label="Quality" value={quality} options={QUALITY} onChange={setQuality} />
      <Button variant="primary" disabled={state.samples < 1 && state.stage !== 'done'} onClick={async () => { const b = await still.current?.png(); if (b) download('cathedral.png', b) }}>Save image</Button>
      <Button onClick={onClose}>Back</Button>
    </div>
  )
}
