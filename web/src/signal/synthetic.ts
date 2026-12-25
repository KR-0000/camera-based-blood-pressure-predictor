// Made-up face and finger colors for tests: a known pulse, plus lighting drift, camera noise and timing jitter.
import type { Color, Sample } from './pulse'

export interface Scene {
  bpm?: number
  amplitude?: number // pulse in the green channel, as a share of its level
  noise?: number // standard deviation per region and frame, in camera levels (0-255)
  sharedNoise?: number // the same, but identical in all three regions (flickering light)
  seconds?: number
  fps?: number
  seed?: number
}

export function random(seed: number) {
  let state = seed
  const uniform = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const normal = () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform())
  return { uniform, normal }
}

/** Blood volume over time: a beat with a second harmonic, between about -1 and 1. */
export const bloodVolume = (t: number, bpm: number) => {
  const phase = (2 * Math.PI * bpm * t) / 60
  return Math.sin(phase) + 0.3 * Math.sin(2 * phase - 1)
}

export function scene({
  bpm = 72, amplitude = 0.005, noise = 0.15, sharedNoise = 0, seconds = 15, fps = 30, seed = 1,
}: Scene = {}): Sample[] {
  const { uniform, normal } = random(seed)
  return Array.from({ length: Math.round(seconds * fps) + 1 }, (_, i) => {
    const t = (i + 0.4 * (uniform() - 0.5)) / fps
    const light = 1 + 0.02 * Math.sin(2 * Math.PI * 0.08 * t) + (0.03 * t) / seconds
    const blood = amplitude * bloodVolume(t, bpm)
    const shared = [normal(), normal(), normal()]
    const region = (): Color => {
      // Blood absorbs light, green most of all: more blood means less of every color.
      const channel = (level: number, share: number, c: number) =>
        level * light * (1 - share * blood) + noise * normal() + sharedNoise * shared[c]
      return { r: channel(170, 0.43, 0), g: channel(120, 1, 1), b: channel(100, 0.69, 2) }
    }
    return { t, regions: [region(), region(), region()], motion: 0.05 * uniform() }
  })
}

export interface FingerScene {
  bpm?: number
  amplitude?: number // pulse in red, as a share of its level (contact PPG: 0.5-3% trough to crest)
  noise?: number // standard deviation per strip and frame, in camera levels
  sharedNoise?: number // the same, but identical in all three strips
  red?: number // levels; 255 or more is clipped
  green?: number
  seed?: number
}

/** 15 seconds of a finger on the lens, with lighting drift, camera noise and timing jitter. */
export function fingerScene({
  bpm = 72, amplitude = 0.008, noise = 0.15, sharedNoise = 0, red = 200, green = 70, seed = 1,
}: FingerScene = {}): Sample[] {
  const { uniform, normal } = random(seed)
  return Array.from({ length: 451 }, (_, i) => {
    const t = (i + 0.4 * (uniform() - 0.5)) / 30
    const light = 1 + 0.02 * Math.sin(2 * Math.PI * 0.08 * t) + (0.03 * t) / 15
    const blood = amplitude * bloodVolume(t, bpm)
    const shared = [normal(), normal()]
    const strip = (): Color => {
      // More blood, less light through the finger; green is absorbed even more than red.
      const channel = (level: number, share: number, c: number) =>
        Math.min(255, level * light * (1 - share * blood) + noise * normal() + sharedNoise * shared[c])
      return { r: channel(red, 1, 0), g: channel(green, 1.5, 1), b: 30 }
    }
    const regions: [Color, Color, Color] = [strip(), strip(), strip()]
    const clipped = { r: red >= 255 ? 1 : 0, g: green >= 255 ? 1 : 0 }
    return { t, regions, motion: 0.05 * uniform(), finger: { covered: true, clipped } }
  })
}
