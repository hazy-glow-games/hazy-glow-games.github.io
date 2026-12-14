import { mergePlugins } from '@hazy-glow-games/kaji/core'
import Physics from '@hazy-glow-games/kaji/2d/plugins/physics'
import SpatialGrid from '@hazy-glow-games/kaji/2d/plugins/spatial'
import { clamp, EASE, lerp } from '@hazy-glow-games/kaji/math'

import { pile } from './prizes'
import type { GenerateUUID, UUID } from '@hazy-glow-games/kaji/core'
import type { GameAPI, GamePlugin, Thing, Types2D } from '@hazy-glow-games/kaji/2d'
import type { PhysicsFixture } from '@hazy-glow-games/kaji/2d/plugins/physics'
import type { Prize } from './prizes'

export const radius = 20
const chute = 41
const open = 34
const closed = 8
const prizeLayer = 1
const casing = 2
const hand = 4
const limits = (x: number): number => clamp(x, 87, 336)

type Phase = 'aim' | 'lower' | 'pinch' | 'lift' | 'carry' | 'release' | 'return'
export interface Claw {
  x: number
  y: number
  spread: number
  phase: Phase
  guide: number
}

interface CraneEvents {
  draw: (item: Prize, angle: () => number) => Thing['render']
  won: (item: Prize, api: GameAPI) => void
  sound: (name: 'drop' | 'grip' | 'miss' | 'chute', api: GameAPI) => void
}

/** The shoe stops the winch. The two rubber pads squeeze independently. */
function fingers(spread: number): PhysicsFixture[] {
  return [
    { id: 'shoe', offset: { x: 0, y: -23 }, shape: { kind: 'circle', r: 4 }, sensor: true },
    ...[-1, 1].map((side): PhysicsFixture => ({
      id: side < 0 ? 'left' : 'right', offset: { x: side * spread, y: 13 },
      shape: { kind: 'circle', r: 5 }, sensor: true,
    })),
  ]
}

