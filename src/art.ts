import { imageSpriteText } from '@hazy-glow-games/kaji/2d/imageSpriteText'

import type { Rectangle, Renderable, RenderAPI } from '@hazy-glow-games/kaji/2d'

export function box(x: number, y: number, width: number, height: number): Rectangle {
  return { x: Math.round(x), y: Math.round(y), width, height }
}

export function at(x: number, y: number, children: Renderable[], scale = 1): Renderable {
  return { kind: 'group', transform: [scale, 0, 0, scale, Math.round(x), Math.round(y)], children }
}

const letters = Array.from({ length: 96 }, (_, i) => String.fromCharCode(i + 32)).join('')

export function word(value: string, x: number, y: number, color = 0, scale = 1): Renderable[] {
  return imageSpriteText(value.toUpperCase(), { x, y: y + scale * 7 }, {
    font: { source: 'letters', characters: letters, width: 5, height: 7, gap: 1, columns: 96, offset: { x: 0, y: color * 8 } },
    center: true, scale,
  })
}
