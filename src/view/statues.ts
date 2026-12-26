import * as THREE from 'three/webgpu'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

/** The three levels of detail of a statue, finest first. Metres, y up, facing +z, standing on y = 0. */
export type StatueGeometry = [near: THREE.BufferGeometry, middle: THREE.BufferGeometry, far: THREE.BufferGeometry]

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const loaded = new Map<string, Promise<StatueGeometry>>()

/** Loads one statue once, however many ask for it. Dress it with statueMaterial(). */
export function loadStatue(id: string, base = '/statues/'): Promise<StatueGeometry> {
  const hit = loaded.get(id)
  if (hit) return hit
  const task = loader.loadAsync(`${base}${id}.glb`).then(gltf => ['lod0', 'lod1', 'lod2'].map(name => {
    const mesh = gltf.scene.getObjectByName(name) as THREE.Mesh
    return unpack(mesh.geometry, mesh.scale.x)
  }) as StatueGeometry)
  loaded.set(id, task)
  task.catch(() => loaded.delete(id))
  return task
}

/** Plain metres, so a statue can be instanced or merged like any other stone. */
function unpack(g: THREE.BufferGeometry, scale: number) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('_carve'), count = p.count
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), carve = new Uint8Array(count * 4)
  for (let i = 0; i < count; i++) {
    pos.set([p.getX(i) * scale, p.getY(i) * scale, p.getZ(i) * scale], i * 3); nor.set([n.getX(i), n.getY(i), n.getZ(i)], i * 3)
    carve.set([c.getX(i), c.getY(i), c.getZ(i), 255], i * 4)
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('_carve', new THREE.BufferAttribute(carve, 4, true))
  out.setIndex(g.index); out.computeBoundingSphere(); out.computeBoundingBox()
  return out
}
