import { describe, expect, it, vi } from 'vitest'
import { holdExposure } from './exposure'

const abilities = {
  torch: true,
  exposureMode: ['continuous', 'manual'],
  exposureTime: { min: 0.26, max: 160000 },
  iso: { min: 22, max: 11277 },
}

/** A phone whose picture follows its settings 0.2 s late. `glow` is how much light the finger lets through. */
function phone(glow: number, { able = abilities as object, deaf = false } = {}) {
  let light: number | null = null // null: automatic
  const calls: Record<string, unknown>[] = []
  const pending: [number, number | null][] = []
  let now = 0
  const track = {
    getCapabilities: () => able,
    applyConstraints: vi.fn(async ({ advanced: [set] }) => {
      calls.push(set)
      // As in Chrome: without an ISO the sensitivity falls to 100, or lower.
      pending.push([now + 0.2, set.exposureMode === 'manual' ? set.exposureTime * (set.iso ?? 50) : null])
    }),
  }
  const update = holdExposure(track as unknown as MediaStreamTrack)
  const run = (seconds: number, on = true) => {
    let state = ''
    let level = 0
    for (const end = now + seconds; now < end; now += 1 / 30) {
      while (pending[0]?.[0] <= now) light = pending.shift()![1]
      level = light === null ? 150 : deaf ? 3 : Math.min(255, 150 * ((light * (on ? glow : 1)) / 64000) ** (1 / 2.2))
      const color = on ? { r: level, g: 1, b: 10 } : { r: level, g: level, b: level }
      state = update({ t: now, motion: 0, regions: [color, color], finger: { covered: on } })
    }
    return { state, level }
  }
  return { run, calls }
}

describe('holding the brightness', () => {
  it.each([0.03, 0.3, 1, 4, 30])('settles on a bright red whatever the finger lets through (%s)', (glow) => {
    const { run, calls } = phone(glow)
    const { state, level } = run(5)
    expect(state).toBe('held')
    expect(level).toBeGreaterThan(100)
    expect(level).toBeLessThan(200)
    const before = calls.length
    run(20)
    expect(calls).toHaveLength(before) // no more changes while recording
  })

  it('always sets the sensitivity with the time, and keeps the light on', () => {
    const { run, calls } = phone(0.3)
    run(5)
    for (const call of calls) expect(call).toMatchObject({ exposureMode: 'manual', torch: true, iso: expect.any(Number) })
  })

  it('gives the brightness back when the finger is lifted, or if the phone does not follow', () => {
    const { run } = phone(1)
    run(5)
    expect(run(3, false).state).toBe('automatic')
    const deaf = phone(1, { deaf: true })
    expect(deaf.run(12)).toEqual({ state: 'automatic', level: 150 })
  })

  it('leaves cameras without these settings alone', () => {
    const { run, calls } = phone(1, { able: { torch: false } })
    expect(run(5).state).toBe('automatic')
    expect(calls).toHaveLength(0)
  })
})
