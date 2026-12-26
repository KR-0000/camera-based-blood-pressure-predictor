import { describe, expect, it } from 'vitest'
import { SAMPLES } from './preprocess'
import { extractPulse, lightProblem, livePulse, modelWindows, type Pulse, type Sample } from './pulse'
import { bloodVolume, fingerScene, type FingerScene } from './synthetic'

const clean = (options?: FingerScene): Pulse => {
  const result = extractPulse(fingerScene(options), 'finger')
  if (!result.ok) throw new Error(result.reason)
  return result.pulse
}

const reason = (samples: Sample[]) => {
  const result = extractPulse(samples, 'finger')
  return result.ok ? 'accepted' : result.reason
}

/** How alike the pulse and the true blood volume are: 1 is the same shape, -1 upside down. */
function correlation(values: Float64Array, bpm: number) {
  const truth = Array.from(values, (_, i) => bloodVolume(i / 30, bpm))
  const dot = (a: ArrayLike<number>, b: ArrayLike<number>) =>
    Array.from(a).reduce((sum, v, i) => sum + v * b[i], 0)
  return dot(values, truth) / Math.sqrt(dot(values, values) * dot(truth, truth))
}

const change = (edit: (s: Sample) => Partial<Sample>) => fingerScene().map((s) => ({ ...s, ...edit(s) }))

describe('finger heart rate', () => {
  it.each([50, 72, 110, 160])('is within 2 BPM at %i BPM', (bpm) => {
    let worst = 0
    // Amplitude is the first harmonic's: about 0.5% to 3% from trough to crest.
    for (const amplitude of [0.0025, 0.008, 0.014])
      for (let seed = 1; seed <= 10; seed++)
        worst = Math.max(worst, Math.abs(clean({ bpm, amplitude, seed }).bpm - bpm))
    console.log(`Finger ${bpm} BPM: largest error ${worst.toFixed(2)} BPM`)
    expect(worst).toBeLessThanOrEqual(2)
  })

  it('works in dim room light, without a torch', () => {
    expect(Math.abs(clean({ red: 70, green: 8 }).bpm - 72)).toBeLessThanOrEqual(2)
  })
})

describe('finger color', () => {
  it('rises when blood volume rises, from red or from green', () => {
    expect(correlation(clean({ noise: 0.02 }).values, 72)).toBeGreaterThan(0.9)
    expect(correlation(clean({ noise: 0.02, red: 300 }).values, 72)).toBeGreaterThan(0.9)
  })

  it('uses green when red is clipped, even if red seems to pulse', () => {
    const samples = fingerScene({ bpm: 72, red: 300 })
    for (const s of samples)
      for (const region of s.regions!) region.r = 250 + 4 * Math.sin(2 * Math.PI * 2 * s.t) // 120 BPM
    const result = extractPulse(samples, 'finger')
    expect(result.ok && Math.abs(result.pulse.bpm - 72) <= 2).toBe(true)
  })

  it.each(['r', 'g'] as const)('uses the other color when %s is noisy', (color) => {
    const samples = fingerScene()
    samples.forEach((s, i) => s.regions!.forEach((region) => (region[color] += 3 * Math.sin(i * i))))
    const result = extractPulse(samples, 'finger')
    expect(result.ok && Math.abs(result.pulse.bpm - 72) <= 2).toBe(true)
  })
})

describe('a finger lit from one side', () => {
  /** Patches from too bright on the left to nearly black on the right. */
  const lit = (levels: number[]) => {
    const scenes = levels.map((red, i) => fingerScene({ red, green: red / 4, seed: i + 1 }))
    return scenes[0].map((s, k) => ({ ...s, regions: scenes.map((patches) => patches[k].regions![0]) }))
  }

  it('is read from the part between too bright and too dark', () => {
    const result = extractPulse(lit([300, 300, 240, 190, 150, 110, 80, 60, 20, 10]), 'finger')
    expect(result.ok && Math.abs(result.pulse.bpm - 72) <= 2).toBe(true)
  })

  it('is asked to move when most of it is dark', () => {
    const samples = lit([300, 240, 120, 25, 15, 10, 8, 5])
    expect(lightProblem({ ...samples[0], regions: samples[0].regions!.slice(1) })).toBe('too-dark')
  })
})

describe('a phone that corrects its brightness in steps', () => {
  /** Brightness creeps up and is knocked back by 1.2% whenever it is 0.6% off, as measured on a Pixel 9. */
  const stepping = (samples: Sample[]) => {
    let correction = 0
    return samples.map((s) => {
      const drift = 0.008 * s.t
      if (Math.abs(drift + correction) > 0.006) correction -= 0.012
      const factor = Math.exp(drift + correction)
      return { ...s, regions: s.regions!.map(({ r, g, b }) => ({ r: r * factor, g: g * factor, b })) }
    })
  }
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1)

  it('still shows the pulse', () => {
    const right = seeds.filter((seed) => {
      const result = extractPulse(stepping(fingerScene({ amplitude: 0.003, bpm: 60 + seed, seed })), 'finger')
      return result.ok && Math.abs(result.pulse.bpm - 60 - seed) <= 3
    })
    expect(right.length).toBeGreaterThanOrEqual(36)
  })

  it('does not have its steps mistaken for a pulse', () => {
    const accepted = seeds.filter((seed) => extractPulse(stepping(fingerScene({ amplitude: 0, noise: 0.3, seed })), 'finger').ok)
    expect(accepted.length).toBeLessThanOrEqual(2)
  })
})

describe('finger rejections', () => {
  it('names a missing finger', () => {
    const lift = (from: number, to: number) =>
      change((s) => (s.t > from && s.t < to ? { finger: { ...s.finger!, covered: false } } : {}))
    expect(reason(lift(5, 7))).toBe('no-finger')
    expect(reason(lift(-1, 20))).toBe('no-finger')
  })

  it('names too much and too little light', () => {
    const bright = fingerScene({ red: 300, green: 300 })
    expect(reason(bright)).toBe('too-bright')
    expect(lightProblem(bright[0])).toBe('too-bright')
    const dark = fingerScene({ red: 25, green: 3 })
    expect(reason(dark)).toBe('too-dark')
    expect(lightProblem(dark[0])).toBe('too-dark')
    expect(lightProblem(fingerScene()[0])).toBeNull()
  })

  it('names movement, a flat signal and dropped frames', () => {
    expect(reason(change((s) => (s.t > 5 && s.t < 6 ? { motion: 3 } : {})))).toBe('movement')
    expect(reason(fingerScene({ amplitude: 0, noise: 0 }))).toBe('weak-pulse')
    expect(reason(fingerScene().filter((s) => s.t < 5 || s.t > 5.4))).toBe('dropped-frames')
  })
})

describe('finger model windows and live pulse', () => {
  it('gives 5-second windows, leaving out a jolt', () => {
    const windows = modelWindows(clean())
    expect(windows).toHaveLength(11)
    expect(windows[0]).toHaveLength(SAMPLES)
    const jolted = change((s) => (s.t > 1 && s.t < 1.1 ? { motion: 3 } : {}))
    const result = extractPulse(jolted, 'finger')
    expect(result.ok && modelWindows(result.pulse).length).toBe(9)
  })

  it('draws while recording, and is empty without a finger or with both colors clipped', () => {
    expect(livePulse(fingerScene(), 'finger').length).toBeGreaterThan(170)
    expect(livePulse(fingerScene({ red: 300, green: 300 }), 'finger')).toHaveLength(0)
    expect(livePulse([], 'finger')).toHaveLength(0)
  })
})
