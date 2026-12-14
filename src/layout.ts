import { clamp } from '@hazy-glow-games/kaji/math'

import type { Viewport } from '@hazy-glow-games/kaji/core/host'

export const width = 372
export const height = 480

export function pixels(screen: Viewport): Viewport {
  const scale = Math.min(screen.width / 426, screen.height / 536)
  return { width: Math.round(screen.width / scale), height: Math.round(screen.height / scale) }
}

/** Add space above the prizes and below the controls on tall phones. */
export function layout(screen: Viewport, pan: number) {
  const extra = clamp(Math.round((screen.height - 568) * 0.45), 0, 146)
  const base = Math.round(extra * 70 / 146)
  const crt = Math.round(extra * 66 / 146)
  const offset = Math.round(clamp(screen.width / 35, 12, 21))
  const peek = Math.round(clamp(screen.width * 0.136, 40, 116))
  const distance = Math.round(Math.max(width + 9, (screen.width + width) / 2 + offset - peek))
  const x = Math.round((width - screen.width) / 2 + offset + pan * (distance - 2 * offset))
  // Leave the marquee clear of the controls on square viewports.
  const margin = (screen.height - height - extra - base) / 2
  const headroom = screen.width < 700 ? clamp(54 - margin, 0, 16) : 0
  const y = -Math.round(margin + extra + headroom)
  return { x, y, extra, base, crt, distance, visible: (screen.width + width) / 2 - distance + offset }
}

export type Layout = ReturnType<typeof layout>
