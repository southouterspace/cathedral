/** Development only. ?s=peter,paul&f=limestone,bronze&age=0.45&cam=x,y,z&aim=x,y,z&fov=30&lod=0&gap=1.1&still : one figure per pair, side by side. */
import * as THREE from 'three/webgpu'
import { STATUES } from '../../src/model/statues'
import { loadStatue } from '../../src/view/statues'
import { statueMaterial, stillStatue, type StatueFinish } from '../../src/view/statueMaterials'
const q = new URLSearchParams(location.search), get = (k: string, d: string) => q.get(k) ?? d, nums = (k: string, d: string) => get(k, d).split(',').map(Number) as [number, number, number]
const r = new THREE.WebGPURenderer({ antialias: true })
await r.init()
r.setPixelRatio(Math.min(2, devicePixelRatio)); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = +get('exp', '1.15'); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap
document.body.append(r.domElement)
const scene = new THREE.Scene(); scene.background = new THREE.Color('#343a44')
const sun = new THREE.DirectionalLight('#fff0d8', 4.2); sun.position.set(...nums('sun', '-4,6,5')); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.006; sun.shadow.bias = -0.0003; sun.shadow.radius = 3
const S = +get('span', '4'); Object.assign(sun.shadow.camera, { left: -S, right: S, top: 3, bottom: -3 })
scene.add(sun, new THREE.HemisphereLight('#cfdcf0', '#8d7a60', 1.5))
// A plain room of light, so metal has something to reflect.
const room = new THREE.Scene(); room.background = new THREE.Color('#3c3f45')
for (const [x, y, z, s, k] of [[-5, 5, 4, 3, 9], [5, 3, 3, 2, 3], [0, 8, 0, 4, 3], [2, 1, -6, 3, 1.5]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * 0.95, k * 0.85) })); m.position.set(x, y, z); room.add(m) }
scene.environment = new THREE.PMREMGenerator(r).fromScene(room, 0.03).texture; scene.environmentIntensity = 0.45
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#8a8375', roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor)
const ids = get('s', 'peter').split(','), fs = get('f', 'limestone').split(','), n = Math.max(ids.length, fs.length), gap = +get('gap', '1.05'), rows = +get('rows', '1'), per = Math.ceil(n / rows)
let triangles = 0
await Promise.all(Array.from({ length: n }, async (_, i) => {
  const id = ids[i % ids.length], g = (await loadStatue(id))[+get('lod', '0')], look = STATUES.find(s => s.id === id)
  const finish = fs[i % fs.length] as StatueFinish, wear = { age: +get('age', '0.45'), paint: look?.paint }, s = q.has('still') ? stillStatue(g, finish, wear) : null
  const m = new THREE.Mesh(s?.geometry ?? g, s?.material ?? statueMaterial(finish, wear))
  m.position.set(((i % per) - (per - 1) / 2) * gap, 0, -Math.floor(i / per) * 1.6); m.rotation.y = +get('turn', '0') * Math.PI / 180; m.castShadow = m.receiveShadow = true; scene.add(m); triangles += g.index!.count / 3
}))
const cam = new THREE.PerspectiveCamera(+get('fov', '30'), 1, 0.05, 60); cam.position.set(...nums('cam', '0,1.6,5')); cam.lookAt(...nums('aim', '0,1.1,0'))
const size = () => { r.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }
size(); addEventListener('resize', size)
let k = 0
void r.setAnimationLoop(() => { r.render(scene, cam); if (++k === 4) document.title = `ready ${triangles}` })
