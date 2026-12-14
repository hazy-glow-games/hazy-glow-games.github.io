import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { makeGame } from '@hazy-glow-games/kaji/2d'
import { createScopedUUID } from '@hazy-glow-games/kaji/hosts'
import { getNullRenderer } from '@hazy-glow-games/kaji/hosts/renderers/null'

import { readCartridge } from '@hazy-glow-games/kaji/cartridge'
import { height, layout, pixels, width } from '../src/layout'
import { games, pile, prizes, stickers } from '../src/prizes'
import { createArcade } from '../src/scene'
import { place, restoreStickers, stickerY } from '../src/stickers'

const step = 1000 / 90

async function boot(t, size = { width: 800, height: 536 }) {
  const { host } = getNullRenderer({ generateUUID: createScopedUUID('arcade') })
  const won = []
  const played = []
  const inserted = []
  const arcade = createArcade(host.generateUUID, {
    won: item => won.push(item.id), pan() {}, hand() {}, inserted: game => inserted.push(game.id), play: game => played.push(game.id),
  })
  const loading = { id: 'load', plugins: {}, input: [], assets: {}, things: [] }
  let resize
  let viewport = size
  const game = await makeGame([arcade.scene], loading, {
    host: {
      ...host, get viewport() { return viewport }, loadBytes: path => readFile('public' + path),
      subscribeResize(notify) {
        resize = next => { viewport = next; notify(next) }
        return () => {}
      },
    },
    viewport: 'host', loopMode: { type: 'fixed', fixedStep: step },
  })
  t.after(() => game.destroy())
  await game.ready()
  let state = game.step(step)
  function frames(count) {
    for (let i = 0; i < count; i++) state = game.step(step)
  }
  function until(done, limit = 650) {
    for (let i = 0; i < limit && !done(); i++) frames(1)
    assert.ok(done(), `Timed out at ${arcade.view.claw.phase}`)
  }
  function balls() {
    return state.things.filter(thing => !['wall', 'gripper'].includes(thing.type))
      .map(({ id, type, box }) => ({ id, type, x: box.x + box.width / 2, y: box.y + box.height / 2 }))
  }
  return { ...arcade, resize, frames, until, won, balls, played, inserted }
}

test('a pinched body rises with the claw, falls free and only scores past the chute', async t => {
  const { frames, until, won, balls, view, input } = await boot(t, pixels({ width: 390, height: 844 }))
  const initial = balls()
  assert.equal(initial.length, 25)
  frames(120)
  assert.ok(balls().every((ball, i) => ball.y > initial[i].y + 20))
  const top = balls().sort((a, b) => a.y - b.y)[0]
  const held = () => balls().find(ball => ball.id === top.id)
  input.action = true
  until(() => view.claw.phase === 'carry')
  assert.ok(held().y < top.y - 80)
  assert.ok(view.claw.spread < 28)
  until(() => view.claw.phase === 'release')
  assert.ok(held().x < 50)
  until(() => held().y > 180)
  const y = held().y
  frames(6)
  assert.ok(held().y > y + 15)
  assert.deepEqual(won, [])
  until(() => won.length > 0)
  assert.deepEqual(won, [top.type])
  assert.equal(held(), undefined)
  assert.equal(view.tray.id, top.type)
})

test('rotating during a carry keeps the same ball between the pads', async t => {
  const portrait = pixels({ width: 390, height: 844 })
  const landscape = pixels({ width: 844, height: 390 })
  const { input, view, resize, frames, until, balls, won } = await boot(t, portrait)
  frames(120)
  const top = balls().sort((a, b) => a.y - b.y)[0]
  input.action = true
  until(() => view.claw.phase === 'carry')
  assert.ok(view.claw.y < 80)
  for (const size of [landscape, portrait, landscape]) {
    resize(size)
    frames(5)
    const ball = balls().find(ball => ball.id === top.id)
    assert.equal(view.claw.y, size === landscape ? 135 : 55)
    assert.ok(Math.hypot(ball.x - view.claw.x, ball.y - view.claw.y) < 11)
  }
  until(() => won.length > 0)
  assert.deepEqual(won, [top.type])
})

test('an early Drop waits for the first row to land', async t => {
  const { input, frames, until, view, won } = await boot(t)
  frames(22)
  const home = view.claw.y
  input.action = true
  frames(15)
  assert.equal(view.claw.y, home)
  assert.deepEqual(won, [])
  until(() => won.length > 0)
  assert.deepEqual(won, ['thorge'])
})

test('the pile comes to rest together and wakes on the next drop', async t => {
  const { input, frames, until, balls, won } = await boot(t)
  frames(200)
  const settled = balls()
  input.target = 271
  frames(270)
  assert.deepEqual(balls(), settled)
  input.action = true
  until(() => won.length > 0)
  assert.deepEqual(won, ['mech-survivor'])
})

