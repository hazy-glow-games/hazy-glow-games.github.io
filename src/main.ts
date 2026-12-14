import { makeGame } from '@hazy-glow-games/kaji/2d'
import { getCanvas2DRenderer } from '@hazy-glow-games/kaji/hosts/renderers/canvas2d'
import { clamp } from '@hazy-glow-games/kaji/math'

import { wirePrizes } from './carry'
import { createConsole } from './console'
import { fillCase, thumbnail } from './collection'
import { height, layout, pixels, width } from './layout'
import { prizes } from './prizes'
import { createArcade } from './scene'
import { place, restoreStickers, stickerY } from './stickers'

import type { Viewport } from '@hazy-glow-games/kaji/core/host'
import type { Game, Prize, Sticker } from './prizes'
import './styles.css'

const canvas = document.querySelector('canvas')!
const { host: browser } = getCanvas2DRenderer({ canvas, renderMode: 'pixel', pixelRatio: 2 })
canvas.tabIndex = -1
const controls = document.getElementById('controls')!
const machine = document.getElementById('machine')!
const nav = document.querySelector('nav')!
const editor = document.getElementById('editor')!
const button = (id: string) => document.querySelector<HTMLButtonElement>(`#${id}`)!
const notice = document.getElementById('notice')!
const guide = document.querySelector<HTMLDialogElement>('#guide')!
const collection = document.querySelector<HTMLDialogElement>('#collection')!
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const listeners = new AbortController()
const { signal } = listeners

function read(key: string): string {
  try { return browser.storage?.get(key) ?? '' } catch { return '' }
}
function save(key: string, value: string): void {
  try { browser.storage?.set(key, value) } catch { /* Session-only play in restricted browsers. */ }
}

const saved = read('arcade.prizes').split(',')
const owned = new Set(prizes.filter(item => saved.includes(item.id)))
const player = createConsole(read, save)
const arcade = createArcade(browser.generateUUID, {
  won, pan: fit,
  hand(item) {
    button('hand').hidden = !item
    document.getElementById('held')!.replaceChildren(...(item ? [thumbnail(item)] : []))
    notice.textContent = item ? 'Cartridge in hand. Place it in the arcade slot.' : 'Hand empty'
  },
  inserted(cart) {
    notice.textContent = `${cart.title} inserted. Press Play.`
  },
  play(cart) {
    queueMicrotask(() => {
      void player.start(cart)
      resume()
    })
  },
})
player.dialog.addEventListener('close', resume)
wirePrizes(arcade, { edit, preview, stick: () => finish('stick') }, signal)
const { input, view } = arcade
view.decals = restoreStickers(read('arcade.stickers'), owned)

function fit(progress: number): void {
  const screen = browser.viewport
  const size = pixels(screen)
  const frame = layout(size, progress)
  const active = progress === 1
  controls.inert = progress !== 0 && !active
  if (controls.inert) return
  const sx = screen.width / size.width
  const sy = screen.height / size.height
  const left = (active ? frame.distance : 0) - frame.x
  const tall = height + frame.base + frame.extra
  machine.style.transform = `translate(${left * sx}px, ${-frame.y * sy}px) scale(${sx},${sy})`
  button('place').style.top = `${-frame.extra}px`
  button('place').style.height = `${tall}px`
  const edge = button('pan')
  edge.style.top = `${(-frame.y - frame.extra) * sy}px`
  edge.style.height = `${tall * sy}px`
  edge.style.width = `${(frame.visible + 5) * sx}px`
  edge.style.left = active ? '0' : 'auto'
  edge.style.right = active ? 'auto' : '0'
  edge.ariaLabel = active ? 'Go to claw machine' : 'Go to arcade cabinet'
  const glass = button('glass')
  glass.style.top = `${active ? 88 - frame.crt : 77 - frame.extra}px`
  glass.ariaLabel = active ? 'Arcade screen' : 'Aim the claw'
  button('action').ariaLabel = active ? 'Play' : 'Drop claw'
  button('slot').ariaLabel = active ? 'Insert or eject cartridge' : 'Prize tray'
}

function count(): void {
  document.getElementById('count')!.textContent = `${owned.size}/${prizes.length}`
  button('bag').ariaLabel = `My prizes, ${owned.size} of ${prizes.length}`
}

