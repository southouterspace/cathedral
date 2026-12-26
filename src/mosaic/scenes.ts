import { ART, type IconId } from '../view/iconArt'
import { Bench, type P, type Pot } from '../view/iconBench'
import { disc, INK, poly, type Brush } from './draw'

/** The glaziers' colours, as the smalti of a mosaicist: deep, middle and light. */
const SMALTI: Record<Pot, [string, string, string]> = {
  ruby: ['#6d1517', '#a82a20', '#d0644a'], blue: ['#172a63', '#2a53a0', '#6f9bcb'], deep: ['#101d4a', '#1f3b80', '#4c74b2'], sky: ['#33618c', '#6d9fc4', '#b5d2de'],
  gold: ['#80501f', '#c98f38', '#f0d186'], amber: ['#6a3c18', '#a8692c', '#d3a058'], green: ['#17412b', '#2f7550', '#7fb183'], olive: ['#38461f', '#6d7e3f', '#a9b377'],
  white: ['#7f8a8c', '#d8d4c4', '#f4efe2'], murrey: ['#3f1d35', '#71405f', '#a9788f'], rose: ['#7a3b42', '#b77779', '#dba9a0'], flesh: ['#8a4a35', '#dba98a', '#f3d9bf'], brown: ['#3a2015', '#744528', '#a67648'], steel: ['#46586a', '#8fa2b0', '#c8d3d8'],
}

/** The scenes of the glass, drawn again by a mosaicist: a gold ground, no lead, and every colour modelled in three tones. */
class Mosaicist extends Bench {
  constructor(private readonly b: Brush, seed: string) { super(b.c, seed) }
  /** Haloes and vessels are leaf; cloth of gold is glass, or it would be lost against the ground. */
  private leaf = false
  /** The leaf has a canvas of its own, which must move with the colours. */
  override at(x: number, y: number, draw: () => void, turn = 0, sx = 1, sy = Math.abs(sx)) { this.b.at(x, y, turn, sx, draw, sy) }
  override oval(x: number, y: number, rx: number, ry: number, pot: Pot, lead = 2.8) { this.leaf = pot === 'gold'; super.oval(x, y, rx, ry, pot, lead); this.leaf = false }
  override fold(d: string, w = 1.9) { this.brush(d, w * 3.4, 0.2); this.brush(d, w, 0.72) }
  override pane(p: P[], pot: Pot, lead = 2.8) {
    const [dark, colour, light] = SMALTI[pot], mid = this.leaf ? INK.gold : colour, path = poly(p); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
    for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    const w = x1 - x0, h = y1 - y0, size = Math.min(w, h)
    this.b.fill(path, mid)
    if (size > 5 && !this.leaf) this.b.within(path, () => {
      // Light falls from the upper left: a pale side, and a shaded one.
      this.b.at(size * 0.16, size * 0.1, 0, 1, () => this.b.line(path, light, size * 0.2)); this.b.at(-size * 0.1, -size * 0.06, 0, 1, () => this.b.line(path, dark, size * 0.13)); this.b.fill(disc((x0 + x1) / 2, (y0 + y1) / 2, w * 0.36, h * 0.4), mid)
    })
    if (lead) this.b.line(path, this.leaf ? INK.red : dark, Math.max(0.9, lead * 0.55))
  }
  override ground() { const b = this.b; b.fill(disc(0, 0, 100), INK.white); b.fill(disc(0, 0, 97.5), INK.red); b.fill(disc(0, 0, 88), INK.white); b.fill(disc(0, 0, 85.5), INK.gold)
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; b.fill(disc(Math.cos(a) * 92.7, Math.sin(a) * 92.7, i % 3 ? 1.5 : 3), i % 3 ? INK.white : i % 2 ? INK.green : INK.gold) }
    b.keep(disc(0, 0, 86)) }
  override finish() { this.b.line(disc(0, 0, 85), INK.white, 3) }
}

/** Lays out one scene of the salvation history as a roundel of radius r. */
export function scene(b: Brush, id: string, x: number, y: number, r: number) {
  const art = ART[id as IconId]; if (!art) return
  b.at(x, y, 0, r / 100, () => { const g = new Mosaicist(b, id); art(g); g.finish() })
}
