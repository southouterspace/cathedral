import type { Viewer } from '../view/viewer'

/** The longest side of a saved picture, in pixels. */
const LONG = 3200
/** The sheet as it lies on the screen, with its marks, drawn again large enough to print. */
export async function picture(v: Viewer, marks: SVGSVGElement, room: { x0: number; x1: number; y0: number; y1: number }): Promise<Blob> {
  await v.laid()
  const box = marks.getBoundingClientRect(), x = Math.round(room.x0), y = Math.round(Math.min(room.y0, 56)), w = Math.round(room.x1 - x), h = Math.round(box.height - y), scale = LONG / Math.max(w, h)
  const out = document.createElement('canvas'); out.width = Math.round(w * scale); out.height = Math.round(h * scale)
  const g = out.getContext('2d')!, copy = marks.cloneNode(true) as SVGSVGElement, sheet = await createImageBitmap(await v.large(x, y, w, h, scale))
  g.drawImage(sheet, 0, 0, out.width, out.height); sheet.close()
  copy.querySelectorAll('[data-live], title').forEach(e => e.remove())
  for (const [k, q] of Object.entries({ xmlns: 'http://www.w3.org/2000/svg', viewBox: `${x} ${y} ${w} ${h}`, width: out.width, height: out.height })) copy.setAttribute(k, String(q))
  const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`
  await img.decode(); g.drawImage(img, 0, 0, out.width, out.height)
  return new Promise((yes, no) => out.toBlob(b => (b ? yes(b) : no(new Error('The picture could not be made.'))), 'image/png'))
}