function won(item: Prize): void {
  owned.add(item)
  save('arcade.prizes', [...owned].map(prize => prize.id).join(','))
  count()
  notice.textContent = `Won ${'name' in item ? item.name + ' sticker' : item.title}. Tap the prize tray.`
}

// Semantic buttons share the scene's camera and replace the default canvas input.
const host = {
  ...browser, subscribeInput: undefined,
  get viewport() { return pixels(browser.viewport) },
  subscribeResize: (notify: (size: Viewport) => void) => browser.subscribeResize!(() => {
    notify(host.viewport)
    fit(view.pan)
  }),
}
const game = await makeGame([arcade.scene], { id: 'loading', assets: {}, input: [], things: [], plugins: {} }, {
  host, viewport: 'host', loopMode: { type: 'fixed', fixedStep: 1000 / 90, maxUpdatesPerFrame: 9 },
})

function reset(): void {
  input.axis = 0
  input.target = undefined
  input.action = input.slot = false
}

function resume(): void {
  if (document.hidden || guide.open || collection.open || player.dialog.open) {
    reset()
    game.stop()
  } else game.start()
}

function open(dialog: HTMLDialogElement): void {
  dialog.showModal()
  resume()
}

function showPrizes(): void {
  fillCase(owned, view.decals, (cart: Game) => {
    collection.close()
    arcade.take(cart)
  }, (item: Sticker) => {
    collection.close()
    edit(item)
  })
  open(collection)
}

for (const dialog of [guide, collection]) {
  dialog.querySelector<HTMLButtonElement>('.close')!.onclick = () => dialog.close()
  dialog.onclick = event => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close()
    }
  }
  dialog.onclose = resume
}

function edit(item: Sticker): void {
  reset()
  const previous = view.decals.find(mark => mark.id === item.id)
  view.placing = previous ? { ...previous } : { id: item.id, side: view.pan, x: 186, y: 159, angle: 0 }
  if (previous && previous.side !== view.pan) arcade.pan(!!previous.side)
  nav.hidden = true
  editor.hidden = button('place').hidden = false
  button('peel').hidden = !previous
  for (const control of deck) control.tabIndex = -1
  document.getElementById('selected')!.replaceChildren(thumbnail(item))
  document.getElementById('sticker-name')!.textContent = item.name
  if (tabbing) surface.focus()
  notice.textContent = `Place ${item.name} on either machine. Use arrows to position, C to switch, Space to stick.`
}

function finish(action: 'stick' | 'peel' | 'cancel'): void {
  if (action === 'stick' && controls.inert) return
  const mark = view.placing!
  if (action !== 'cancel') {
    view.decals = view.decals.filter(item => item.id !== mark.id)
    if (action === 'stick') view.decals.push(mark)
    save('arcade.stickers', JSON.stringify(view.decals))
    if (view.tray?.id === mark.id) view.tray = undefined
  }
  view.placing = undefined
  editor.hidden = button('place').hidden = true
  nav.hidden = false
  for (const control of deck) control.tabIndex = 0
  notice.textContent = action === 'peel' ? 'Sticker removed' : action === 'stick' ? 'Sticker placed' : 'Cancelled'
}

function preview(event: PointerEvent): boolean {
  const rect = machine.getBoundingClientRect()
  const x = (event.clientX - rect.left) * width / rect.width
  const y = (event.clientY - rect.top) * height / rect.height
  const frame = layout(host.viewport, view.pan)
  view.placing = place(view.placing!, frame, x, y)
  return x >= 0 && x <= width && y >= -frame.extra && y <= height + frame.base
}

const surface = button('place')
const deck = ['glass', 'left', 'right', 'action', 'slot'].map(button)
surface.onclick = event => {
  if (view.placing && !event.detail) finish('stick')
}
button('cancel').onclick = () => finish('cancel')
button('peel').onclick = () => finish('peel')
button('rotate').onclick = () => {
  const mark = view.placing!
  mark.angle = (mark.angle + 15) % 360
}

function pointerControl(id: string, move: (position: number, down: boolean) => void): void {
  const el = button(id)
  function point(event: PointerEvent, down: boolean): void {
    const bounds = el.getBoundingClientRect()
    move(clamp((event.clientX - bounds.left) / bounds.width, 0, 1), down)
  }
  el.onpointerdown = event => {
    if (event.button !== 0) return
    el.setPointerCapture(event.pointerId)
    point(event, true)
  }
  el.onpointermove = event => {
    if (el.hasPointerCapture(event.pointerId)) point(event, false)
  }
  if (id !== 'glass') el.onlostpointercapture = () => { input.axis = 0 }
}

