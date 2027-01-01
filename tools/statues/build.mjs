/**
 * Carves the statues: writes each saint's script, runs Bob, and turns what comes back into a light GLB with three levels of detail.
 *   BOB=/path/to/bob node build.mjs [saint ...]
 * Every vertex carries `_carve`: how open the nearby stone is, how much of the sky it sees, and which part of the figure it is.
 */
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BufferAttribute, BufferGeometry, Euler, Matrix4, Quaternion, Ray, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { headOf, IDS, script } from './saints.mjs'

/** The order is the region number in the file; src/view/statueMaterials.ts reads the same list. */
export const REGIONS = ['skin', 'hair', 'tunic', 'mantle', 'lining', 'gold', 'silver', 'stone', 'wood', 'leather', 'white', 'red', 'blue', 'eyewhite', 'iris', 'lips']
/** How closely the simplifier must follow a part: faces and hands are looked at, the inside of a hem is not. */
const CARE = { skin_head: 3, skin_rhand: 2.2, skin_lhand: 2.2, skin_child: 3, gold_nimbus: 2.4, gold_title: 1.6, tunic_rsleeve: 1.4, mantle_lsleeve: 1.4, tunic_lsleeve: 1.4, mantle_rsleeve: 1.4, hair: 1.15, gold: 1.7, silver: 1.8, skin: 1.5, leather: 1.3, wood: 1.4, stone: 2 }
const LODS = [44000, 9000, 1800], OUT = fileURLToPath(new URL('../../public/statues/', import.meta.url)), SCALE = 1.1, PLINTH = 0.1

function readGlb(file) {
  const b = readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n)
  const acc = i => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], w = { SCALAR: 1, VEC3: 3 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType]
    const from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), step = v.byteStride ?? w * T.BYTES_PER_ELEMENT, out = new T(a.count * w), dv = new DataView(bin.buffer, bin.byteOffset + from)
    const get = { 5126: 'getFloat32', 5125: 'getUint32', 5123: 'getUint16' }[a.componentType]
    for (let k = 0; k < a.count; k++) for (let c = 0; c < w; c++) out[k * w + c] = dv[get](k * step + c * T.BYTES_PER_ELEMENT, true)
    return out
  }
  const parts = [], walk = (i, m) => {
    const d = j.nodes[i], local = d.matrix ? new Matrix4().fromArray(d.matrix) : new Matrix4().compose(new Vector3(...(d.translation ?? [0, 0, 0])), new Quaternion(...(d.rotation ?? [0, 0, 0, 1])), new Vector3(...(d.scale ?? [1, 1, 1])))
    const w = m.clone().multiply(local)
    if (d.mesh !== undefined) for (const p of j.meshes[d.mesh].primitives) parts.push({ name: d.name ?? j.meshes[d.mesh].name, pos: acc(p.attributes.POSITION), nor: acc(p.attributes.NORMAL), idx: acc(p.indices), m: w })
    for (const c of d.children ?? []) walk(c, w)
  }
  for (const r of j.scenes[j.scene ?? 0].nodes) walk(r, new Matrix4())
  return parts
}

