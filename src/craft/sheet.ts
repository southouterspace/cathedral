import { createCanvas } from '@napi-rs/canvas'
import type { P2 } from '../build/mesh'
import { moved, pathOf } from '../tracery/hand'
import { nameOf, namedLines, readBoard } from '../tracery/moves'
import { shade } from '../tracery/relief'
import { turns } from '../tracery/solve'
import { drawingOf, halfOf } from './tracery'
import type { Work } from './work'

/** A picture of a drawing for whoever has no screen: the carved stone on the left, and the same lines with their names on the right. Null where nothing is drawn. Only for the command line. */
export function sheet(w: Work, on: string, size = 900): Buffer | null {
  const d = drawingOf(w, on); if (!d) return null
  const { t, s } = d, R = halfOf(w, on), c = createCanvas(size * 2, size), g = c.getContext('2d'), k = size / 2.12, to = ([x, y]: P2, left = 0): P2 => [left + size / 2 + x * k, size / 2 - y * k]
  const trace = (p: P2[], left: number, shut = false) => { g.beginPath(); p.forEach((q, i) => { const [x, y] = to(q, left); if (i) g.lineTo(x, y); else g.moveTo(x, y) }); if (shut) g.closePath() }
  g.fillStyle = '#12161c'; g.fillRect(0, 0, size, size); g.fillStyle = '#f6f1e6'; g.fillRect(size, 0, size, size)
  const stone = createCanvas(size, size), q = stone.getContext('2d'), image = q.createImageData(size, size); image.data.set(shade(t, s, size, R)); q.putImageData(image, 0, 0); g.drawImage(stone, 0, 0)
  g.beginPath(); g.arc(size / 2, size / 2, (1 + s.half) * k + 4, 0, 7); g.lineWidth = 8; g.strokeStyle = '#12161c'; g.stroke()
  for (const h of s.cells.flatMap(c => c.holes)) { trace(h, 0, true); g.fillStyle = '#1d2c4b'; g.fill(); g.strokeStyle = '#57503f'; g.lineWidth = 1.5; g.stroke() }
  const hues = ['#9c2f1b', '#1b5a9c', '#2b7a3b', '#7a3b8c', '#a8741a', '#17807f', '#b0407a', '#4c4c9c']
  for (const h of s.cells.flatMap(c => c.holes)) { trace(h, size, true); g.fillStyle = '#e6dfcf'; g.fill() }
  const lines = namedLines(t), f = turns(t), label = (text: string, [x, y]: P2, hue: string, px = 15) => { g.font = `${px}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(text).width + 6; g.fillStyle = '#f6f1e6e6'; g.fillRect(x - w / 2, y - px * 0.6, w, px * 1.2); g.fillStyle = hue; g.fillText(text, x, y) }
  // The line that is named is drawn strongly, and its copies lightly.
  lines.forEach((l, i) => { const hue = i ? hues[(i - 1) % hues.length] : '#5c5340'; g.strokeStyle = hue; for (const [j, m] of (i ? f : f.slice(0, 1)).entries()) { g.globalAlpha = j ? 0.3 : 1; g.lineWidth = j ? 1.5 : 3; trace(pathOf(moved(l.s, m)), size); g.stroke() } g.globalAlpha = 1 })
  g.setLineDash([8, 6]); g.strokeStyle = '#e02010'; g.lineWidth = 4; for (const p of s.loose) { trace(p, size); g.stroke() } g.setLineDash([])
  lines.forEach((l, i) => { if (!i) return; const p = pathOf(l.s), at = to(p[Math.floor((p.length * (0.18 + (i % 4) * 0.11)) % p.length)], size); label(l.name, at, hues[(i - 1) % hues.length]) })
  for (const x of readBoard(t, s, R).crossings) { const m = /^(.+)@(.+)$/.exec(x.at), a = m ? (Number(m[1]) * Math.PI) / 180 : 0, r = m ? Number(m[2]) : 0, [X, Y] = to([Math.sin(a) * r, Math.cos(a) * r], size); g.beginPath(); g.arc(X, Y, 4, 0, 7); g.fillStyle = '#201c14'; g.fill(); g.font = '12px sans-serif'; g.textAlign = 'left'; g.fillText(nameOf([Math.sin(a) * r, Math.cos(a) * r]), X + 6, Y - 7) }
  return c.toBuffer('image/png')
}
