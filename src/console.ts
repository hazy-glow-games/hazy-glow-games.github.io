import { thumbnail } from './collection'

import type { CartridgePlayer } from '@hazy-glow-games/kaji/cartridge'
import type { Game } from './prizes'

export function createConsole(read: (key: string) => string, save: (key: string, value: string) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#console')!
  const target = document.getElementById('screen')!
  const status = document.getElementById('boot-status')!
  let player: CartridgePlayer | undefined
  let attempt = 0

  async function start(cart: Game): Promise<void> {
    const current = ++attempt
    status.hidden = false
    status.textContent = 'Loading cartridge…'
    document.getElementById('title')!.textContent = cart.title
    document.getElementById('playing')!.replaceChildren(thumbnail(cart))
    dialog.showModal()
    try {
      const { createCartridgePlayer } = await import('@hazy-glow-games/kaji/cartridge')
      if (current !== attempt) return
      player = createCartridgePlayer({
        target, bootUrl: '/boot.html', timeoutMs: 30000,
        loadSave: async id => JSON.parse(read('arcade.save.' + id) || '[]'),
        storeSave: async (id, data) => save('arcade.save.' + id, JSON.stringify(data)),
        onState(state) {
          if (state === 'playing') status.hidden = true
          if (state === 'failed') {
            status.hidden = false
            status.textContent = 'Couldn’t start. Return to the cabinet and try again.'
          }
        },
      })
      await player.play(`/cartridges/${cart.id}.cartridge.png`)
    } catch {
      if (current === attempt) status.textContent = 'Couldn’t load. Return to the cabinet and try again.'
    }
  }

  dialog.querySelector('button')!.onclick = () => dialog.close()
  dialog.addEventListener('close', () => {
    attempt++
    player?.destroy()
    player = undefined
  })
  return { dialog, start }
}
