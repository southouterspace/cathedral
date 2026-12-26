import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { Fn, If, float, texture, uniform, vec2, vec3, vec4 } = TSL as unknown as Record<string, N>

/**
 * What the sun sees of the glass. All the windows are drawn once from the sun, in colour, with how far away each pane
 * is. Any point of the building can then ask which pane its light came through, wherever that window stands.
 */
export class Stain {
  readonly size: number
  private colour: THREE.RenderTarget
  private range: THREE.RenderTarget
  private scene = new THREE.Scene()
  private colourNode: N; private rangeNode: N
  private matrix: N = uniform(new THREE.Matrix4())
  /** x: metres from the near to the far plane, y: metres to a texel. */
  private scale: N = uniform(new THREE.Vector2(100, 0.04))
  private toColour: THREE.Material; private toRange: THREE.Material

  constructor(size: number, pane: N) {
    this.size = size
    this.colour = new THREE.RenderTarget(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
    this.range = new THREE.RenderTarget(size, size, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false })
    this.colourNode = texture(this.colour.texture); this.rangeNode = texture(this.range.texture)
    const flat = (node: N) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }) as N; m.fragmentNode = node; return m as THREE.Material }
    this.toColour = flat(vec4(pane, 1)); this.toRange = flat(vec4((TSL as N).positionView.z.negate().sub((TSL as N).cameraNear).div((TSL as N).cameraFar.sub((TSL as N).cameraNear)), 0, 0, 1))
  }

  /** The panes, each with every place it stands in. */
  hang(list: { geometry: THREE.BufferGeometry; at: THREE.Matrix4[] }[]) {
    for (const c of [...this.scene.children]) { (c as THREE.InstancedMesh).dispose(); c.removeFromParent() }
    for (const { geometry, at } of list) { const m = new THREE.InstancedMesh(geometry, this.toColour, at.length); at.forEach((e, i) => m.setMatrixAt(i, e)); m.frustumCulled = false; this.scene.add(m) }
  }

  draw(r: THREE.WebGPURenderer, cam: THREE.OrthographicCamera, matrix: THREE.Matrix4) {
    this.matrix.value.copy(matrix); this.scale.value.set(cam.far - cam.near, (cam.right - cam.left) / this.size)
    const was = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color() as never).clone(), alpha = r.getClearAlpha(), tone = r.toneMapping
    r.setClearColor(0, 0); r.toneMapping = THREE.NoToneMapping
    for (const [target, material] of [[this.colour, this.toColour], [this.range, this.toRange]] as const) { for (const c of this.scene.children) (c as THREE.Mesh).material = material; r.setRenderTarget(target); r.render(this.scene, cam) }
    r.setRenderTarget(was); r.setClearColor(clear, alpha); r.toneMapping = tone
  }

  /** The tint of sunlight at p, which must already be known to stand in the sun. `soft` blurs it, for haze in the air. */
  tint = (p: N, soft = 0): N => Fn(() => {
    const h = this.matrix.mul(vec4(p, 1)), s = h.xyz.div(h.w).toConst(), at = vec2(s.x, s.y.oneMinus()).toConst(), out = vec3(1).toVar()
    const px = float(2.2 / this.size), near = (o: N) => { const d = this.rangeNode.sample(o).r; return d.greaterThan(0).and(d.lessThan(s.z.sub(0.0006))).select(d, float(0)) }
    const d = near(at).toVar()
    // The lead between two panes lets no light by, but the sun is wide and shines round it.
    if (!soft) If(d.lessThanEqual(0), () => { d.assign(near(at.add(vec2(px, px))).max(near(at.sub(vec2(px, px)))).max(near(at.add(vec2(px, px.negate())))).max(near(at.sub(vec2(px, px.negate()))))) })
    If(d.greaterThan(0), () => {
      const lod = s.z.sub(d).mul(this.scale.x).mul(0.0093).div(this.scale.y).max(1).log2().add(soft), c = this.colourNode.sample(at).level(lod)
      out.assign(c.rgb.div(c.a.max(0.04)).mul(0.95).add(0.012))
    })
    return out
  })()
  get maps() { return { colour: this.colour.texture, range: this.range.texture, matrix: this.matrix.value as THREE.Matrix4, scale: this.scale.value as THREE.Vector2 } }
  dispose() { this.colour.dispose(); this.range.dispose() }
}
