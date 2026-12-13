import * as T from 'three'
import { canvasMap } from './architecture'
import { TAU, random } from './batch'

// Redrawn interpretation of the landscape panel. No photo pixels are
// baked into the building. The billboard and the perforated skin have
// independent texel densities and face different directions.
export function landscapePanel(parent: T.Group) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 480
  const g = canvas.getContext('2d')!
  const sky = g.createLinearGradient(0, 0, 0, 480)
  sky.addColorStop(0, '#6dabd3')
  sky.addColorStop(0.48, '#cce5ec')
  sky.addColorStop(0.76, '#d4eddd')
  sky.addColorStop(1, '#83b5ae')
  g.fillStyle = sky
  g.fillRect(0, 0, 768, 480)
  g.fillStyle = '#fff3b6'
  g.beginPath()
  g.arc(420, 159, 62, 0, TAU)
  g.fill()
  const rnd = random(525)
  for (const [i, ink] of ['#95b9c6', '#6ca593', '#44796e'].entries()) {
    g.fillStyle = ink
    g.beginPath()
    for (let x = 0; x <= 768; x += 4) {
      const h =
        190 +
        52 * i -
        (81 * Math.abs(x - 390)) / 390 +
        22 * Math.sin(0.019 * x + i * 4) +
        9 * Math.cos(0.03 * x) +
        rnd() * 6
      g.lineTo(x, h)
    }
    g.lineTo(768, 337)
    g.lineTo(0, 337)
    g.fill()
  }
  g.beginPath()
  g.moveTo(0, 334)
  g.lineTo(768, 334)
  g.lineTo(768, 398)
  g.bezierCurveTo(200, 334, 420, 406, 570, 480)
  g.lineTo(290, 480)
  g.bezierCurveTo(163, 395, 550, 356, 0, 368)
  g.fillStyle = '#ebeee5'
  g.fill()
  g.strokeStyle = '#2b5b4c'
  g.lineWidth = 10
  g.beginPath()
  g.moveTo(-18, -12)
  g.quadraticCurveTo(84, 193, 324, -28)
  g.moveTo(804, -4)
  g.quadraticCurveTo(596, 106, 671, 222)
  g.stroke()
  for (let j = 0; j < 920; j++) {
    const a = TAU * rnd(),
      r = Math.sqrt(rnd())
    const x = (j % 2 ? 16 : 747) + 250 * Math.cos(a) * r
    const y = 62 + 214 * Math.sin(a) * r
    g.fillStyle = ['#15494d', '#2e6754', '#58905a', '#7d9b5a', '#406343'][j % 5]
    g.beginPath()
    g.ellipse(x, y, rnd() * 16 + 3, 3 + rnd() * 7, a, 0, TAU)
    g.fill()
  }
  const m = new T.Mesh(
    new T.PlaneGeometry(16.93, 10.55),
    new T.MeshLambertMaterial({ map: canvasMap(canvas, false) }),
  )
  m.name = 'plant-landscape-panel'
  m.position.set(75.41, 25.85, -45.087)
  m.rotation.y = Math.PI
  m.receiveShadow = true
  parent.add(m)
}

// Only the legible portions of the old lettering are used. The coloured
// line fills the less certain area with a continuation of the river motif.
export function arcPaint() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const g = canvas.getContext('2d')!
  g.textBaseline = 'middle'
  g.font = '800 70px "Apple SD Gothic Neo",system-ui,sans-serif'
  g.fillStyle = '#82922c'
  g.fillText('명품도시', 49, 84, 282)
  for (let i = 0; i < 3; i++) {
    g.beginPath()
    g.moveTo(315 + i * 51, 93 - i * 5)
    g.bezierCurveTo(514, 93 - i * 34, 563, 120 + i * 22, 913 - i * 46, 52 + i * 15)
    g.lineWidth = 9 - i * 2
    g.strokeStyle = ['#3585be', '#578cad', '#64b4c5'][i]
    g.stroke()
  }
  g.font = '800 91px "Apple SD Gothic Neo",system-ui,sans-serif'
  g.fillStyle = '#ba4d33'
  g.fillText('양산', 307, 175, 196)
  g.fillStyle = '#3d80b6'
  g.font = 'italic bold 58px cursive'
  g.fillText('Yangsan', 509, 174, 334)
  return canvasMap(canvas, false)
}
