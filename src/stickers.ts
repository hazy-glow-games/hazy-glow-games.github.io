import { clamp, lerp } from '@hazy-glow-games/kaji/math'

import { height, width } from './layout'
import { stickers } from './prizes'

import type { Layout } from './layout'
import type { Prize, Sticker } from './prizes'

export interface Placement {
  id: Sticker['id']
  side: number
  x: number
  y: number
  angle: number
}

/** Store coordinates relative to the printed panels, independent of the camera.
 * The marquee, glass, CRT, control deck and vents resize differently. */
export function stickerY(y: number, side: number, frame: Layout, inverse = false): number {
  const { extra, base, crt } = frame
  const canonical = [0, 74, 88, 304, 344, 464, height]
  const onScreen = [-extra, 74 - extra, 88 - crt, 304 - crt, 344, 464, height + base]
  const from = inverse ? onScreen : canonical
  const to = inverse ? canonical : onScreen
  for (const i of side ? [1, 2, 3, 4, 5, 6] : [1, 4, 5, 6]) {
    const prev = !side && i === 4 ? 1 : i - 1
    if (y <= from[i]) return lerp(to[prev], to[i], (y - from[prev]) / (from[i] - from[prev]))
  }
  return to[6]
}

export function place(item: Placement, frame: Layout, x: number, y: number): Placement {
  return {
    ...item,
    x: Math.round(clamp(x, 8, width - 8)),
    y: stickerY(clamp(y, 8 - frame.extra, height + frame.base - 8), item.side, frame, true),
  }
}

export function restoreStickers(data: string, owned: Set<Prize>): Placement[] {
  if (!data) return []
  try {
    const saved: Placement[] = JSON.parse(data)
    return saved.filter(entry => {
      const item = stickers.find(sticker => sticker.id === entry.id)
      return item && owned.has(item) && (entry.side === 0 || entry.side === 1)
        && entry.x >= 0 && entry.x <= width && entry.y >= 0 && entry.y <= height && Number.isFinite(entry.angle)
    })
  } catch { return [] }
}
