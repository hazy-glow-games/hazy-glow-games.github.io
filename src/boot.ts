import { runCartridge } from '@hazy-glow-games/kaji/cartridge'

/** The player owns an opaque-origin, single-use frame per cartridge. The
 * parent handles persistent saves under the decoded game ID. */
const origin = new URL(location.href).origin
const send = (message: object): void => parent.postMessage(message, origin)
let started = false
let request = 0
const pending = new Map<number, { resolve: (data: unknown) => void, reject: (error: Error) => void }>()

function save(operation: 'load' | 'store', value?: unknown): Promise<unknown> {
  return new Promise((resolve, reject) => {
    pending.set(++request, { resolve, reject })
    send({ type: 'kaji-cartridge:save', request, operation, value })
  })
}

Object.assign(window, {
  kajiCartridge: { saves: { load: () => save('load'), store: (value: unknown) => save('store', value) } },
})

function failed(): void {
  send({ type: 'kaji-cartridge:failed', message: 'The game could not start.' })
}
window.addEventListener('error', failed)
window.addEventListener('unhandledrejection', failed)
window.addEventListener('message', async event => {
  if (parent === window || event.source !== parent || event.origin !== origin) return
  const message = event.data
  if (message?.type === 'kaji-cartridge:save-result') {
    const entry = pending.get(message.request)
    if (!entry) return
    pending.delete(message.request)
    if (message.error) entry.reject(new Error(message.error))
    else entry.resolve(message.value)
  } else if (!started && message?.type === 'kaji-cartridge:run') {
    started = true
    try {
      await runCartridge(message.bytes, { target: document.body })
      send({ type: 'kaji-cartridge:started' })
    } catch { failed() }
  }
})