/** One mesh in metres, y up, facing +z, standing on y = 0. Faces of the head are told apart as eyes, lips and brows. */
function gather(parts, head) {
  const pos = [], nor = [], reg = [], idx = [], care = [], a = new Vector3(), q = new Vector3()
  // Bob's space is z up and faces -y; its GLB turns that to y up and +z, as here.
  const inv = new Matrix4().compose(new Vector3(head.x, head.z, -head.y), new Quaternion().setFromEuler(new Euler((head.tilt * Math.PI) / 180, (head.yaw * Math.PI) / 180, 0, 'YXZ')), new Vector3(head.scale, head.scale, head.scale)).invert()
  const eye = p => {
    if (p.z < 0.05) return 0
    const X = Math.abs(p.x) - 0.0315, z = p.y, u = 1 - (X / 0.0175) ** 2
    if (u > 0 && z < 0.0088 * u ** 0.8 && z > -0.0056 * u ** 0.9) return Math.hypot(X, z - 0.0014) < 0.0056 ? 14 : 13
    const m = 1 - (p.x / 0.024) ** 2
    if (m > 0 && z < -0.0742 + 0.0070 * m && z > -0.0742 - 0.0095 * m) return 15
    const B = Math.abs(p.x) - 0.034, b = 0.0245 + 0.004 * (1 - (B / 0.028) ** 2)
    return Math.abs(B) < 0.022 && Math.abs(z - b) < 0.0024 * (1 - (B / 0.024) ** 2) + 0.0004 ? 1 : 0
  }
  for (const p of parts) {
    const region = REGIONS.indexOf(p.name.split('_')[0])
    if (region < 0) throw new Error(`part ${p.name} names no region`)
    const nm = p.m.clone().invert().transpose(), flip = p.m.determinant() < 0, face = p.name === 'skin_head', seen = new Map()
    for (let t = 0; t < p.idx.length; t += 3) {
      const tri = [p.idx[t], p.idx[t + 1], p.idx[t + 2]]
      let r = region
      if (face) { q.set(0, 0, 0); for (const i of tri) q.add(a.fromArray(p.pos, i * 3).applyMatrix4(p.m)); r = eye(q.multiplyScalar(1 / 3).applyMatrix4(inv)) }
      const v = tri.map(i => {
        const k = i * 16 + r, hit = seen.get(k)
        if (hit !== undefined) return hit
        a.fromArray(p.pos, i * 3).applyMatrix4(p.m); pos.push(a.x * SCALE, (a.y + PLINTH) * SCALE, a.z * SCALE)
        a.fromArray(p.nor, i * 3).transformDirection(nm); nor.push(a.x, a.y, a.z); reg.push(r); care.push(CARE[p.name] ?? CARE[p.name.split('_')[0]] ?? 1)
        seen.set(k, reg.length - 1)
        return reg.length - 1
      })
      if (flip) idx.push(v[0], v[2], v[1]); else idx.push(...v)
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), reg: new Uint8Array(reg), care: new Float32Array(care), idx: new Uint32Array(idx) }
}

function compact(m) {
  const map = new Int32Array(m.reg.length).fill(-1), keep = []
  const idx = m.idx.map(i => { if (map[i] < 0) { map[i] = keep.length; keep.push(i) } return map[i] })
  const pick = (a, w) => { const o = new a.constructor(keep.length * w); keep.forEach((i, k) => { for (let c = 0; c < w; c++) o[k * w + c] = a[i * w + c] }); return o }
  return { pos: pick(m.pos, 3), nor: pick(m.nor, 3), reg: pick(m.reg, 1), care: pick(m.care, 1), idx: new Uint32Array(idx) }
}

export function simplify(m, triangles) {
  if (m.idx.length <= triangles * 3) return m
  // Region edges on the face stay sharp because the region counts as an attribute with a heavy weight.
  const n = m.reg.length, attr = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) { attr.set(m.nor.subarray(i * 3, i * 3 + 3), i * 4); attr[i * 4 + 3] = m.reg[i] }

  const w = [0.5, 0.5, 0.5, 0.2], big = m.pos.map((v, i) => v * m.care[(i / 3) | 0])
  let [idx] = MeshoptSimplifier.simplifyWithAttributes(m.idx, big, 3, attr, 4, w, null, triangles * 3, 1, triangles < 12000 ? ['Permissive'] : [])
  if (idx.length > triangles * 3 * 1.15) [idx] = MeshoptSimplifier.simplifySloppy(idx, big, 3, null, triangles * 3, 1)
  return compact({ ...m, idx })
}

