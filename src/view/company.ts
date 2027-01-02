import * as THREE from 'three/webgpu'
import type { Fitted } from '../build/fittings'
import type { StatueFinish } from '../model/finishes'
import { corpusOf } from '../model/crucified'
import { footOf, scaleOf, type Standing } from '../model/saints'
import { STATUE_HEIGHT, STATUES } from '../model/statues'
import { statueMaterial, stillStatue } from './statueMaterials'
import { loadStatue, type StatueGeometry } from './statues'

/** The two statues' candles nearest to a point. */
export const nearLamps = (s: { fitted: Fitted } | null | undefined, e: { x: number; y: number; z: number }) => (s?.fitted.lamps ?? []).filter(l => l.small).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y, a.z - e.z) - Math.hypot(b.x - e.x, b.y - e.y, b.z - e.z)).slice(0, 2)

interface Figure { who: string; finish: StatueFinish; mesh: THREE.Mesh; made?: StatueGeometry; level: number }
const paintOf = (who: string) => corpusOf(who)?.paint ?? STATUES.find(s => s.id === who)?.paint ?? {}

/** The carved saints. Each stands in a niche the building gives, and shows more of the chisel as one comes near. */
export class Saints {
  readonly group = new THREE.Group()
  standing: Standing[] = []
  private figures = new Map<string, Figure>()
  private age = 0.4
  private dress: (m: THREE.Material) => void
  private changed: () => void
  private mark = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: '#f5c96a' }))
  private chosen: string | null = null
  /** `dress` lends a statue the light of the walls about it; `changed` asks for a new frame and new shadows. */
  constructor(dress: (m: THREE.Material) => void, changed: () => void) { this.dress = dress; this.changed = changed; this.mark.visible = false; this.group.add(this.mark) }

  set(list: Standing[], age: number) {
    this.standing = list; this.age = age
    for (const [id, f] of this.figures) if (!list.some(s => s.id === id && s.who !== 'none')) { f.mesh.removeFromParent(); this.figures.delete(id) }
    for (const s of list) {
      if (s.who === 'none') continue
      let f = this.figures.get(s.id)
      if (!f) { f = { who: '', finish: s.finish, mesh: new THREE.Mesh(), level: 2 }; f.mesh.castShadow = f.mesh.receiveShadow = true; f.mesh.name = s.id; f.mesh.visible = false; this.figures.set(s.id, f); this.group.add(f.mesh) }
      const { mesh } = f, n = s.niche; f.finish = s.finish
      mesh.position.copy(footOf(s) as THREE.Vector3); mesh.rotation.y = n.turn + Math.PI / 2; mesh.scale.setScalar(scaleOf(s)); mesh.updateMatrixWorld()
      const m = statueMaterial(s.finish, { age, paint: paintOf(s.who) }); this.dress(m); mesh.material = m
      if (f.who !== s.who) {
        f.who = s.who; const mine = f
        loadStatue(s.who).then(g => { if (mine.who !== s.who) return; mine.made = g; mesh.geometry = g[mine.level]; mesh.visible = true; this.changed() }, e => console.error(e))
      }
    }
    this.choose(this.chosen); this.changed()
  }

  /** Nearer figures are shown more finely. */
  near(eye: THREE.Vector3) {
    for (const f of this.figures.values()) {
      if (!f.made) continue
      const d = f.mesh.position.distanceTo(eye) / f.mesh.scale.x, level = d < 7 ? 0 : d < 24 ? 1 : 2
      if (level !== f.level || f.mesh.geometry !== f.made[level]) { f.level = level; f.mesh.geometry = f.made[level] }
    }
  }
  /** Puts a gold ring at the feet of one of them. */
  choose(id: string | null) {
    this.chosen = id; const s = this.standing.find(s => s.id === id); this.mark.visible = !!s
    if (s) { this.mark.position.set(s.niche.x, s.niche.y + 0.03, s.niche.z); this.mark.scale.setScalar(Math.max(s.niche.height / STATUE_HEIGHT, (s.niche.room?.[0] ?? 0) / 1.1)) }
  }
  get meshes() { return [...this.figures.values()].flatMap(f => (f.made ? [f.mesh] : [])) }
  /** The same company for the still renderer, at its finest where it counts. */
  still(eye: THREE.Vector3) {
    this.near(eye)
    return [...this.figures.values()].flatMap(f => (f.made ? [{ matrix: f.mesh.matrixWorld, ...stillStatue(f.mesh.geometry, f.finish, { age: this.age, paint: paintOf(f.who) }) }] : []))
  }
}
