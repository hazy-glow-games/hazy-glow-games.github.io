import { at, box, word } from './art'
import { layout, width } from './layout'
import { games, stickers } from './prizes'
import { stickerY } from './stickers'

import type { Camera, Renderable, RenderAPI, Thing } from '@hazy-glow-games/kaji/2d'
import type { Claw } from './crane'
import type { Layout } from './layout'
import type { Game, Prize } from './prizes'
import type { Placement } from './stickers'

export const images = [
  'sky', 'city', 'window', 'floor', 'pool', 'pool-blue', 'bay', 'claw', 'cabinet', 'monitor',
  'stick', 'buttons', 'grip', 'carriage', 'cable', 'shells', 'carts', 'stickers', 'signs', 'tray',
  'idle', 'letters', 'covers', 'insert', 'plant', 'lights',
].map(name => `/assets/images/${name}.png`)

function prizeImage(render: RenderAPI, item: Prize, x: number, y: number, rotate = 0, size = 34, opacity = 1): Renderable {
  if ('name' in item) {
    const i = stickers.indexOf(item)
    return { ...render.image('stickers', box(x - size / 2, y - size / 2, size, size), {
      source: box(i % 4 * 44, Math.floor(i / 4) * 44, 44, 44), rotate,
    }), opacity }
  }
  const w = Math.round(size * 0.875)
  return render.image('carts', box(x - w / 2, y - size / 2, w, size), {
    source: box(games.indexOf(item) * 28, 0, 28, 32), rotate,
  })
}

/** The contents roll with the ball. Reflected ceiling lights stay above it. */
export function capsule(item: Prize, angle: () => number): Thing['render'] {
  const color = 'name' in item ? (stickers.indexOf(item) * 2 + 3) % 7 : games.indexOf(item)
  const column = color * 46
  return function drawCapsule(_STATE, { render }, _camera, thing) {
    const x = Math.round(thing.box.x + thing.box.width / 2)
    const y = Math.round(thing.box.y + thing.box.height / 2)
    const shell = box(x - 21, y - 21, 42, 42)
    return [
      render.image('shells', shell, { source: box(column, 0, 46, 46) }),
      prizeImage(render, item, x, y, Math.round(angle() * 180 / Math.PI), 'name' in item ? 36 : 30),
      render.image('shells', shell, { source: box(column, 46, 46, 46) }),
    ]
  }
}

export interface Display {
  pan: number
  claw: Claw
  stick: number
  pressed: boolean
  aiming: boolean
  tray?: Prize
  held?: Game
  inserted?: Game
  insertion: number
  status: string
  time: number
  decals: Placement[]
  placing?: Placement
}

/** The artwork includes extra rows for portrait screens. Keep the lettering,
 * controls and cabinet proportions at their native pixel scale. */
function panels(render: RenderAPI, name: 'bay' | 'claw' | 'cabinet', frame: Layout): Renderable[] {
  const { extra, base, crt } = frame
  const strip = (start: number, top: number, h: number): Renderable =>
    render.image(name, box(0, top, width, h), { source: box(0, start, width, h) })
  if (name === 'bay') return [strip(0, -extra, 109), strip(255 - extra, 109 - extra, 240 + extra)]
  const upper = name === 'claw'
    ? [strip(0, -extra, 109), strip(255 - extra, 109 - extra, 357 + extra)]
    : [
        strip(0, -extra, 74),
        strip(154 - extra + crt, 74 - extra, extra - crt + 244),
        ...(crt ? [strip(398, 318 - crt, crt)] : []),
        strip(464, 318, 148),
      ]
  return [...upper, ...(base ? [strip(612, 466, base)] : []), strip(682, 466 + base, 14)]
}

function light(render: RenderAPI, column: number, x: number, y: number, size: number, opacity: number): Renderable {
  return {
    ...render.image('lights', box(x - size / 2, y - size / 2, size, size), { source: box(column * 48, 0, 48, 48) }),
    opacity,
  }
}

