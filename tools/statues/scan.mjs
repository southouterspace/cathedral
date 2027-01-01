/**
 * Turns a scan of a real sculpture into the same light GLB as the carved statues.
 *   node scan.mjs <id> scan.stl height=1.76 [up=z yaw=0 near=120000]
 * `height` is in metres. `up=z` means the scan faces -y, `up=y` that it faces +z; `yaw` then turns it, in degrees.
 * A scan is all one stone, so it suits the bare finishes and not the painted ones.
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { bvhOf, REGIONS, shade, simplify, writeGlb } from './build.mjs'

const [id, file, ...rest] = process.argv.slice(2), o = { up: 'z', yaw: 0, near: 120000, ...Object.fromEntries(rest.map(a => a.split('='))) }
if (!(+o.height > 0)) throw new Error('say how tall it is: height=1.76')
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])

/** A binary STL repeats every corner for every face. Corners in the same place become one vertex. */
function readStl(file) {
  const b = readFileSync(file), faces = b.readUInt32LE(80)
  if (b.length < 84 + faces * 50) throw new Error(`${file} is cut short`)
  const size = 2 ** Math.ceil(Math.log2(faces * 2)), table = new Int32Array(size).fill(-1), bits = new Int32Array(faces * 9), idx = new Uint32Array(faces * 3)
  let n = 0, m = 0
  for (let f = 0; f < faces; f++) {
    const t = [0, 0, 0]
    for (let k = 0; k < 3; k++) {
      const at = 84 + f * 50 + 12 + k * 12, x = b.readInt32LE(at), y = b.readInt32LE(at + 4), z = b.readInt32LE(at + 8)
      let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791); h = (h ^ (h >>> 15)) & (size - 1)
      while (table[h] >= 0 && (bits[table[h] * 3] !== x || bits[table[h] * 3 + 1] !== y || bits[table[h] * 3 + 2] !== z)) h = (h + 1) & (size - 1)
      if (table[h] < 0) { table[h] = n; bits.set([x, y, z], n * 3); n++ }
      t[k] = table[h]
    }
    if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) { idx.set(t, m); m += 3 }
  }
  return { raw: new Float32Array(bits.buffer, 0, n * 3), idx: idx.slice(0, m) }
}

/** Smooth normals, each face counting by its area. */
function normals(p, ix) {
  const out = new Float32Array(p.length)
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t] * 3, b = ix[t + 1] * 3, d = ix[t + 2] * 3
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (const q of [a, b, d]) { out[q] += x; out[q + 1] += y; out[q + 2] += z }
  }
  for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l }
  return out
}

const { raw, idx } = readStl(file), n = raw.length / 3, pos = new Float32Array(n * 3), turn = (+o.yaw * Math.PI) / 180, c = Math.cos(turn), s = Math.sin(turn)
const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
for (let i = 0; i < n; i++) {
  const x = raw[i * 3], y = o.up === 'y' ? raw[i * 3 + 1] : raw[i * 3 + 2], z = o.up === 'y' ? raw[i * 3 + 2] : -raw[i * 3 + 1]
  pos[i * 3] = x * c + z * s; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z * c - x * s
  for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], pos[i * 3 + j]); hi[j] = Math.max(hi[j], pos[i * 3 + j]) }
}
const k = +o.height / (hi[1] - lo[1]), from = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]
for (let i = 0; i < pos.length; i++) pos[i] = (pos[i] - from[i % 3]) * k

const full = { pos, nor: normals(pos, idx), reg: new Uint8Array(n).fill(REGIONS.indexOf('stone')), care: new Float32Array(n).fill(1), idx }
const lods = []
for (const t of [+o.near, 20000, 3500]) { const m = simplify(lods[0] && t < 20000 ? lods[1] : full, t); m.shade = shade(m, bvhOf(m)); lods.push(m) }
const out = join(fileURLToPath(new URL('../../public/statues/masters/', import.meta.url)), `${id}.glb`)
mkdirSync(dirname(out), { recursive: true })
const size = writeGlb(out, lods)
console.log(JSON.stringify({ id, source: idx.length / 3, triangles: lods.map(m => m.idx.length / 3), size: hi.map((v, j) => +((v - lo[j]) * k).toFixed(2)), kB: Math.round(size / 1024) }))
