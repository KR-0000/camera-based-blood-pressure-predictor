import { describe, expect, it } from 'vitest'
import type { Sample } from '../signal/pulse'
import { bestLook, positionHint } from './scan'
import { extractPulse } from '../signal/pulse'
import { fingerScene } from '../signal/synthetic'

const color = { r: 150, g: 110, b: 90 }
const at = (x: number, y: number, width: number): Sample => ({
  t: 0, motion: 0, regions: [color, color, color], face: { x, y, width },
})

describe('position hints', () => {
  it('accepts a centered face and names what is wrong otherwise', () => {
    expect(positionHint(at(0, 0, 0.45))).toBeNull()
    expect(positionHint(at(0.3, 0, 0.45))).toBe('off-center')
    expect(positionHint(at(0, 0, 0.15))).toBe('too-far')
    expect(positionHint(at(0, 0, 0.8))).toBe('too-close')
    expect(positionHint({ t: 0, motion: 0, regions: null })).toBe('no-face')
  })

  it('needs a finger on the lens', () => {
    const finger = { covered: false }
    expect(positionHint({ t: 0, motion: 0, regions: [color, color, color], finger })).toBe('no-finger')
    const black = { r: 6, g: 1, b: 2 }
    const covered = { covered: true }
    expect(positionHint({ t: 0, motion: 0, regions: [black, black, black], finger: covered })).toBe('finger-dark')
  })
})

describe('the best of several looks', () => {
  /** What a scan sees as it goes on: the same finger, 21 looks one second apart. */
  const looksAt = (seed: number, amplitude: number, noise: number) => {
    const long = [0, 1, 2].flatMap((part) =>
      fingerScene({ amplitude, noise, seed: 10 * seed + part }).slice(0, -1).map((s) => ({ ...s, t: s.t + 15 * part })),
    )
    return Array.from({ length: 21 }, (_, start) => {
      const samples = long.filter((s) => s.t >= start && s.t <= start + 15)
      return { samples, result: extractPulse(samples, 'finger') }
    })
  }
  const seeds = Array.from({ length: 60 }, (_, i) => i + 1)

  it('rarely calls noise a pulse, even after many looks', () => {
    const accepted = seeds.filter((seed) => bestLook(looksAt(seed, 0, 0.5)).result.ok)
    expect(accepted.length / seeds.length).toBeLessThanOrEqual(0.05)
  }, 60_000)

  it('finds a weak pulse more often than a single look', () => {
    const all = seeds.map((seed) => looksAt(seed, 0.0025, 1.3))
    const right = (r: (typeof all)[0][0]) => r.result.ok && Math.abs(r.result.pulse.bpm - 72) <= 4
    const [single, several] = [all.filter((l) => right(l[0])).length, all.filter((l) => right(bestLook(l))).length]
    console.log(`Weak pulse found: ${single} of 60 with one look, ${several} with many`)
    expect(several).toBeGreaterThan(single)
  }, 60_000)
})