export function room(render: RenderAPI, camera: Camera, view: Display): Renderable[] {
  const frame = layout(camera, view.pan)
  const { distance, base } = frame
  const shift = distance * view.pan
  const top = base - 254
  const w = Math.max(camera.width, 1766)
  const margin = (w - camera.width) / 2
  const left = (speed: number): number => camera.x - margin - Math.min(margin, shift * speed)
  const beacon = Math.max(0, Math.cos(view.time / 390)) ** 8
  return [
    render.fillRect(camera, '#090c25'),
    render.image('sky', box(left(0.03), top - 225, w, 869)),
    render.image('city', box(left(0.18), top, w, 644)),
    light(render, 1, left(0.18) + 509 * w / 1536, top + 386, 32, beacon),
    render.image('window', box(left(0.38), top - 225, w, 917)),
    render.image('floor', box(left(0.58), 438 + base, w, 375)),
    render.fillRect(camera, '#10082540'),
    render.image('pool', box(-160, 429 + base, 692, 224)),
    render.image('pool-blue', box(distance - 160, 429 + base, 692, 224)),
    render.image('plant', box(-225, 233 + base, 204, 245)),
    ...panels(render, 'bay', frame),
  ]
}

function grabber(render: RenderAPI, view: Display, extra: number): Renderable[] {
  const { claw } = view
  const x = Math.round(claw.x), y = Math.round(claw.y)
  const frame = Math.round(claw.spread) - 8
  const parts = []
  if (view.aiming && claw.phase === 'aim') {
    const end = Math.round(claw.guide)
    for (let j = y + 7; j < end - 6; j += 7) parts.push(render.fillRect(box(x, j, 1, 3), '#8affffb0'))
    for (let i = 0; i < 4; i++) parts.push(render.fillRect(box(x - i, end - i, i * 2 + 1, 1), '#b5fffc'))
  }
  for (let top = 87 - extra; top < y - 42; top += 6) parts.push(render.image('cable', box(x - 5, top, 10, 6)))
  parts.push(render.image('carriage', box(x - 26, 74 - extra, 52, 23)))
  parts.push(render.image('grip', box(x - 44, y - 46, 88, 68), {
    source: box(frame % 9 * 88, Math.floor(frame / 9) * 68, 88, 68),
  }))
  return parts
}

function controls(render: RenderAPI, arcade: boolean, view: Display, status: string): Renderable[] {
  const active = view.pan === Number(arcade)
  const stick = active ? Math.round(view.stick * 3) : 0
  return [
    render.image('stick', box(43, 328, 84, 65), { source: box((3 + stick) * 68, 0, 68, 53) }),
    render.image('buttons', box(247, 345, 78, 46), {
      source: box(active && view.pressed ? 64 : 0, arcade ? 38 : 0, 64, 38),
    }),
    ...word(status, 186, 363, 2, 2),
    render.fillRect(box(147, 383, 7 + 8 * (Math.floor(view.time / 180) % 10), 1), '#6dfff5'),
  ]
}

function door(render: RenderAPI, item: Prize): Renderable[] {
  const sticker = 'name' in item
  return [
    render.image('tray', box(130, 418, 112, 44)),
    prizeImage(render, item, 153, 440, 0, sticker ? 44 : 36),
    ...word(sticker ? 'PLACE' : 'TAKE', 205, 433, 2, 2),
  ]
}

