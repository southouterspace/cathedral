import { make, type Job, type Made } from './compose'

/** What is asked of a worker: one job, done quickly or in full, or the pictures it will need, fetched ahead of time. */
export interface Ask { id: number; job?: Job; quick?: number; base: string; files?: string[]; /** Done twice over and thrown away, since a browser runs work faster once it has done it. */ practice?: Job[]; /** Asks for a pause in long work, or ends it. */ hold?: boolean }
export interface Answer { id: number; made?: Made; error?: string }

const pictures = new Map<string, Promise<ImageBitmap>>()
const picture = (url: string, quick: boolean) => {
  const key = `${quick}${url}`; let p = pictures.get(key)
  if (!p) {
    // The quick state needs no more than 800 pixels across, which are drawn sooner and keep little memory.
    p = fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.blob() }).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', ...(quick && { resizeWidth: 800, resizeQuality: 'medium' as const }) }))
    p.catch(() => pictures.delete(key)); pictures.set(key, p)
  }
  return p
}
let held = false, seen = 0
/** Looks up from long work now and then, so that a request to pause is heard. */
const pause = () => (performance.now() - seen < 12 ? undefined : look())
const look = async () => { do await new Promise(y => setTimeout(y, held ? 8 : 0)); while (held); seen = performance.now() }
const post = self.postMessage as unknown as (m: Answer, t?: Transferable[]) => void
self.onmessage = async (e: MessageEvent<Ask>) => {
  const { id, job, base, quick = 0, files, practice, hold } = e.data
  if (hold !== undefined) { held = hold; return }
  try {
    for (const f of files ?? []) await picture(base + f, true).catch(() => undefined)
    for (const j of practice ? [...practice, ...practice] : []) await make(j, f => picture(base + f, true), 1)
    if (!job) return post({ id })
    const made: Made = await make(job, f => picture(base + f, quick > 0), quick, pause)
    post({ id, made }, made.kind === 'slabs' ? [made.slabs.colour.buffer, made.slabs.normal.buffer] : [made.laid.place.buffer, made.laid.colour.buffer])
  } catch (err) { post({ id, error: String((err as Error)?.stack ?? err) }) }
}
