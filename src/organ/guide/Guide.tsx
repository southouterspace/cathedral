import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Course, Glossary, Listen, Options, Page, Row, type CoursePage } from '../../guide/Course'
import { Button, Disclosure, Notice, Slider, SwitchRow, TextField } from '../../ui/kit'
import type { BayDesign } from '../../model/params'
import { lay } from '../../model/plan'
import type { Sound, SpaceAt } from '../../sound'
import { checkOrgan } from '../check'
import type { OrganDesign } from '../design'
import { Elevation } from '../Drawing'
import '../organ.css'
import { layoutOrgan } from '../layout'
import { placeIn, type Seat } from '../listen'
import { PIECES } from '../pieces'
import { OrganPlayer, suits } from '../player'
import { KINDS, stopName } from '../stops'
import { ADVICE_URL, commission, places, ranksFor, seatsIn, wishFor, type Wish } from './commission'
import { BLESSING, LESSONS, TEACH, WORDS, type Hear } from './lessons'
import { Picture } from './Pictures'

type Choice<K extends 'work' | 'place' | 'voice' | 'hush' | 'tuning' | 'crown'> = { value: Wish[K]; label: string; line: string }
const STEPS: CoursePage[] = [
  { id: 'work', name: 'Its work', title: 'What is its first work?', line: 'Every organ does all three. This decides what it gets first.', more: ['The Council said the organ adds “a wonderful splendor to the Church’s ceremonies”. The splendour serves the rite, so the song of the people or the choir usually comes first.'], source: { text: 'Instruction on music in the liturgy, 1967', url: 'https://vatican.va/archive/hist_councils/ii_vatican_council/documents/vat-ii_instr_19670305_musicam-sacram_en.html' } },
  { id: 'place', name: 'Its place', title: 'Where will it stand?', line: 'High, and with nothing in front of it.', more: ['The Roman Missal asks for a place where it can sustain the singing of choir and people, and be heard by all when it plays alone.', 'Keep the singers close to it. Sound takes time to cross a great church.'], source: { text: 'General Instruction of the Roman Missal, 313', url: BLESSING } },
  { id: 'souls', name: 'Its size', title: 'How many people will it lead?', line: 'The number of pipes follows the number of people.', more: ['We count one seat to each square metre of the nave, and take the middle of what American builders advise.', 'Their table ends at a thousand seats. More is not better: a smaller organ, beautifully made, is the greater gift.'], source: { text: 'Associated Pipe Organ Builders of America', url: ADVICE_URL } },
  { id: 'voice', name: 'Its voice', title: 'What voice should it have?', line: 'Listen to each, and trust your ears.', more: ['This sets the width of the pipes, the wind and the kind of principals. Everything can be changed later.'] },
  { id: 'hush', name: 'Its quiet', title: 'What is heard in the stillness?', line: 'For Communion, and before the Blessed Sacrament.', more: ['An organ is judged by its softest stop as much as by its loudest.', 'In Lent the organ only supports the singing, so these stops matter most then.'], source: { text: 'General Instruction of the Roman Missal, 313', url: BLESSING } },
  { id: 'temper', name: 'Its tuning', title: 'How shall it be tuned?', line: 'If in doubt, take the first.', more: ['The tuner can change this without touching anything else, so it is the easiest choice to go back on.'] },
  { id: 'case', name: 'Its case', title: 'What will people see?', line: 'Oak gathers the sound and sends it forward.', more: ['Painted shutters can be closed in Lent, as altarpieces were.', 'Gilding catches candlelight. Put it where the carving is deepest.'] },
  { id: 'words', name: 'Its dedication', title: 'To whom is it given?', line: 'These words go on its papers.', more: ['Bach signed his scores S.D.G., Soli Deo gloria: to God alone be glory.'] },
]
const WORK: Choice<'work'>[] = [{ value: 'people', label: 'Lead the people', line: 'A strong, clear chorus.' }, { value: 'choir', label: 'Support choir and chant', line: 'Gentle stops first.' }, { value: 'feasts', label: 'Crown the great feasts', line: 'Trumpets come early.' }]
const PLACE: Choice<'place'>[] = [{ value: 'west', label: 'West gallery', line: 'Over the doors, facing the altar. Holds the largest organ.' }, { value: 'nest', label: 'On the nave wall', line: 'Small, and close to the people.' }, { value: 'choir', label: 'Beside the choir', line: 'Near the singers.' }]
const VOICE: Choice<'voice'>[] = [{ value: 'singing', label: 'Singing', line: 'Mild, like a human voice. After Italy.' }, { value: 'clear', label: 'Clear', line: 'Bright, every line distinct. After Hamburg.' }, { value: 'warm', label: 'Warm', line: 'Broad and deep. After Rouen.' }]
const HUSH: Choice<'hush'>[] = [{ value: 'flutes', label: 'Flutes', line: 'Round and still.' }, { value: 'strings', label: 'Strings', line: 'A soft shimmer.' }, { value: 'reed', label: 'Oboe', line: 'One voice, singing alone.' }]
const TUNING: Choice<'tuning'>[] = [{ value: 'every', label: 'Good in every key', line: 'Vallotti. Common chords sweetest.' }, { value: 'chant', label: 'Purest for chant', line: 'Meantone. Far keys sound sour.' }, { value: 'equal', label: 'Equal', line: 'Matches a piano.' }]
const CROWN: Choice<'crown'>[] = [{ value: 'pinnacles', label: 'Pinnacles', line: 'Gothic, like the church.' }, { value: 'pediment', label: 'Urns and scrolls', line: 'Later, and richer.' }, { value: 'lantern', label: 'Small domes', line: 'French, 1700s.' }]
const DEDICATIONS = ['Soli Deo gloria', 'Praise him with strings and organs. Psalm 150', 'Let every spirit praise the Lord. Psalm 150']
const GROUPS = [{ name: 'Learn', pages: LESSONS }, { name: 'Build', pages: [...STEPS, { id: 'yours', name: 'Your organ' }] }, { name: 'Look up', pages: [{ id: 'glossary', name: 'Words' }] }]
const ROLE: Record<string, string> = { principal: 'leads', flute: 'gentle', string: 'soft', reed: 'festive', mixture: 'brightens' }
/** Where one was, and what was answered, while the program is open. */
const kept: { page: string; wish: Wish | null } = { page: 'why', wish: null }