function screen(render: RenderAPI, view: Display): Renderable[] {
  const idle = render.image('idle', box(0, 0, 200, 144))
  if (view.pan < 0.5) return [idle]
  if (view.insertion) return [
    idle, ...word('READING', 100, 56, 2, 2),
    render.fillRect(box(60, 90, Math.round(80 * view.insertion), 2), '#52ffef'),
  ]
  if (view.inserted) return [
    idle,
    render.image('covers', box(52, 7, 96, 96), { source: box(96 * games.indexOf(view.inserted), 0, 96, 96) }),
    ...word('PRESS PLAY', 100, 113, view.time % 1100 < 800 ? 1 : 0, 2),
  ]
  return [
    idle,
    render.image('insert', box(73, 17 + 2 * Math.sin(view.time / 320), 54, 60)),
    ...word('INSERT CART', 100, 83, 2, 2),
    ...word(view.pressed || view.held ? 'USE THE SLOT BELOW' : 'WIN ONE AT THE CLAW', 100, 111, view.pressed ? 1 : 0),
  ]
}

function slot(render: RenderAPI, view: Display): Renderable[] {
  const cart = view.insertion ? view.held : view.inserted
  if (!cart) return [
    ...word('>             <', 186, 437, view.time % 1000 < 600 ? 2 : 0),
    render.fillRect(box(154, 443, 64, 1), view.pressed ? '#ff66b3' : view.held ? '#6ffff7' : '#4999bf'),
    ...(view.held ? [light(render, 0, 152, 440, 28, 0.7), light(render, 0, 220, 440, 28, 0.7)] : []),
  ]
  const h = view.inserted ? 5 : Math.round(54 - view.insertion * 49)
  return [
    render.image('carts', box(162, 445 - h, 48, h), {
      source: box(games.indexOf(cart) * 28, 0, 28, Math.max(1, Math.round(32 * h / 54))),
    }),
    ...(view.inserted ? [
      render.fillRect(box(159, 450, 54, 10), '#0c0b2c'), ...word('EJECT', 186, 451, 3),
    ] : []),
  ]
}

function decals(render: RenderAPI, view: Display, side: number, frame: Layout): Renderable[] {
  const marks = view.decals.filter(mark => mark.side === side && mark.id !== view.placing?.id)
  const preview = view.placing
  if (preview?.side === side) marks.push(preview)
  return marks.map(mark => prizeImage(render, stickers.find(item => item.id === mark.id)!,
    mark.x, stickerY(mark.y, side, frame), mark.angle, 48, mark === preview ? 0.78 : 1))
}

export function machines(render: RenderAPI, camera: Camera, view: Display): Renderable[] {
  const frame = layout(camera, view.pan)
  const { distance, visible, extra, crt } = frame
  const arc = view.pan === 1
  const small = visible < 81
  const signX = arc ? -1 : camera.width - 75
  const bob = Math.round(Math.sin(view.time / 350) * 2)
  const gleam = (delay: number): number => Math.max(0, Math.cos(view.time / 840 + delay)) ** 32
  const label = view.inserted ? 'PLAY' : view.insertion ? 'BOOT' : 'INSERT'
  return [
    at(-camera.x, -camera.y, [
      ...grabber(render, view, extra),
      ...panels(render, 'claw', frame),
      light(render, 0, 298, 16 - extra, 42, gleam(2)),
      light(render, 2, 108, 38 - extra, 36, gleam(5)),
      ...controls(render, false, view, view.status),
      ...(view.tray ? door(render, view.tray) : []),
      ...decals(render, view, 0, frame),
      at(distance, 0, [
        at(36, 88 - crt, screen(render, view), 1.5),
        render.image('monitor', box(36, 88 - crt, 300, 216)),
        ...panels(render, 'cabinet', frame),
        light(render, 0, 78, 20 - extra, 46, gleam(1)),
        light(render, 2, 297, 18 - extra, 36, gleam(4)),
        ...controls(render, true, view, label),
        ...slot(render, view),
        ...decals(render, view, 1, frame),
      ]),
    ]),
    ...(view.pan === 0 || arc ? [render.image('signs', box(signX, 196 - camera.y - crt + bob, 76, 26), {
      source: box(0, (Number(arc) + (small ? 2 : 0)) * 26, 76, 26),
    })] : []),
  ]
}
