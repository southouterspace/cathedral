import * as THREE from 'three/webgpu'
import { surfaces } from '../build/surfaces'
import type { Shape } from '../build/pack'
import { MosaicLayer, type Placement, type Surface } from '../mosaic'
import type { BayDesign } from '../model/params'

const at = (s: Surface, i: number, j: number) => new THREE.Vector3().fromArray(s.pos, (j * (s.nu + 1) + i) * 3)

/** The mosaics of a building: the places that can take them, the layer that lays them, and a gold line round the one being looked at. */
export class Tiles {
  layer = new MosaicLayer()
  all: Surface[] = []
  value: Placement[] = []
  /** Set when the room it mirrors has changed. */
  stale = true
  rim = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicNodeMaterial({ color: '#ffd27a', transparent: true, depthTest: false }))
  private solid?: { mesh: THREE.Mesh; of: number[] }
  private changed: () => void
  constructor(changed: () => void, failed: (e: Error) => void) {
    this.changed = changed; this.rim.visible = false; this.rim.frustumCulled = false; this.rim.renderOrder = 9
    // The picture of the room leaves the mosaics out, so a new one needs no new picture once there is one.
    this.layer.onReady = () => { if (!this.layer.room.ready.value) this.stale = true; changed() }; this.layer.onError = failed
  }
  get group() { return this.layer.group }

  build(s: Shape, d: BayDesign) { this.solid?.mesh.geometry.dispose(); this.solid = undefined; this.stale = true; this.all = surfaces(d, s); this.layer.set(this.all, this.value) }
  set(value: Placement[]) { this.value = value; this.layer.set(this.all, value) }
  /** One surface by its name, or all that share a name. */
  named(id: string) { const one = this.all.filter(s => s.id === id); return one.length ? one : this.all.filter(s => s.group === id) }

  /** Draws a line round a surface or a group of them, which fades. */
  point(id: string | null) {
    const pts: number[] = []
    for (const s of id ? this.named(id) : []) {
      const edge = [...Array.from({ length: s.nu }, (_, i) => at(s, i, 0)), ...Array.from({ length: s.nv }, (_, j) => at(s, s.nu, j)), ...Array.from({ length: s.nu }, (_, i) => at(s, s.nu - i, s.nv)), ...Array.from({ length: s.nv }, (_, j) => at(s, 0, s.nv - j))]
      edge.forEach((p, i) => pts.push(...p, ...edge[(i + 1) % edge.length]))
    }
    this.rim.geometry.dispose(); this.rim.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    this.rim.visible = pts.length > 0; this.fade = 1; this.changed()
  }
  private fade = 0
  /** True while the line is still to be seen. */
  tick(dt: number) {
    if (!this.rim.visible) return false
    this.fade -= dt / 4; (this.rim.material as THREE.LineBasicNodeMaterial).opacity = Math.min(1, this.fade * 2.5); if (this.fade <= 0) this.rim.visible = false
    return true
  }

  /** The surface under the pointer, and how far off it is. */
  hit(ray: THREE.Raycaster): { surface: Surface; distance: number } | null {
    if (!this.solid) {
      const pos: number[] = [], of: number[] = []
      this.all.forEach((s, k) => { for (let j = 0; j < s.nv; j++) for (let i = 0; i < s.nu; i++) { const a = at(s, i, j), b = at(s, i + 1, j), c = at(s, i + 1, j + 1), d = at(s, i, j + 1); pos.push(...a, ...b, ...c, ...a, ...c, ...d); of.push(k, k) } })
      this.solid = { mesh: new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))), of }
    }
    const h = ray.intersectObject(this.solid.mesh, false)[0]
    return h ? { surface: this.all[this.solid.of[h.faceIndex!]], distance: h.distance } : null
  }

  /** Where to stand to see a surface, and what to look at. Of several, the one nearest the eye. */
  stand(id: string, eye: THREE.Vector3, fov: number): { from: THREE.Vector3; to: THREE.Vector3 } | null {
    const mid = (s: Surface) => at(s, s.nu >> 1, s.nv >> 1).lerp(at(s, (s.nu + 1) >> 1, (s.nv + 1) >> 1), 0.5)
    const s = this.named(id).sort((a, b) => mid(a).distanceTo(eye) - mid(b).distanceTo(eye))[0]; if (!s) return null
    const box = new THREE.Box3(); for (let i = 0; i < s.pos.length; i += 3) box.expandByPoint(new THREE.Vector3().fromArray(s.pos, i))
    const to = mid(s), far = (box.getSize(new THREE.Vector3()).length() / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2))) * 0.9
    const u = at(s, s.nu, s.nv >> 1).sub(at(s, 0, s.nv >> 1)), v = at(s, s.nu >> 1, s.nv).sub(at(s, s.nu >> 1, 0)), n = u.cross(v).normalize()
    // A floor is seen aslant and never from straight above, where the eye would lose its bearings.
    if (s.kind === 'floor') n.set(0, 0.8, 0.6)
    const reach = s.kind === 'wall' || s.kind === 'floor' ? Math.min(far, 18) : Math.max(2.5, Math.min(far, to.y - 1.7))
    return { from: to.clone().addScaledVector(n, reach).setY(Math.max(1.2, to.y + n.y * reach)), to }
  }

  reflect(r: THREE.WebGPURenderer, scene: THREE.Scene, eye: THREE.Vector3) { const was = this.rim.visible; this.rim.visible = false; this.stale = false; this.layer.reflect(r, scene, eye); this.rim.visible = was }
  dispose() { this.layer.dispose(); this.rim.geometry.dispose(); this.solid?.mesh.geometry.dispose() }
}
