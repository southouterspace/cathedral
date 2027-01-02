import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import type { Faces } from './slice'

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { Fn, uniform, pass, mrt, output, screenUV, screenSize, vec2, vec3, vec4, float, mix, max, smoothstep, frontFacing } = TSL as unknown as Record<string, N>

/** The sheet that plans, sections and elevations are inked on. */
export class Ink {
  /** How far the eye stands from the cut, and over what depth the lines beyond it grow faint. */
  readonly from = uniform(260) as N; readonly fade = uniform(40) as N
  /** 1 is white paper and dark ink. */
  readonly white = uniform(0) as N
  /** 1 once the cut stone has been filled for the cut that is shown; until then, its hollow backs stand for it. */
  readonly sure = uniform(0) as N
  /** How many points wide a line is, against one on the screen. A large picture needs wider ones to look the same. */
  readonly weight = uniform(1) as N
  private scene = new THREE.Scene()
  private paint = (() => {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }) as N
    m.forceSinglePass = true; m.outputNode = vec4(vec3(frontFacing.select(float(-1), float(1))), 1); return m as THREE.Material
  })()
  private mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.paint)
  constructor() { this.mesh.frustumCulled = false; this.mesh.visible = false; this.scene.add(this.mesh) }

  fill(f: Faces | null) {
    this.mesh.geometry.dispose(); const g = this.mesh.geometry = new THREE.BufferGeometry(); this.mesh.visible = !!f?.idx.length
    if (f) { g.setAttribute('position', new THREE.BufferAttribute(f.pos, 3)); g.setIndex(new THREE.BufferAttribute(f.idx, 1)) }
  }

  /** Each point of the screen is inked four times and the four are laid together, so that fine lines stay fine and smooth. */
  compose(beauty: N, cam: THREE.OrthographicCamera): N {
    beauty.setMRT(mrt({ output, normal: vec4(0.5, 0.5, 1, 0) })); beauty.setResolutionScale(2)
    const tint = beauty.getTextureNode('output'), nor = beauty.getTextureNode('normal'), depth = beauty.getTextureNode('depth'), cut = pass(this.scene, cam, { samples: 4 }).getTextureNode(), range = cam.far - cam.near
    // Stone turns one way, and a room dug in the ground, such as a crypt, turns the other and stays hollow.
    const full = (uv: N) => smoothstep(0.3, 0.7, cut.sample(uv).r)
    const one = Fn(([uv, px]: [N, N]) => {
      const at = (x: number, y: number) => uv.add(px.mul(vec2(x, y))), deep = (q: N) => depth.sample(q).r.mul(range)
      const c = nor.sample(uv).toConst(), d = deep(uv).toConst(), t = tint.sample(uv).toConst(), here = smoothstep(range - 2, range - 6, d).toConst()
      // A level or a sloping face is even in its depth; only where one thing stands before another does the depth break.
      const fine = max(deep(at(1, 0)).add(deep(at(-1, 0))), deep(at(0, 1)).add(deep(at(0, -1)))).sub(d.mul(2)).toConst()
      const bold = max(deep(at(2, 0)).add(deep(at(-2, 0))), deep(at(0, 2)).add(deep(at(0, -2)))).sub(d.mul(2)).toConst()
      const crease = max(nor.sample(at(1, 0)).rgb.sub(c.rgb).length(), nor.sample(at(0, 1)).rgb.sub(c.rgb).length())
      const edge = max(max(smoothstep(0.15, 0.5, crease).mul(0.5), smoothstep(0.08, 0.3, fine).mul(0.75)), smoothstep(1.5, 3, bold)).mul(here)
      // What is cut is drawn a little heavier than it is, so that a thin vault is not lost.
      const filled = max(full(uv), max(max(full(at(1.5, 0)), full(at(-1.5, 0))), max(full(at(0, 1.5)), full(at(0, -1.5)))))
      const solid = mix(c.a, filled, this.sure).toConst(), far = smoothstep(0, 1, d.sub(this.from).div(this.fade)).toConst()
      const hue = max(t.r, max(t.g, t.b)).sub(t.r.min(t.g.min(t.b))), marked = smoothstep(0.1, 0.35, hue).toConst(), lean = c.z.mul(2).sub(1).clamp(0, 1)
      const W = this.white, paper = mix(vec3(0.045, 0.068, 0.105), vec3(0.975, 0.972, 0.962), W)
      const shade = mix(vec3(0.1, 0.135, 0.185).mul(lean.mul(0.5).add(0.5)), vec3(0.9, 0.9, 0.89).mul(lean.mul(0.06).add(0.94)), W)
      const wash = mix(paper, mix(shade, t.rgb.mul(mix(float(0.34), float(1), W)), marked.mul(0.6)), here.mul(mix(far.mul(0.7).oneMinus(), float(0.55).sub(far.mul(0.45)), W)))
      const line = mix(mix(vec3(0.84, 0.9, 0.97), vec3(0.08, 0.09, 0.11), W), mix(vec3(0.27, 0.36, 0.47), vec3(0.64, 0.66, 0.69), W), far)
      const stone = mix(mix(vec3(0.9, 0.87, 0.8), vec3(0.13, 0.13, 0.15), W), t.rgb.mul(0.86), marked.mul(c.a))
      return mix(mix(wash, line, edge), stone, solid)
    })
    return Fn(() => {
      const px = vec2(0.5).div(screenSize).toConst(), uv = screenUV, sum = vec3(0).toVar()
      for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) sum.addAssign(one(uv.add(px.mul(vec2(x, y))), px.mul(this.weight)))
      return vec4(sum.div(4), 1)
    })()
  }
}