const dome = N => Array.from({ length: N }, (_, i) => { const u = (i + 0.5) / N, p = i * 2.399963, r = Math.sqrt(u); return new Vector3(r * Math.cos(p), r * Math.sin(p), Math.sqrt(1 - u)) })
export const bvhOf = m => new MeshBVH(new BufferGeometry().setAttribute('position', new BufferAttribute(m.pos, 3)).setIndex(new BufferAttribute(m.idx.slice(), 1)))
/** Share of the sky each vertex sees: near (hollows of the carving) and far (under the chin, behind the arms). */
export function shade(m, bvh, near = 0.07, N = 48) {
  const rays = dome(N), n = m.reg.length, out = new Uint8Array(n * 2), ray = new Ray(), nv = new Vector3(), t = new Vector3(), b = new Vector3(), q = new Vector3()
  for (let i = 0; i < n; i++) {
    nv.fromArray(m.nor, i * 3).normalize(); t.set(Math.abs(nv.y) > 0.9 ? 1 : 0, Math.abs(nv.y) > 0.9 ? 0 : 1, 0).cross(nv).normalize(); b.crossVectors(nv, t)
    let open = 0, sky = 0
    for (const r of rays) {
      ray.direction.copy(t).multiplyScalar(r.x).addScaledVector(b, r.y).addScaledVector(nv, r.z); ray.origin.fromArray(m.pos, i * 3).addScaledVector(nv, 0.0015)
      const hit = bvh.raycastFirst(ray, 2, 0, 1.2)
      if (!hit) { sky++; open++ } else open += Math.min(1, hit.distance / near)
    }
    out[i * 2] = Math.round((open / N) * 255); out[i * 2 + 1] = Math.round((sky / N) * 255)
  }
  // A rod's corners can all lie inside what it joins, though its length is in plain sight: such corners take the light of their faces.
  if (m.idx) {
    const faces = []; for (let f = 0; f < m.idx.length; f += 3) if ([0, 1, 2].some(k => !out[m.idx[f + k] * 2 + 1])) faces.push(f)
    const mid = a => new Float32Array(faces.flatMap(f => [0, 1, 2].map(c => (a[m.idx[f] * 3 + c] + a[m.idx[f + 1] * 3 + c] + a[m.idx[f + 2] * 3 + c]) / 3)))
    const lit = shade({ reg: faces, pos: mid(m.pos), nor: mid(m.nor) }, bvh, near, N), dark = m.reg.map((_, i) => (out[i * 2 + 1] ? 0 : 1))
    faces.forEach((f, j) => { for (let k = 0; k < 3; k++) { const i = m.idx[f + k]; if (dark[i]) for (const c of [0, 1]) out[i * 2 + c] = Math.max(out[i * 2 + c], lit[j * 2 + c]) } })
  }
  return out
}
/** Drops stone buried inside other stone, which nobody can see. */
function hollow(m) {
  const s = shade(m, bvhOf(m), 0.07, 14), idx = []
  for (let t = 0; t < m.idx.length; t += 3) if ([0, 1, 2].some(k => s[m.idx[t + k] * 2 + 1] > 0)) idx.push(m.idx[t], m.idx[t + 1], m.idx[t + 2])
  return compact({ ...m, idx })
}

