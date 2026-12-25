import { describe, expect, it } from 'vitest'
import { preprocess, SAMPLES } from './preprocess'
import { extractPulse, livePulse, modelWindows, summarize, type Pulse, type Sample } from './pulse'
import { bloodVolume, scene, type Scene } from './synthetic'

const RATES = [50, 72, 110, 160]
const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1)

const spread = (v: ArrayLike<number>) => {
  const values = Array.from(v)
  const mean = values.reduce((a, b) => a + b) / values.length
  return Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length)
}

const reason = (samples: Sample[]) => {
  const result = extractPulse(samples)
  return result.ok ? 'accepted' : result.reason
}

const clean = (options?: Scene): Pulse => {
  const result = extractPulse(scene(options))
  if (!result.ok) throw new Error(result.reason)
  return result.pulse
}

describe('heart rate', () => {
  it.each(RATES)('is within 2 BPM at %i BPM for small to moderate pulses', (bpm) => {
    let worst = 0
    for (const amplitude of [0.003, 0.005, 0.008])
      for (const seed of SEEDS.slice(0, 10))
        worst = Math.max(worst, Math.abs(clean({ bpm, amplitude, seed }).bpm - bpm))
    console.log(`${bpm} BPM: largest error ${worst.toFixed(2)} BPM`)
    expect(worst).toBeLessThanOrEqual(2)
  })

  it('works at an uneven 20 frames per second', () => {
    expect(Math.abs(clean({ bpm: 90, fps: 20 }).bpm - 90)).toBeLessThanOrEqual(2)
  })
})

describe('polarity', () => {
  it('rises when blood volume rises', () => {
    const { values } = clean({ bpm: 72, noise: 0.02 })
    const truth = Array.from(values, (_, i) => bloodVolume(i / 30, 72))
    const match = values.reduce((sum, v, i) => sum + v * truth[i], 0)
    const correlation = match / (values.length * spread(values) * spread(truth))
    expect(correlation).toBeGreaterThan(0.9)
  })
})

describe('rejections', () => {
  it('rejects a flat signal', () => {
    expect(reason(scene({ amplitude: 0, noise: 0 }))).toBe('weak-pulse')
  })

  it('names dropped frames: a long gap, a slow camera, a short recording', () => {
    expect(reason(scene().filter((s) => s.t < 5 || s.t > 5.4))).toBe('dropped-frames')
    expect(reason(scene({ fps: 12 }))).toBe('dropped-frames')
    expect(reason(scene({ seconds: 6 }))).toBe('dropped-frames')
    expect(reason([])).toBe('dropped-frames')
  })

  it('names a lost face, poor light and movement', () => {
    const edit = (change: (s: Sample) => Partial<Sample>) => scene().map((s) => ({ ...s, ...change(s) }))
    expect(reason(edit((s) => (s.t > 5 && s.t < 7 ? { regions: null } : {})))).toBe('face-lost')
    expect(reason(edit(() => ({ regions: null })))).toBe('face-lost')
    expect(reason(edit((s) => (s.t > 5 && s.t < 8 ? { motion: 1 } : {})))).toBe('movement')
    const dim = { r: 30, g: 25, b: 20 }
    expect(reason(edit(() => ({ regions: [dim, dim, dim] })))).toBe('too-dark')
  })
})

describe('model windows', () => {
  it('are 5 seconds at 125 Hz with the training spread', () => {
    const windows = modelWindows(clean())
    expect(windows).toHaveLength(11)
    for (const window of windows) {
      expect(window).toHaveLength(SAMPLES)
      expect(spread(preprocess(window).subarray(0, SAMPLES))).toBeCloseTo(0.5554, 3)
    }
  })

  it('leaves out a section with a jolt', () => {
    const pulse = clean()
    pulse.moving.fill(true, 0, 30)
    expect(modelWindows(pulse)).toHaveLength(10)
    const jolted = clean()
    for (let i = 200; i < 210; i++) jolted.values[i] += 30 * spread(clean().values)
    expect(modelWindows(jolted).length).toBeLessThan(11)
  })

  it('summarizes estimates by median and range', () => {
    const estimates = [120, 110, 130].map((sbp) => ({ sbp, dbp: sbp - 40 }))
    expect(summarize(estimates).sbp).toEqual({ median: 120, min: 110, max: 130 })
  })
})

describe('live pulse', () => {
  it('covers the last few seconds, and is empty without a face', () => {
    expect(livePulse(scene()).length).toBeGreaterThan(170)
    expect(livePulse(scene()).length).toBeLessThan(190)
    expect(livePulse([])).toHaveLength(0)
  })
})