test('an off-center grip can miss and leaves the capsule in play', async t => {
  const { input, frames, until, view, won, balls } = await boot(t)
  frames(130)
  const stock = balls().map(ball => ball.id)
  input.target = 223
  input.action = true
  frames(1)
  until(() => view.claw.phase === 'pinch')
  until(() => view.claw.phase === 'aim')
  assert.deepEqual(won, [])
  assert.equal(view.tray, undefined)
  assert.deepEqual(balls().map(ball => ball.id), stock)
  assert.ok(balls().every(ball => ball.y <= 328))
})

test('every layer is reachable, including the corners, and an empty bin restocks', async t => {
  const { input, view, frames, until, won, balls } = await boot(t)
  frames(120)
  const stock = pile.flat()
  for (let i = 0; i < stock.length; i++) {
    const top = balls().sort((a, b) => a.y - b.y)[0]
    input.target = top.x
    input.action = true
    frames(1)
    until(() => view.claw.phase === 'aim')
    assert.equal(won[i], top.type)
    frames(32)
  }
  assert.deepEqual([...won].sort(), stock.map(prize => prize.id).sort())
  assert.equal(balls().length, stock.length)
  assert.equal(new Set(won).size, prizes.length)
})

test('winning, taking, panning and inserting are separate. Empty Play cannot discover a game', async t => {
  const { frames, until, view, input, pan, played, inserted } = await boot(t)
  frames(105)
  input.action = true
  frames(1)
  until(() => view.claw.phase === 'aim')
  assert.equal(view.tray, games[0])
  assert.equal(view.held, undefined)
  pan(true)
  frames(28)
  assert.ok(view.pan > 0 && view.pan < 1)
  until(() => view.pan === 1)
  input.slot = true
  frames(90)
  assert.equal(view.inserted, undefined)
  input.reduced = true
  pan(false)
  frames(1)
  input.slot = true
  frames(1)
  assert.equal(view.tray, undefined)
  assert.equal(view.held, games[0])
  pan(true)
  frames(1)
  input.reduced = false
  input.action = true
  frames(80)
  assert.deepEqual(played, [])
  assert.equal(view.inserted, undefined)
  input.slot = true
  frames(14)
  assert.ok(view.insertion > 0 && view.insertion < 1)
  assert.equal(view.inserted, undefined)
  assert.deepEqual(inserted, [])
  until(() => !!view.inserted)
  assert.deepEqual(inserted, ['thorge'])
  assert.equal(view.held, undefined)
  assert.equal(view.inserted, games[0])
  input.action = true
  frames(1)
  assert.deepEqual(played, ['thorge'])
  input.slot = true
  frames(1)
  assert.equal(view.inserted, undefined)
  assert.equal(view.held, games[0])
})

test('a cartridge from the case still requires the slot, even with reduced motion', async t => {
  const { view, input, frames, take, pan, inserted, played } = await boot(t)
  input.reduced = true
  pan(true)
  frames(1)
  for (const cart of games) {
    take(cart)
    input.action = true
    frames(1)
    assert.equal(view.inserted, undefined)
    assert.deepEqual(played, [])
    input.slot = true
    frames(2)
    assert.equal(view.inserted, cart)
    assert.equal(view.held, undefined)
    input.slot = true
    frames(1)
    assert.equal(view.held, cart)
    assert.equal(view.inserted, undefined)
  }
  assert.deepEqual(inserted, games.map(cart => cart.id))
})

test('all four earned downloads are executable kaji PNGs with the right manifests', async () => {
  for (const cart of games) {
    const bytes = await readFile(`public/cartridges/${cart.id}.cartridge.png`)
    const { manifest, payload } = await readCartridge(bytes)
    assert.equal(manifest.id, `games.hazyglow.${cart.id}`)
    assert.equal(manifest.title, cart.title)
    assert.equal(manifest.runtime, 'javascript')
    assert.equal(manifest.entry, 'game.js')
    assert.ok(payload.length > 0)
  }
})

test('touch targets, side peeks and sticker anchors survive aspect changes', () => {
  const marks = []
  for (const [w, h] of [[320, 568], [390, 844], [844, 390], [1440, 900], [2560, 1080]]) {
    const size = pixels({ width: w, height: h })
    for (const side of [0, 1]) {
      const frame = layout(size, side)
      const left = side * frame.distance - frame.x
      assert.ok(left >= 0 && left + width <= size.width)
      assert.ok(frame.y <= -frame.extra && frame.y + size.height >= height + frame.base)
      assert.ok(frame.visible > 20 && frame.visible < width / 3)
      for (const y of [8, 50, 74, 92, 186, 300, 315, 355, 426, 472]) {
        const mark = { id: stickers[side].id, x: 153, y, side, angle: 15 }
        const screen = stickerY(y, side, frame)
        const result = place(mark, frame, mark.x, screen)
        assert.ok(Math.abs(result.y - y) < 0.001)
        marks[side] = result
      }
    }
  }
  assert.deepEqual(restoreStickers(JSON.stringify(marks), new Set(stickers)), marks)
  assert.deepEqual(restoreStickers(JSON.stringify(marks), new Set()), [])
  assert.deepEqual(restoreStickers('bad data', new Set(stickers)), [])
})