export function writeGlb(file, lods) {
  const json = { asset: { version: '2.0', generator: 'cathedral tools/statues with Bob' }, extensionsUsed: ['KHR_mesh_quantization', 'EXT_meshopt_compression'], extensionsRequired: ['KHR_mesh_quantization', 'EXT_meshopt_compression'], scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [] }
  const chunks = []; let size = 0, raw = 0
  const view = (data, count, stride, mode, target) => {
    const enc = MeshoptEncoder.encodeGltfBuffer(data, count, stride, mode), pad = (4 - (enc.length % 4)) % 4
    json.bufferViews.push({ buffer: 1, byteOffset: raw, byteLength: data.byteLength, target, ...(target === 34962 ? { byteStride: stride } : {}), extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: size, byteLength: enc.length, byteStride: stride, count, mode } } })
    chunks.push(enc, new Uint8Array(pad)); size += enc.length + pad; raw += data.byteLength + ((4 - (data.byteLength % 4)) % 4)
    return json.bufferViews.length - 1
  }
  lods.forEach((m, l) => {
    const n0 = m.reg.length, [remap, n] = MeshoptEncoder.reorderMesh(m.idx, true, true), Q = 4096 / 1, pos = new Int16Array(n * 4), nor = new Int8Array(n * 4), car = new Uint8Array(n * 4), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]
    for (let i = 0; i < n0; i++) {
      const k = remap[i]; if (k === 0xffffffff) continue
      for (let c = 0; c < 3; c++) { const v = Math.round(m.pos[i * 3 + c] * Q); pos[k * 4 + c] = v; min[c] = Math.min(min[c], v); max[c] = Math.max(max[c], v); nor[k * 4 + c] = Math.round(m.nor[i * 3 + c] * 127) }
      car[k * 4] = m.shade[i * 2]; car[k * 4 + 1] = m.shade[i * 2 + 1]; car[k * 4 + 2] = m.reg[i]; car[k * 4 + 3] = 255
    }
    const wide = n > 65535, ix = wide ? new Uint32Array(m.idx) : new Uint16Array(m.idx), u8 = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), A = json.accessors
    A.push({ bufferView: view(u8(pos), n, 8, 'ATTRIBUTES', 34962), componentType: 5122, count: n, type: 'VEC3', min, max })
    A.push({ bufferView: view(u8(nor), n, 4, 'ATTRIBUTES', 34962), componentType: 5120, normalized: true, count: n, type: 'VEC3' })
    A.push({ bufferView: view(u8(car), n, 4, 'ATTRIBUTES', 34962), componentType: 5121, count: n, type: 'VEC4' })
    A.push({ bufferView: view(u8(ix), ix.length, wide ? 4 : 2, 'TRIANGLES', 34963), componentType: wide ? 5125 : 5123, count: ix.length, type: 'SCALAR' })
    const a = A.length
    json.meshes.push({ name: `lod${l}`, primitives: [{ attributes: { POSITION: a - 4, NORMAL: a - 3, _CARVE: a - 2 }, indices: a - 1 }] })
    json.nodes.push({ name: `lod${l}`, mesh: l, scale: [1 / Q, 1 / Q, 1 / Q] }); json.scenes[0].nodes.push(l)
  })
  json.buffers.push({ byteLength: size }, { byteLength: raw, extensions: { EXT_meshopt_compression: { fallback: true } } })
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)])
  const body = Buffer.concat(chunks.map(c => Buffer.from(c.buffer, c.byteOffset, c.byteLength))), head = Buffer.alloc(20), mid = Buffer.alloc(8)
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + body.length, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16)
  mid.writeUInt32LE(body.length, 0); mid.write('BIN\0', 4)
  writeFileSync(file, Buffer.concat([head, text, mid, body]))
  return 28 + text.length + body.length
}

async function carve(id) {
  await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
  const dir = mkdtempSync(join(tmpdir(), 'saint-')), pipe = join(dir, `${id}.pipe`), glb = join(dir, `${id}.glb`)
  writeFileSync(pipe, script(id))
  execFileSync(process.env.BOB ?? 'bob', ['eval', '-q', '--scene', '--out', glb, pipe], { stdio: ['ignore', 'ignore', 'inherit'] })
  const full = gather(readGlb(glb), headOf(id)), lean = hollow(simplify(full, 150000)), lods = []
  for (const t of LODS) { const m = simplify(lean, t); m.shade = shade(m, bvhOf(m)); lods.push(m) }
  mkdirSync(OUT, { recursive: true })
  const bytes = writeGlb(join(OUT, `${id}.glb`), lods), lo = [9, 9, 9], hi = [-9, -9, -9]
  lods[0].pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v) })
  const r = v => +v.toFixed(3)
  console.log(JSON.stringify({ id, size: hi.map((v, i) => r(v - lo[i])), min: lo.map(r), max: hi.map(r), source: full.idx.length / 3, triangles: lods.map(m => m.idx.length / 3), kB: Math.round(bytes / 1024) }))
}

const args = process.argv.slice(2)
if (process.argv[1] !== fileURLToPath(import.meta.url)) { /* read by scan.mjs for its tools */ }
else if (args[0] === '--one') await carve(args[1])
else {
  const todo = [...(args.length ? args : IDS)]
  const lines = [], self = fileURLToPath(import.meta.url)
  const worker = async () => {
    for (let id; (id = todo.shift()); ) await new Promise((ok, no) => {
      const p = spawn(process.execPath, [self, '--one', id], { stdio: ['ignore', 'pipe', 'inherit'] }); let s = ''
      p.stdout.on('data', d => (s += d)); p.on('exit', c => { if (c) return no(new Error(`${id} failed`)); process.stdout.write(s); lines.push(JSON.parse(s)); ok() })
    })
  }
  await Promise.all(Array.from({ length: Math.min(6, cpus().length - 2) }, worker))
}
