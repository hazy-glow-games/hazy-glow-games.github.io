import { games, stickers } from './prizes'

import type { Game, Prize, Sticker } from './prizes'
import type { Placement } from './stickers'

export function thumbnail(item: Prize): HTMLSpanElement {
  const sprite = document.createElement('span')
  sprite.ariaHidden = 'true'
  if ('name' in item) {
    const i = stickers.indexOf(item)
    sprite.className = 'sticker'
    sprite.style.backgroundPosition = `${i % 4 * 100 / 3}% ${Math.floor(i / 4) * 100 / 3}%`
  } else {
    sprite.className = 'cartridge'
    sprite.style.backgroundPosition = `${games.indexOf(item) * 100 / 3}% 0`
  }
  return sprite
}

function action(label: string, run: () => void): HTMLButtonElement {
  const button = document.createElement('button')
  button.textContent = label
  button.onclick = run
  return button
}

export function fillCase(owned: Set<Prize>, decals: Placement[], take: (game: Game) => void, edit: (sticker: Sticker) => void): void {
  const shelf = document.getElementById('games')!
  const sheet = document.getElementById('stickers')!
  shelf.replaceChildren()
  sheet.replaceChildren()
  for (const game of games) {
    const card = document.createElement('div')
    const title = document.createElement('strong')
    title.textContent = game.title
    card.append(thumbnail(game), title)
    if (owned.has(game)) {
      const save = document.createElement('a')
      save.href = `/cartridges/${game.id}.cartridge.png`
      save.download = `${game.id}.cartridge.png`
      save.textContent = 'Save PNG'
      save.ariaLabel = `Save ${game.title} cartridge PNG`
      const start = action('Pick up', () => take(game))
      start.ariaLabel = `Pick up ${game.title}`
      card.append(start, save)
    } else {
      card.className = 'locked'
      card.append('In the claw')
    }
    shelf.append(card)
  }
  for (const item of stickers) {
    const placed = decals.some(mark => mark.id === item.id)
    const label = owned.has(item) ? placed ? 'Move' : 'Place' : 'Locked'
    const button = action(owned.has(item) ? label : '', () => edit(item))
    button.disabled = !owned.has(item)
    button.title = `${item.name} · ${item.title}`
    button.ariaLabel = `${label} ${item.name} from ${item.title}`
    button.prepend(thumbnail(item))
    sheet.append(button)
  }
}
