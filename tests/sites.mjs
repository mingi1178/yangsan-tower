import { launch, open, shot } from './browser.mjs'
const view = {
  plant: [-24, 22, 38, 235, 24, 242],
  entrance: [25.2, 15.5, 1.95, 59, 15, 61],
  entryplan: [24, 1, -6, 180, 90, 162],
  creeksign: [18.2, 19, 13.95, 331, 12, 95],
  towerhead: [18.2, 123, 6.95, 257, 8, 64],
  stationfront: [-437, 10.6, 120, 274, 5, 236],
  park: [-31, 1, -189, 219, 42, 333],
  bridge: [-270, -2, 215, 129, 21, 202],
  ...Object.fromEntries([0, 90, 180, 270].map((a) => ['tower-' + a, [18.2, 80, 6.95, a, 9, 297]])),
}
const b = await launch()
try {
  const { page, errors } = await open(b, 1280, 880)
  await page.addStyleTag({ content: '.hud,header{display:none!important}' })
  const sites = process.argv.slice(2)
  for (let id of sites.length ? sites : Object.keys(view)) {
    await page.evaluate(([x, y, z, yaw, pitch, width]) => {
      const { c } = ys
      c.cancel()
      c.state.center.set(x, y, z)
      c.state.yaw = (yaw * Math.PI) / 180
      c.state.pitch = (pitch * Math.PI) / 180
      c.state.width = width
      c.apply()
    }, view[id])
    await shot(page, id)
  }
  if (errors.length) throw new Error(errors.join(' '))
} finally {
  await b.close()
}
