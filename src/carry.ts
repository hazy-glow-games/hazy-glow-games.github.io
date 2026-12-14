import { thumbnail } from './collection'

import type { Arcade } from './scene'
import type { Prize, Sticker } from './prizes'

interface StickerEditor {
  edit: (item: Sticker) => void
  preview: (event: PointerEvent) => boolean
  stick: () => void
}

/** Capture on the stage once a drag starts. The tray stays tappable, and
 * the gesture survives the camera pan while both machines are inert. */
export function wirePrizes(arcade: Arcade, editor: StickerEditor, signal: AbortSignal): void {
  const { view } = arcade
  const stage = document.querySelector('main')!
  const slot = document.getElementById('slot')!
  const hand = document.getElementById('hand')!
  const pan = document.getElementById('pan')!
  const surface = document.getElementById('place')!
  const ghost = document.getElementById('carrying')!
  let drag: { pointer: number, item?: Prize, x: number, y: number, active: boolean } | undefined

  function begin(event: PointerEvent, item?: Prize): void {
    if (event.button !== 0 || drag || view.insertion) return
    drag = { pointer: event.pointerId, item, x: event.clientX, y: event.clientY, active: !item }
    if (!item) {
      stage.setPointerCapture(event.pointerId)
      editor.preview(event)
    }
  }

  hand.onpointerdown = event => { if (view.held) begin(event, view.held) }
  hand.onclick = () => arcade.take()
  slot.onpointerdown = event => { if (!view.pan && view.tray) begin(event, view.tray) }
  surface.onpointerdown = event => begin(event)
  surface.onpointermove = event => { if (!drag && view.placing) editor.preview(event) }

  function overSlot(event: PointerEvent): boolean {
    const rect = slot.getBoundingClientRect()
    return view.pan === 1 && event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top - 15 && event.clientY <= rect.bottom + 15
  }

  window.addEventListener('pointermove', event => {
    if (drag?.pointer !== event.pointerId) return
    const { clientX: x, clientY: y } = event
    if (!drag.active && drag.item) {
      if (Math.hypot(x - drag.x, y - drag.y) < 5) return
      drag.active = true
      stage.setPointerCapture(event.pointerId)
      if ('name' in drag.item) editor.edit(drag.item)
      else {
        arcade.take(drag.item)
        ghost.replaceChildren(thumbnail(drag.item))
        ghost.hidden = false
      }
    }
    const edge = pan.getBoundingClientRect()
    if (!view.pan && x >= edge.left - 5) arcade.pan(true)
    if (view.placing) {
      if (view.pan === 1 && x < edge.right) arcade.pan(false)
      if (view.pan === 0 || view.pan === 1) editor.preview(event)
    } else if (!ghost.hidden) {
      ghost.style.transform = `translate(${x - 28}px,${y - 57}px)`
      slot.classList.toggle('lit', overSlot(event))
    }
  }, { signal })

  function end(event: PointerEvent): void {
    if (drag?.pointer !== event.pointerId) return
    if (drag.active && event.type === 'pointerup') {
      if (view.placing && (view.pan === 0 || view.pan === 1) && editor.preview(event)) editor.stick()
      if (!ghost.hidden && overSlot(event)) arcade.input.slot = true
    }
    ghost.hidden = true
    drag = undefined
    slot.classList.remove('lit')
  }
  window.addEventListener('pointerup', end, { signal })
  window.addEventListener('pointercancel', end, { signal })
}