export interface GuideProps { church: BayDesign; /** How many sing in the nave, where the seating has been laid out. */ souls?: number; sound: Sound | null; space: () => SpaceAt | null; onTake: (o: OrganDesign, then?: 'office' | 'see') => void; onClose: () => void; canSee: boolean }
/** From no knowledge at all to an organ that fits the church: nine things to hear, then eight plain questions. */
export function Guide({ church, souls, sound, space, onTake, onClose, canSee }: GuideProps) {
  const plan = useMemo(() => lay(church), [church]), [page, setPage] = useState(kept.page), [wish, setWish] = useState<Wish>(() => kept.wish ?? wishFor(plan, souls)), [hearing, setHearing] = useState(-1), [waiting, setWaiting] = useState(false), [trouble, setTrouble] = useState(''), [seat, setSeat] = useState<Seat>('nave')
  const late = useDeferredValue(wish), organ = useMemo(() => commission(late, church, plan), [late, church, plan]), look = useMemo(() => checkOrgan(organ, church, plan), [organ, church, plan]), set = (p: Partial<Wish>) => { halt(); setWish(w => ({ ...w, ...p })) }
  useEffect(() => { kept.page = page; kept.wish = wish }, [page, wish])
  const player = useRef<OrganPlayer | null>(null), run = useRef(0)
  useEffect(() => () => { player.current?.dispose(); player.current = null }, [sound])
  function halt() { run.current++; player.current?.stop(); setHearing(-1); setWaiting(false) }
  const go = (id: string) => { halt(); setPage(id) }
  const play = async (i: number, o: OrganDesign, where: Seat, f: (p: OrganPlayer) => Promise<void>) => {
    if (hearing === i) return halt()
    halt(); if (!sound) return
    const mine = ++run.current; setHearing(i); setWaiting(true); setTrouble('')
    try {
      const p = (player.current ??= new OrganPlayer(sound, o)); p.setOrgan(o); p.box(1); placeIn(sound, space(), where, o === organ ? look.layout : layoutOrgan(o, church, plan), plan); await sound.start(); await p.ready()
      if (mine !== run.current) return
      setWaiting(false); await f(p)
    } catch (e) { console.error(e); if (mine === run.current) setTrouble('The organ could not be sounded.') }
    if (mine === run.current) { setHearing(-1); setWaiting(false) }
  }
  // Seats that were set out are counted. Without them the floor of the nave is measured.
  const many = souls === undefined ? seatsIn(plan) : Math.round(souls / 10) * 10, found = STEPS.find(s => s.id === page), step = found?.id === 'souls' && souls !== undefined ? { ...found, more: ['We count the places you have laid out for the people, without the choir and the clergy, and take the middle of what American builders advise.', ...(found.more ?? []).slice(1)] } : found
  const lesson = LESSONS.find(l => l.id === page), piece = PIECES.filter(p => suits(p, organ)).sort((a, b) => Number(b.for === organ.style) - Number(a.for === organ.style))[0]
  const listen = (i: number, say: string, f: () => void) => <Listen key={say} say={say} on={hearing === i} waiting={waiting} disabled={!sound} onClick={f} />
  const lessonPlay = (h: Hear, i: number) => listen(i, h.say, () => void play(i, h.organ ?? TEACH, h.seat ?? 'nave', p => p.perform(h.acts())))
  const mine = listen(0, 'Hear your organ', () => void play(0, organ, seat, p => p.play(piece))), sum = look.sum, advice = ranksFor(wish.souls), short = page === 'souls' && sum.ranks < advice.low
  const answer: Record<string, () => ReactNode> = {
    work: () => <Options label="Its work" list={WORK} value={wish.work} first="people" onPick={work => set({ work })} />,
    place: () => <Options label="Its place" list={PLACE} value={wish.place} first={places(plan).first} onPick={place => set({ place })} />,
    souls: () => <><Slider label="People" show={String(wish.souls)} min={100} max={1000} step={10} value={wish.souls} onChange={souls => set({ souls })} /><p>{sum.ranks} ranks. Builders advise {advice.low} to {advice.high}.</p>{many > 1000 && souls !== undefined && <p>Your church holds about {many}, more than the builders’ table reaches.</p>}{many !== wish.souls && many >= 100 && many <= 1000 && <Row><Button onClick={() => set({ souls: many })}>{souls === undefined ? 'Your nave seats' : 'Your church holds'} about {many}</Button></Row>}{short && <Notice actions={wish.place !== 'west' && <Button onClick={() => set({ place: 'west' })}>Use the west gallery</Button>}>This is the most that stands well {wish.place === 'nest' ? 'on the wall' : 'there'}.</Notice>}</>,
    voice: () => <><Options label="Its voice" list={VOICE} value={wish.voice} onPick={voice => set({ voice })} /></>,
    hush: () => <Options label="Its quiet" list={HUSH} value={wish.hush} onPick={hush => set({ hush })} />,
    temper: () => <Options label="Its tuning" list={TUNING} value={wish.tuning} first="every" onPick={tuning => set({ tuning })} />,
    case: () => <><Options label="Crown" list={CROWN} value={wish.crown} first="pinnacles" onPick={crown => set({ crown })} />{([['gilding', 'Gilding'], ['carving', 'Carving']] as const).map(([k, n]) => <Slider key={k} label={n} min={0} max={1} step={0.05} value={wish[k]} onChange={v => setWish(w => ({ ...w, [k]: v }))} />)}<SwitchRow label="Painted shutters" checked={wish.wings} onChange={wings => set({ wings })} /></>,
    words: () => <><TextField label="Dedication" placeholder="Soli Deo gloria" maxLength={160} value={wish.words} onCommit={words => set({ words })} /><Row>{DEDICATIONS.map(w => <Button key={w} onClick={() => set({ words: w })}>{w}</Button>)}</Row></>,
  }
  const quiet = (p: OrganPlayer) => { const d = organ.divisions.find(q => q.id === 'swell') ?? organ.divisions[0], find = (...k: string[]) => d.stops.filter(s => k.includes(s.kind)).map(s => s.id), ids = wish.hush === 'strings' ? find('celeste', 'salicional') : wish.hush === 'reed' ? find('oboe') : find('gedackt', 'bourdon', 'chimney'); return p.perform([{ at: 0, do: 'draw', stops: ids.length ? ids : [d.stops[0].id], couplers: [] }, ...[[60, 64, 67, 72], [57, 60, 65, 72], [59, 62, 67, 71], [60, 64, 67, 72]].flatMap((c, i) => c.flatMap(key => [{ at: 0.1 + i * 2.2, do: 'on' as const, div: d.id, key }, { at: 2.2 + i * 2.2 + (i === 3 ? 1.5 : 0), do: 'off' as const, div: d.id, key }])).sort((a, b) => a.at - b.at)]) }

  return <Course title="Organ guide" groups={GROUPS} page={page} done="yours" onPage={go} onClose={onClose} next={q => (q === 'room' ? 'Build yours' : undefined)}>
    {lesson && <Page of={lesson} picture={<Picture id={lesson.picture} lit={hearing} />}><Row>{lesson.hear.map(lessonPlay)}</Row></Page>}
    {step && <Page of={step} picture={<figure className="organ"><Elevation o={organ} l={look.layout} label="Your organ as it stands" /><figcaption>{sum.count} stops, {sum.pipes.toLocaleString('en')} pipes</figcaption></figure>}>{answer[step.id]()}{step.id === 'hush' ? <Row>{listen(0, 'Hear it softly', () => void play(0, organ, seat, quiet))}</Row> : !['words', 'case'].includes(step.id) && <Row>{mine}</Row>}</Page>}
    {page === 'yours' && <><header><h2>Your organ</h2><p className="say">{wish.words || `${sum.count} stops, ${sum.pipes.toLocaleString('en')} pipes. ${look.status === 'stands' ? 'It fits your church.' : 'One thing wants care.'}`}</p></header>
      <Row>{mine}{(['nave', 'crossing', 'choir'] as Seat[]).map(s => <Button key={s} aria-pressed={seat === s} onClick={() => { halt(); setSeat(s) }}>{{ nave: 'From the nave', crossing: 'The crossing', choir: 'The choir', bench: '' }[s]}</Button>)}</Row>
      <div className="two"><div className="lists">{organ.divisions.map(d => <section key={d.id}><h3>{d.name}</h3><ul>{d.stops.map(s => <li key={s.id} title={KINDS[s.kind].about}><span>{stopName(s)}</span><small>{s.feet >= 16 ? 'deep' : ROLE[KINDS[s.kind].family]}</small></li>)}</ul></section>)}</div><figure className="organ"><Elevation o={organ} l={look.layout} label="Your organ" /></figure></div>
      <Row><Button variant="primary" onClick={() => onTake(organ, canSee ? 'see' : undefined)}>Put it in the church</Button><Button onClick={() => onTake(organ, 'office')}>Refine it in the drawing office</Button></Row>
      <Disclosure label="Before it is finished"><ol><li>Walk the church while it plays. Can you still hear people sing?</li><li>Hear the softest stop from the farthest seat.</li><li>Let an organist play it, and an organ builder read its papers.</li><li>A real one is blessed before it is used in the liturgy. <a href={BLESSING} target="_blank" rel="noreferrer">Roman Missal, 313</a></li></ol></Disclosure></>}
    {page === 'glossary' && <Glossary words={WORDS} />}
    {trouble && <Notice>{trouble}</Notice>}
  </Course>
}
