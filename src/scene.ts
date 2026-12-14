import { mergePlugins } from '@hazy-glow-games/kaji/core'
import { clamp, EASE } from '@hazy-glow-games/kaji/math'

import { createCrane } from './crane'
import { capsule, images, machines, room } from './display'
import { layout } from './layout'
import { sound } from './sounds'

import type { GenerateUUID } from '@hazy-glow-games/kaji/core'
import type { GameAPI, GamePlugin, Scene, Types2D } from '@hazy-glow-games/kaji/2d'
import type { Display } from './display'
import type { Game, Prize } from './prizes'
import type { Cue } from './sounds'

interface Controls {
  axis: number
  action: boolean
  slot: boolean
  reduced: boolean
  muted: boolean
  target?: number
}

interface Events {
  won: (item: Prize) => void
  pan: (progress: number) => void
  hand: (item?: Game) => void
  inserted: (game: Game) => void
  play: (game: Game) => void
}

export function createArcade(generateUUID: GenerateUUID, events: Events) {
  const input: Controls = { axis: 0, action: false, slot: false, muted: false, reduced: false }
  let destination = 0
  let transition = 0
  let pressedUntil = 0
  let aimingUntil = 0
  let lastCue: Cue | undefined

  function play(name: Cue, api: GameAPI): void {
    if (!input.muted) void api.FX.playSound(sound(name))
  }

  const crane = createCrane(generateUUID, {
    draw: capsule, sound: play,
    won(item, api) {
      view.tray = item
      play('win', api)
      events.won(item)
    },
  })
  const view: Display = {
    pan: 0, claw: crane.claw, status: 'READY', stick: 0, pressed: false, aiming: false, time: 0, insertion: 0, decals: [],
  }

  function pan(arcade: boolean): void {
    if (destination !== Number(arcade)) lastCue = 'pan'
    destination = Number(arcade)
    input.axis = 0
    input.target = undefined
    input.action = input.slot = false
  }

  /** A win reaches the tray first. Only a pickup from the tray or case fills the hand. */
  function take(game?: Game): void {
    if (view.insertion) return
    if (game && game === view.tray) view.tray = undefined
    if (game && game === view.inserted) view.inserted = undefined
    view.held = game
    events.hand(game)
    lastCue = 'move'
  }

  function cabinet(dt: number, api: GameAPI): void {
    if (view.insertion) {
      view.insertion += dt * 1.6
      if ((view.insertion >= 1 || input.reduced) && view.held) {
        view.inserted = view.held
        view.held = undefined
        view.insertion = 0
        events.inserted(view.inserted)
        play('insert', api)
      }
    } else if (input.slot && view.held) {
      view.inserted = undefined
      view.insertion = 0.01
      events.hand()
    } else if (input.slot && view.inserted) {
      take(view.inserted)
    } else if (input.action && view.inserted) {
      events.play(view.inserted)
    } else if (input.action || input.slot) {
      play('miss', api)
      pressedUntil += 500
    }
  }

  const update: GamePlugin = function update(STATE, API) {
    const dt = STATE.deltaTime / 1000
    if (lastCue) {
      play(lastCue, API)
      lastCue = undefined
    }
    const step = input.reduced ? 1 : dt / 0.74
    const last = transition
    transition += clamp(destination - transition, -step, step)
    view.pan = EASE.cubicInOut(transition)
    if (last !== transition) events.pan(view.pan)
    view.time = input.reduced ? 0 : STATE.now
    view.stick = input.axis
    if (input.target !== undefined || input.axis) aimingUntil = STATE.now + 1300
    view.aiming = aimingUntil > STATE.now
    if (input.action || input.slot) pressedUntil = STATE.now + 145
    view.pressed = pressedUntil > STATE.now
    const { x, y, extra } = layout(STATE.camera, view.pan)
    crane.resize(extra)
    if (view.insertion) cabinet(dt, API)
    else if (view.placing) {
      if (view.pan === destination) view.placing.side = destination
    } else if (view.pan === 0) {
      if (input.target !== undefined) crane.aim(input.target)
      else if (input.axis) crane.aim(crane.claw.x + input.axis * dt * 126)
      if (input.action && view.claw.phase === 'aim') {
        view.tray = undefined
        crane.drop()
      }
      if (input.slot && view.tray && !('name' in view.tray)) take(view.tray)
    } else if (view.pan === 1) cabinet(dt, API)
    input.action = input.slot = false
    input.target = undefined
    const camera = STATE.camera
    return { state: camera.x === x && camera.y === y ? STATE : API.moveCamera({ ...camera, x, y }) }
  }

  const scene: Scene = {
    id: 'arcade', things: crane.things, assets: { images, audio: [] }, input: [],
    plugins: mergePlugins<Types2D>(crane.plugins, {
      game: { update: { before: [update], after: [function status(STATE) {
        const { phase } = view.claw
        view.status = view.tray ? 'GOT IT!' : phase === 'aim' ? 'READY' : phase === 'release' ? '...' : phase
        return { state: STATE }
      }] } },
      render: {
        map: { after: [function drawRoom(STATE, { render }) {
          return { renderables: room(render, STATE.camera, view) }
        }] },
        ui: { during: [function drawMachines(STATE, { render }) {
          return { renderables: machines(render, STATE.camera, view) }
        }] },
      },
    }),
  }
  return { scene, view, input, pan, take }
}

export type Arcade = ReturnType<typeof createArcade>
