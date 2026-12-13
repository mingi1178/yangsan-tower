import * as T from 'three'
import { canvasMap } from './architecture'
import type { Point } from '../model'

export function label(
  parent: T.Object3D,
  pt: Point,
  w: number,
  h: number,
  angle: number,
  title: string,
  subtitle = '',
  bg = '#153643',
  fg = '#ffffff',
  brightness = 0.16,
) {
  const sheet = document.createElement('canvas')
  sheet.width = 512
  sheet.height = Math.min(384, Math.max(64, Math.round((512 * h) / w)))
  const pen = sheet.getContext('2d')!
  const H = sheet.height
  if (bg) {
    pen.fillStyle = bg
    pen.fillRect(0, 0, 512, H)
  }
  pen.fillStyle = fg
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.font = `700 ${Math.round(H * (subtitle ? 0.58 : 0.74))}px "Apple SD Gothic Neo", system-ui, sans-serif`
  pen.fillText(title, 256, H * (subtitle ? 0.36 : 0.53), 486)
  if (subtitle) {
    pen.font = `500 ${Math.round(H * 0.23)}px system-ui, sans-serif`
    pen.fillText(subtitle, 256, H * 0.82, 484)
  }
  const map = canvasMap(sheet, false)
  const m = new T.MeshLambertMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: brightness,
    alphaTest: 0.28,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), m)
  mesh.name = title
  mesh.position.fromArray(pt)
  mesh.rotation.y = -angle
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
export const polar = (r: number, a: number, y: number): Point => [r * Math.cos(a), y, r * Math.sin(a)]
export function litSurface(brightness = 0) {
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    emissive: 0xffffff,
    emissiveIntensity: brightness,
    specular: 0x3a454d,
    shininess: 34,
  })
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;',
    )
  }
  return mat
}
