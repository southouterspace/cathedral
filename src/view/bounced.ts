import { If, positionWorld, normalWorld, step, texture3D, vec3 } from 'three/tsl'
import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js'
import { evaluateGridIrradiance, LightProbeGridNode } from 'three/addons/tsl/lighting/LightProbeGridNode.js'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any
/** How far past the probes their light still reaches, in metres: the depth of the thickest wall round a window. */
const DEEP = 1.7

/**
 * Bounced light that also reaches into the deep reveals of doors, roses and lancets. The stock node leaves whatever lies
 * past its outermost cells black, and the splay of a window in a thick wall lies just there.
 */
class Deep extends (LightProbeGridNode as N) {
  static get type() { return 'DeepLightNode' }
  setup(builder: N) {
    const me = this as N, min = me._min, max = me._max, res = me._resolution, spacing = max.sub(min).div(res)
    const at = positionWorld.add((normalWorld as N).mul(spacing).mul(0.5).mul(step(1.5, res)))
    const near = (positionWorld as N).greaterThanEqual(min.sub(DEEP)).all().and((positionWorld as N).lessThanEqual(max.add(DEEP)).all())
    builder.context.lightProbeIrradiance ||= vec3().toVar('lightProbeIrradiance')
    If(near, () => {
      const half = (vec3(0.5) as N).div(res), uvw = at.sub(min).div(max.sub(min)).clamp(half, half.oneMinus())
      builder.context.lightProbeIrradiance.assign(evaluateGridIrradiance(texture3D(me.light.texture), uvw, res, normalWorld as N).mul(me._intensity))
    })
  }
}
LightProbeGrid.registerNode(Deep as N)
export { LightProbeGrid }
