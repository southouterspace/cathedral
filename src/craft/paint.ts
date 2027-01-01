/** The painters' side of the pictures, for a shell only: it needs a canvas without a browser, and reads the statues from disk. */
import { createCanvas, loadImage, Path2D as Path } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { cartoon, type Job } from '../mosaic/compose'
import { cutFloor } from '../mosaic/floors'
import { designById } from '../mosaic/library'
import { addSkin, unroll } from '../mosaic/skin'
import { STATUE_HEIGHT, STATUES } from '../model/statues'
import { paintWindow } from '../view/glass'
import { picturesFor } from '../view/programme'
import type { Shape } from '../build/pack'
import { choiceFor, raise, standingIn } from './furnish'
import type { Cloth, Paint } from './sight'
import type { Work } from './work'

const root = join(import.meta.dirname, '../../public')
const globals = globalThis as unknown as Record<string, unknown>
// The glaziers and mosaicists work on the canvas of a browser. This one is the same, without the page.
globals.Path2D ??= Path; globals.OffscreenCanvas ??= class { constructor(w: number, h: number) { return createCanvas(w, h) as never } }
globals.self ??= globalThis

const carved = new Map<string, Promise<THREE.BufferGeometry>>()
function figure(id: string) {
  let p = carved.get(id)
  if (!p) carved.set(id, (p = (async () => {
    const f = readFileSync(join(root, 'statues', `${id}.glb`)), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer, ''), m = g.scene.getObjectByName('lod1') as THREE.Mesh, out = new THREE.BufferGeometry(), n = m.geometry.attributes.position.count
    for (const [k, size, scale] of [['position', 3, m.scale.x], ['normal', 3, 1], ['_carve', 3, 1 / 255]] as const) { const a = m.geometry.getAttribute(k), v = new Float32Array(n * size); for (let i = 0; i < n; i++) v.set([a.getX(i) * scale, a.getY(i) * scale, a.getZ(i) * scale], i * size); out.setAttribute(k, new THREE.BufferAttribute(v, size)) }
    return out.setIndex(m.geometry.index)
  })()))
  return p
}

/** Everything that is painted, carved and laid in a church. Windows are painted only when one is seen. */
export async function paintFor(w: Work): Promise<Paint> {
  const { stillStatue } = await import('../view/statueMaterials'), r = raise(w), done = new Map<string, Cloth>()
  const glass = (pane: string, turn: number) => {
    const k = `${pane} ${turn}`; let c = done.get(k)
    if (!c) { const up = paintWindow(r.b.windows[pane], w.design.glass, r.s.sheets[pane].base + turn * 3 + 3, picturesFor(r.s as Shape, pane, turn, w.design.pictures)), n = Math.sqrt(up.length / 4), rgba = new Uint8Array(up.length); for (let y = 0; y < n; y++) rgba.set(up.subarray(y * n * 4, (y + 1) * n * 4), (n - 1 - y) * n * 4); done.set(k, (c = { w: n, h: n, rgba })) }
    return c
  }
  const figures = await Promise.all(standingIn(w).filter(s => s.who !== 'none').map(async s => {
    const g = stillStatue(await figure(s.who), s.finish, { age: w.design.statueAge, paint: STATUES.find(x => x.id === s.who)?.paint ?? {} }).geometry, n = s.niche, lin = g.attributes.color.array, rgb = new Uint8Array(lin.length)
    const c = new THREE.Color(); for (let i = 0; i < lin.length; i += 3) { c.setRGB(lin[i], lin[i + 1], lin[i + 2]).convertLinearToSRGB(); rgb.set([c.r * 255, c.g * 255, c.b * 255], i) }
    return { pos: g.attributes.position.array, nor: g.attributes.normal.array, idx: g.index!.array, rgb, at: new THREE.Matrix4().compose(new THREE.Vector3(n.x, n.y, n.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), n.turn + Math.PI / 2), new THREE.Vector3().setScalar(n.height / STATUE_HEIGHT)) }
  }))
  const walls: Paint['walls'] = [], laid = new Map<string, Promise<Cloth>>()
  for (const s of r.surfaces) {
    const choice = choiceFor(s, w.mosaic), d = choice && designById(choice.design), k = unroll(s); if (!choice || !d || k.w < 0.05 || k.h < 0.05) continue
    const flesh = { pos: [] as number[], nor: [] as number[], uv: [] as number[], idx: [] as number[] }; addSkin(flesh, s, k, 0.03)
    let cloth: Cloth
    if (d.art.floor) { const f = cutFloor(d.art.floor, choice.scale, 512); flesh.uv = flesh.uv.map((v, i) => v / (i % 2 ? f.height : f.width)); cloth = { w: f.w, h: f.h, rgba: f.colour } }
    else {
      // Stones too small to tell apart in a picture are left out, and the same shape is drawn once.
      const near = (v: number) => Math.round(v * 20) / 20, job: Job = { art: d.art, w: near(k.w), h: near(k.h), outline: k.outline.map(([x, y]) => [near(x), near(y)]), holes: k.holes, choice: { ...choice, surface: '', tessera: Math.max(choice.tessera, 12) } }, key = JSON.stringify(job)
      if (!laid.has(key)) laid.set(key, cartoon(job, async f => (await loadImage(readFileSync(join(root, f)))) as unknown as ImageBitmap))
      cloth = await laid.get(key)!; flesh.uv = flesh.uv.map((v, i) => v / (i % 2 ? k.h : k.w))
    }
    const tiled = !!d.art.floor, c = cloth; walls.push({ ...flesh, tiled, cloth: () => c })
  }
  return { glass, figures, walls }
}
