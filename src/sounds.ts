import { midiFrequency, synthesizeSequence } from '@hazy-glow-games/kaji/core/synthesis'
import type { AudioClip } from '@hazy-glow-games/kaji/core/host'
import type { SynthVoice } from '@hazy-glow-games/kaji/core/synthesis'

const sequences = {
  move: [62], drop: [72, 67, 60], grip: [54, 66], chute: [72, 79],
  miss: [55, 50], win: [72, 76, 79, 84], pan: [55, 62, 67],
  insert: [48, 60, 67, 72],
}
export type Cue = keyof typeof sequences
const clips = new Map<Cue, AudioClip>()
const voice: SynthVoice = {
  gain: 0.15, attack: 0.003, release: 0.058,
  create({ frequency }) {
    return ({ t, progress }) => {
      const phase = t * frequency * Math.PI * 2
      return (Math.sin(phase) + 0.28 * Math.sign(Math.sin(phase * 2))) * (1 - progress)
    }
  },
}

export function sound(cue: Cue): AudioClip {
  const cached = clips.get(cue)
  if (cached) return cached
  const notes = sequences[cue].map((midi, index) => ({
    frequency: midiFrequency(midi), at: 0.072 * index, duration: 0.14, voice,
  }))
  const [clip] = synthesizeSequence(notes, { duration: 0.072 * notes.length + 0.08 })
  clips.set(cue, clip)
  return clip
}
