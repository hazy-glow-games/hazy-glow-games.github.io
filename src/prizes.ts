/** Cabinet game IDs also name the downloadable kaji cartridges. */
export const games = [
  { id: 'thorge', title: 'Thorge' },
  { id: 'mech-survivor', title: 'Mech Survivor' },
  { id: 'gorogoro-planet', title: 'Goro Goro Planet' },
  { id: 'kohi-cafe', title: 'Kōhi Café' },
] as const

export type Game = typeof games[number]

/** Order matches the four rows of the sticker atlas. */
export const stickers = [
  { id: 'cup', title: 'Kōhi Café', name: 'Coffee cup' },
  { id: 'spark', title: 'Lost My Spark', name: 'Pocket spark' },
  { id: 'mech', title: 'Mech Survivor', name: 'Bunny mech' },
  { id: 'car', title: 'Goro Goro Planet', name: 'Toy car' },
  { id: 'cake', title: 'Kōhi Café', name: 'Shortcake' },
  { id: 'moth', title: 'Mech Survivor', name: 'Moth' },
  { id: 'bear', title: 'Mech Survivor', name: 'Bear mech' },
  { id: 'heart', title: 'Kōhi Café', name: 'Heart' },
  { id: 'guitar', title: 'Kōhi Café', name: 'Guitar' },
  { id: 'bus', title: 'Goro Goro Planet', name: 'City bus' },
  { id: 'tractor', title: 'Goro Goro Planet', name: 'Tractor' },
  { id: 'pad', title: 'Kōhi Café', name: 'Gamepad' },
  { id: 'anvil', title: 'Thorge', name: 'Anvil' },
  { id: 'pilot', title: 'Mech Survivor', name: 'Ribbon' },
  { id: 'kitty', title: 'Kōhi Café', name: 'Cat mug' },
  { id: 'sun', title: 'Kōhi Café', name: 'Sun' },
] as const

export type Sticker = typeof stickers[number]
export const prizes = [...games, ...stickers]
export type Prize = typeof prizes[number]

/** Stagger the rows so gravity packs them into the opening pile. */
const [thorge, survivor, planet, cafe] = games
const [cup, spark, mech, car, cake, moth, bear, heart, guitar, bus, tractor, pad, anvil, pilot, kitty, sun] = stickers
export const pile = [
  [car, thorge, heart, bear, cafe, sun, pad],
  [cake, tractor, survivor, anvil, moth, bus],
  [planet, mech, pilot, thorge, guitar, kitty, spark],
  [cup, cafe, planet, survivor],
  [thorge],
]
