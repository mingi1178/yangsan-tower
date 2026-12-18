// A data error in the traffic model must not drop the diorama: the scene runs without traffic, the
// reason is logged, and the retry control for the routes is offered.
import { launch, url } from './browser.mjs'
import assert from 'node:assert/strict'

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1170, height: 752 } })
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  // A split that does not add up to 1 is a data error that Traffic refuses at start-up.
  await page.route('**/scene/mobility.json', async (route) => {
    const net = await (await route.fetch()).json()
    const lane = net.paths.find((p) => p.mode === 'car' && p.next.length >= 2)
    lane.split = lane.next.map(() => 0.9)
    await route.fulfill({ json: net })
  })
  await page.goto(url)
  await page.waitForSelector('body[data-ready],body[data-failed]', { timeout: 20000 })
  assert.equal(await page.getAttribute('body', 'data-ready'), 'true', 'the scene must still start')
  await page.waitForSelector('#fallback', { state: 'hidden', timeout: 5000 })
  const state = await page.evaluate(() => ({
    lanes: ys.world.traffic.lanes.size,
    active: ys.world.traffic.active.length,
    terrain: ys.world.scene.children.length,
    trains: ys.world.trains.length,
  }))
  assert.equal(state.lanes, 0, 'no traffic')
  assert.equal(state.active, 0)
  // The rail tracks come from the same file, so no train is built either (as after a load error).
  assert.equal(state.trains, 0, 'no trains')
  assert.ok(state.terrain > 5, 'the diorama is built')
  assert.ok(
    errors.some((e) => e.includes('교통 모형을 만들지 못함') && e.includes('분기 비율 오류')),
    'console.error names the data error: ' + JSON.stringify(errors),
  )
  assert.equal(await page.isVisible('#fallback article'), false, 'no start-up error page')
  // The scene is drawn, even though it is idle when nothing moves.
  assert.ok((await page.evaluate(() => ys.renderer.info.render.frame)) > 0, 'the scene is drawn')
  await page.waitForSelector('#issue:not([hidden])')
  assert.match(await page.locator('#issue').innerText(), /경로 다시 불러오기/)
  // The retry control reloads the page, now with the real file.
  await page.unroute('**/scene/mobility.json')
  await Promise.all([page.waitForNavigation(), page.click('#issue')])
  await page.waitForSelector('body[data-ready="true"]', { timeout: 20000 })
  assert.ok(
    await page.evaluate(() => ys.world.traffic.lanes.size > 0),
    'traffic is back after the retry',
  )
  assert.ok(await page.evaluate(() => ys.world.trains.length > 0), 'the trains are back too')
  console.log(
    'bad split in mobility.json: scene runs without traffic, error logged, retry offered passed',
  )
} finally {
  await browser.close()
}