export function createCrane(generateUUID: GenerateUUID, events: CraneEvents) {
  const spatial = SpatialGrid(48)
  const physics = Physics(generateUUID, spatial, {
    gravity: { x: 0, y: 670 }, maxCollisionIterations: 4, trackContacts: true,
    sleepVelocityThreshold: 0, penetrationSlop: 0.02,
  })
  const { api } = physics
  const stock = new Map<UUID, Prize>()
  let home = 135
  let ceiling = home
  const claw: Claw = { x: 211, y: home, spread: open, phase: 'aim', guide: 326 }
  let target = claw.x
  let elapsed = 0
  let grip: { thing: Thing, spring: UUID } | undefined
  let bottom = home
  let releaseWidth = open
  let delivered = false
  let quietSeconds = 0
  let filling = 0
  let origin = claw.x

  function solid(x: number, y: number, width: number, height: number, type = 'wall'): Thing {
    const thing = { id: generateUUID(), type, box: { x, y, width, height }, render: () => [] }
    api.addRigidBody(thing, {
      isStatic: true, friction: 0.76, bounce: 0.25, collisionMask: prizeLayer,
      collisionCategory: type === 'wall' ? casing : hand,
    })
    return thing
  }

  const gripper = solid(claw.x - 34, home - 28, 68, 56, 'gripper')
  api.setFixtures(gripper, fingers(open))

  function load(): Thing[] {
    // The bottom row falls up to 63 pixels in 0.44 s. Queue early drops
    // until it lands so a falling ball can't pass through the open hand.
    filling = 0.5
    return pile.flatMap((row, level) => row.map((item, index): Thing => {
      const toy = 'name' in item
      const x = 211 + (index - (row.length - 1) / 2) * 40
      const y = 270 - level * 41 - (index * 3 + level * 5) % 8
      const size = radius * 2
      const thing: Thing = {
        id: generateUUID(), type: item.id, box: { x: x - radius, y: y - radius, width: size, height: size },
        render: events.draw(item, () => api.getRigidBody(thing)!.angle),
      }
      stock.set(thing.id, item)
      api.addRigidBody(thing, {
        shape: { kind: 'circle', r: radius },
        angle: Math.cos(index * 2.5 + level * 5) * 0.18, angularDrag: 2.5,
        mass: toy ? 0.8 : 1, friction: 0.68, bounce: toy ? 0.28 : 0.16,
        collisionCategory: prizeLayer, collisionMask: prizeLayer | casing | hand,
      })
      return thing
    }))
  }

  const things = [
    solid(4, -80, 12, 470), solid(354, -80, 12, 470), solid(66, 224, 5, 144),
    solid(66, 346, 288, 24), gripper, ...load(),
  ]

  function phase(next: Phase): void {
    claw.phase = next
    elapsed = 0
  }

  function letGo(): void {
    if (grip) api.removeSpring(grip.spring)
    grip = undefined
  }

  function resize(extra: number): void {
    ceiling = 135 - Math.round(extra * 0.55)
  }

  function aim(x: number): void {
    if (claw.phase === 'aim') target = limits(x)
  }

  function drop(): void {
    if (claw.phase !== 'aim') return
    delivered = false
    phase('lower')
  }

  const drive: GamePlugin = function drive(STATE, API) {
    const dt = STATE.deltaTime / 1000
    elapsed += dt
    filling = Math.max(0, filling - dt)
    const { x, y, spread } = claw
    const resized = ceiling !== home
    home = ceiling
    const travel = (seconds: number): number => EASE.sineInOut(clamp(elapsed / seconds, 0, 1))

    switch (claw.phase) {
      case 'aim':
      case 'lower': {
        if (claw.phase === 'aim' || y < home) claw.y = home
        const distance = 232 * dt
        claw.x += clamp(target - x, -distance, distance)
        if (claw.phase === 'lower' && !filling && target === claw.x) {
          if (y === home) events.sound('drop', API)
          claw.y = Math.min(326, claw.y + dt * 190)
        }
        break
      }
      case 'pinch':
        claw.spread = lerp(open, closed, travel(0.32))
        break
      case 'lift':
        claw.y = lerp(bottom, home, travel(0.45 + (bottom - home) / 800))
        if (claw.y === home) phase(grip ? 'carry' : 'release')
        break
      case 'carry': {
        claw.y = home
        const t = travel(0.32 + (target - chute) / 320)
        claw.x = lerp(target, chute, t)
        if (t === 1) phase('release')
        break
      }
      case 'release':
        claw.y = home
        if (grip && elapsed < 0.14) break
        if (grip) {
          letGo()
          elapsed = 0
          events.sound('chute', API)
        }
        claw.spread = lerp(releaseWidth, open, travel(0.2))
        if (delivered || elapsed >= (claw.x === target ? 0.28 : 1.4)) {
          if (!delivered) events.sound('miss', API)
          origin = claw.x
          phase(origin === target ? 'aim' : 'return')
        }
        break
      case 'return':
        claw.y = home
        claw.x = lerp(origin, target, travel(0.56))
        if (elapsed >= 0.56) phase('aim')
        break
    }
    if (x === claw.x && y === claw.y && spread === claw.spread) return { state: STATE }
    const moved = { ...gripper, box: { ...gripper.box, x: claw.x - 34, y: claw.y - 28 } }
    if (spread !== claw.spread) api.setFixtures(moved, fingers(claw.spread))
    const things = STATE.things.map(thing => {
      if (thing.id === moved.id) return moved
      // A change in cabinet height moves both ends of the spring together.
      if (resized && thing.id === grip?.thing.id) return { ...thing, box: { ...thing.box, y: thing.box.y + claw.y - y } }
      return thing
    })
    return { state: { ...STATE, things } }
  }

  // Let the entire pile rest together. Sleeping individual balls can leave
  // one suspended when the claw removes its support.
  const resting = (): boolean => claw.phase === 'aim' && quietSeconds >= 0.7
  const simulate: GamePlugin = function simulate(STATE) {
    return resting() ? { state: STATE } : physics.plugins.game.update.during[0](STATE)
  }

  const collect: GamePlugin = function collect(STATE, API) {
    const contacts = api.getContacts(gripper)
    if (claw.phase === 'lower' && !filling && claw.x === target && (claw.y === 326 || contacts.some(hit => hit.contact.sourceFixture === 'shoe'))) {
      bottom = claw.y
      phase('pinch')
    }
    if (claw.phase === 'pinch') {
      for (const { contact, thing, body } of contacts) {
        if (contact.sourceFixture === 'shoe') continue
        const direction = contact.sourceFixture === 'left' ? 1 : -1
        if ((body.pos.x - claw.x) * direction < -claw.spread) continue
        api.addForce(thing, direction * Math.min(600, 130 * contact.penetration), 0)
        if (direction === 1 && contacts.some(hit => hit.thing.id === thing.id && hit.contact.sourceFixture === 'right')) {
          const spring = api.addSpring({ a: thing, b: gripper, restLength: 0, stiffness: 1650, damping: 0 })
          grip = { thing, spring }
          api.applyAngularImpulse(thing, (claw.x - body.pos.x) * 20)
          events.sound('grip', API)
          break
        }
      }
      if (grip || elapsed >= 0.32) {
        releaseWidth = claw.spread
        phase('lift')
      }
    }
    if (grip) {
      const body = api.getRigidBody(grip.thing)!
      // A spring damps only radial motion. Rubber also resists tangential slip.
      api.addForce(grip.thing, -45 * body.vel.x, -45 * body.vel.y)
      api.addTorque(grip.thing, (claw.x - body.pos.x) * 32 - body.angularVel * 550)
      const stretch = Math.hypot(body.pos.x - claw.x, body.pos.y - claw.y)
      if (stretch > 11) letGo()
    }

    let state = STATE
    const idle = resting()
    let quiet = claw.phase === 'aim' && stock.size > 0
    claw.guide = 326
    for (const thing of STATE.things) {
      const item = stock.get(thing.id)
      if (!item) continue
      const body = api.getRigidBody(thing)!
      if (claw.phase === 'aim' && Math.abs(body.pos.x - claw.x) < radius + 4) {
        claw.guide = Math.min(claw.guide, body.pos.y - radius - 3)
      }
      if (idle) continue
      // Four solver iterations leave small residual velocities under gravity.
      quiet &&= Math.abs(body.vel.x) < 1 && Math.abs(body.vel.y) < 4 && Math.abs(body.angularVel) < 0.08
      // Planar contacts resolve linear velocity. Transfer floor friction to spin.
      if (api.getContacts(thing).some(hit => !hit.contact.sensor && hit.contact.normal.y > 0.4)) {
        const slip = body.vel.x / radius - body.angularVel
        api.applyAngularImpulse(thing, body.inertia * slip * 0.16)
      }
      if (body.pos.y <= 366 || body.pos.x >= 66) continue
      stock.delete(thing.id)
      state = API.removeThing(thing)
      delivered = true
      events.won(item, API)
    }
    if (!idle) quietSeconds = quiet ? quietSeconds + STATE.deltaTime / 1000 : 0
    if (!stock.size && claw.phase === 'aim') {
      for (const thing of load()) state = API.addThing(thing)
    }
    return { state }
  }

  return {
    things, claw, aim, drop, resize,
    plugins: mergePlugins<Types2D>(spatial.plugins, {
      engine: physics.plugins.engine,
      game: { update: { before: [drive], during: [simulate], after: [collect] } },
    }),
  }
}