pointerControl('glass', (position, down) => {
  input.target = 16 + 340 * position
  if (down && view.pan === 1) input.action = true
})
button('glass').onclick = event => {
  if (!event.detail) input.action = true
}
pointerControl('stick', position => { input.axis = clamp((position - 0.5) * 3, -1, 1) })
for (const [id, direction] of [['left', -1], ['right', 1]] as const) {
  pointerControl(id, () => { input.axis = direction })
  button(id).onclick = event => {
    if (!event.detail) input.target = view.pan ? 186 + direction * 110 : view.claw.x + direction * 8
  }
}
button('action').onclick = () => { input.action = true }

const slot = button('slot')
slot.onclick = () => {
  if (view.placing) return
  if (view.pan) input.slot = true
  else if (!view.tray) showPrizes()
  else if ('name' in view.tray) edit(view.tray)
  else input.slot = true
}
button('pan').onclick = () => arcade.pan(!view.pan)
button('bag').onclick = showPrizes
button('help').onclick = () => open(guide)

let muted = read('arcade.mute') === 'true'
let unlocked = false
function applySound(): void {
  input.muted = muted || !unlocked
  button('sound').setAttribute('aria-pressed', String(!muted))
}
function unlock(): void {
  if (unlocked || muted) return
  unlocked = true
  void host.audio?.unlock()
  applySound()
}
button('sound').onclick = () => {
  muted = !muted
  save('arcade.mute', String(muted))
  unlock()
  applySound()
}
window.addEventListener('pointerup', unlock, { signal })
window.addEventListener('blur', reset, { signal })
let tabbing = false
window.addEventListener('keydown', event => {
  if (event.code === 'Tab') {
    tabbing = true
    return
  }
  if (guide.open || collection.open || player.dialog.open || event.ctrlKey || event.metaKey || event.altKey) return
  if (tabbing && event.target instanceof HTMLButtonElement && (event.code === 'Space' || event.code === 'Enter')) return
  unlock()
  if (event.code === 'KeyC' && !event.repeat) arcade.pan(!view.pan)
  if (view.placing) {
    const mark = view.placing
    const frame = layout(host.viewport, view.pan)
    const dx = Number(event.code === 'ArrowRight') - Number(event.code === 'ArrowLeft')
    const dy = Number(event.code === 'ArrowDown') - Number(event.code === 'ArrowUp')
    if (dx || dy) view.placing = place(mark, frame, mark.x + dx * 4, stickerY(mark.y, mark.side, frame) + dy * 4)
    if (event.code === 'Escape') finish('cancel')
    if (event.code === 'KeyR') button('rotate').click()
    if ((event.code === 'Space' || event.code === 'Enter') && !event.repeat) finish('stick')
    event.preventDefault()
    return
  }
  if (event.repeat) return
  switch (event.code) {
    case 'ArrowLeft': case 'KeyA': input.axis = -1; break
    case 'ArrowRight': case 'KeyD': input.axis = 1; break
    case 'Space': case 'Enter': case 'ArrowDown': input.action = true; break
    case 'KeyI': slot.click(); break
    case 'Escape': if (view.held) arcade.take(); else arcade.pan(false); break
    case 'KeyP': showPrizes(); break
    case 'KeyM': button('sound').click(); break
    default: return
  }
  event.preventDefault()
}, { signal })
window.addEventListener('pointerdown', () => { tabbing = false }, { signal })
window.addEventListener('keyup', event => {
  if (['KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight'].includes(event.code)) input.axis = 0
}, { signal })

function setMotion(): void { input.reduced = motion.matches }
motion.addEventListener('change', setMotion, { signal })
document.addEventListener('visibilitychange', resume, { signal })
window.addEventListener('pageshow', resume, { signal })
window.addEventListener('pagehide', event => {
  game.stop()
  if (!event.persisted) {
    listeners.abort()
    void game.destroy()
  }
}, { signal })

await game.ready()
fit(0)
count()
applySound()
setMotion()
game.step(1000 / 90)
document.getElementById('loading')!.hidden = true
nav.hidden = controls.hidden = false
resume()
