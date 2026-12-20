import * as T from 'three'
import type { World } from './index'

// The board has a fixed eye between gestures. Keep opaque surfaces and their
// depth together, so a moving car still disappears behind a stationary wall.
// Water, lights and transparent objects must blend in the live pass.
export function boardCache(world: World) {
  const { scene } = world
  const target = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  const copy = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { picture: { value: target.texture }, zBuffer: { value: target.depthTexture } },
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
      uniform sampler2D picture, zBuffer;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        gl_FragDepth=texelFetch(zBuffer,p,0).r;
        gl_FragColor=texelFetch(picture,p,0);
        #include <colorspace_fragment>
      }`,
      depthFunc: T.AlwaysDepth,
      blending: T.NoBlending,
    }),
  )
  copy.name = 'board-cache'
  copy.renderOrder = -Infinity
  copy.frustumCulled = false
  copy.visible = false
  scene.add(copy)

  const live = new Set<T.Object3D>([
    world.crowd.group,
    world.fleet.group,
    world.fleet.lights.glow,
    ...world.railVehicles.map((t) => t.group),
    world.splash.core,
    world.splash.spray,
    world.splash.fog,
  ])
  const animate =
    /^(platform-doors-|junction-signals|pedestrian-signals|tyre-shadows|musical-fountain|fountain-streams|fountain-water|rivers|creek)/
  const fixed: T.Object3D[] = [],
    moving: T.Object3D[] = []
  function collect(o: T.Object3D, dynamic = false) {
    dynamic ||= live.has(o) || animate.test(o.name)
    if (o instanceof T.Mesh && o !== copy) {
      // Include the opaque sky dome even though it doesn't write depth.
      // Its depth test is off, so a second pass would cover the city.
      if (
        dynamic ||
        o.material === world.terrain.water ||
        Array.isArray(o.material) ||
        o.material.transparent
      )
        moving.push(o)
      else fixed.push(o)
    } else if (o instanceof T.Points || o instanceof T.Line || o instanceof T.Sprite) moving.push(o)
    for (const child of o.children) collect(child, dynamic)
  }
  let valid = false
  const hidden: T.Object3D[] = []
  function hide(objects: T.Object3D[]) {
    for (const o of objects)
      if (o.layers.isEnabled(0)) {
        hidden.push(o)
        o.layers.disable(0)
      }
  }
  function restore() {
    for (const o of hidden) o.layers.enable(0)
    hidden.length = 0
  }
  const size = new T.Vector2()
  function invalidate() {
    valid = false
    // Drop stale references even when the next mode never uses this cache.
    fixed.length = moving.length = 0
  }
  return {
    invalidate,
    release() {
      invalidate()
      target.setSize(1, 1)
    },
    draw(renderer: T.WebGLRenderer, camera: T.Camera, drawStatic: () => void) {
      if (!valid) {
        collect(scene)
        renderer.getDrawingBufferSize(size)
        target.setSize(size.x, size.y)
        const previous = renderer.getRenderTarget()
        try {
          hide(moving)
          renderer.setRenderTarget(target)
          drawStatic()
        } finally {
          renderer.setRenderTarget(previous)
          restore()
        }
        valid = true
      }
      try {
        hide(fixed)
        copy.visible = true
        renderer.render(scene, camera)
      } finally {
        copy.visible = false
        restore()
      }
    },
  }
}
