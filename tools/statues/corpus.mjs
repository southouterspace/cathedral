/** Turns what corpus.py sculpts into the same light GLB as the saints: node corpus.mjs suffering out.bin */
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { bvhOf, hollow, shade, simplify, writeGlb } from './build.mjs'

const [id, file] = process.argv.slice(2), b = readFileSync(file), [n, t] = [b.readUInt32LE(0), b.readUInt32LE(4)], raw = b.buffer.slice(b.byteOffset, b.byteOffset + b.length)
let at = 8; const take = (T, k) => { const a = new T(raw, at, k); at += a.byteLength; return a }
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
const pos = take(Float32Array, n * 3), nor = take(Float32Array, n * 3), care = take(Float32Array, n), idx = take(Uint32Array, t * 3), reg = take(Uint8Array, n)
const lean = hollow(simplify({ pos, nor, reg, care, idx }, 200000)), lods = []
const draft = process.argv.includes('draft') // quicker, for looking while carving
for (const k of [60000, 12000, 2400]) { const m = simplify(lean, k); m.shade = draft ? (k > 50000 ? shade(m, bvhOf(m), 0.07, 10) : new Uint8Array(m.reg.length * 2).fill(255)) : shade(m, bvhOf(m)); lods.push(m) }
const out = fileURLToPath(new URL('../../public/statues/crucified/', import.meta.url)); mkdirSync(out, { recursive: true })
console.log(id, lods.map(m => m.idx.length / 3), `${Math.round(writeGlb(join(out, `${id}.glb`), lods) / 1024)} kB`)
