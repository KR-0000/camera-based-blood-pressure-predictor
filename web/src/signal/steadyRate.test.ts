import { expect, it } from 'vitest'
import type { Sample } from './pulse'
import { steadyRate } from './steadyRate'
import { bloodVolume, random } from './synthetic'

/** 35 seconds as measured on a Pixel 9: a faint pulse, a finger that slowly drifts, and a few jolts. */
function faintFinger(seed: number, amplitude: number, bpm = 72): Sample[] {
  const { normal, uniform } = random(seed)
  const jolts = Array.from({ length: 3 }, () => ({ at: 35 * uniform(), size: 0.006 * normal() }))
  let drift = 0
  return Array.from({ length: 1050 }, (_, i) => {
    const t = i / 30
    drift += 0.00025 * normal()
    const jolt = jolts.reduce((sum, { at, size }) => sum + size * Math.max(0, Math.min(1, (t - at) / 0.3)), 0)
    const r = 140 * Math.exp(drift + jolt + 0.0003 * normal() - amplitude * bloodVolume(t, bpm))
    const color = { r, g: 1, b: 10 }
    return { t, motion: 0, regions: [color, color, color], finger: { covered: true } }
  })
}
const seeds = Array.from({ length: 40 }, (_, i) => i + 1)

it('finds a pulse of about 0.1%', () => {
  const found = seeds.map((seed) => ({ bpm: 55 + seed, got: steadyRate(faintFinger(seed, 0.0006, 55 + seed)) }))
  const accepted = found.filter(({ got }) => got !== null)
  const right = accepted.filter(({ bpm, got }) => Math.abs(got! - bpm) <= 4)
  expect(accepted.length).toBeGreaterThanOrEqual(28)
  expect(right.length).toBeGreaterThanOrEqual(0.9 * accepted.length)
}, 30_000)

it('rarely finds one in a finger that only drifts', () => {
  expect(seeds.filter((seed) => steadyRate(faintFinger(seed, 0)) !== null).length).toBeLessThanOrEqual(2)
}, 30_000)
