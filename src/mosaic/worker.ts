import { make, type Job, type Made } from './compose'

const pictures = new Map<string, Promise<ImageBitmap>>()
const picture = (url: string) => {
  let p = pictures.get(url)
  if (!p) {
    p = fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.blob() }).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' }))
    p.catch(() => pictures.delete(url)); pictures.set(url, p)
  }
  return p
}
const post = self.postMessage as unknown as (m: unknown, t?: Transferable[]) => void
self.onmessage = async (e: MessageEvent<{ id: number; job: Job; base: string }>) => {
  const { id, job, base } = e.data
  try {
    const made: Made = await make(job, f => picture(base + f))
    post({ id, made }, made.kind === 'slabs' ? [made.slabs.colour.buffer, made.slabs.normal.buffer] : [made.laid.place.buffer, made.laid.colour.buffer])
  } catch (err) { post({ id, error: String((err as Error)?.stack ?? err) }) }
}
