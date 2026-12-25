// How often a real pulse is refused. In its own file so it runs alongside the others.
import { expect, it } from 'vitest'
import { extractPulse } from './pulse'
import { scene } from './synthetic'

const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1)

it('reports how often a real pulse is refused as camera noise grows', () => {
  for (const noise of [0.15, 0.5, 1]) {
    for (const amplitude of [0.003, 0.005, 0.008]) {
      let refused = 0
      let wrong = 0
      for (const seed of SEEDS) {
        const bpm = 50 + (seed % 12) * 10
        const result = extractPulse(scene({ bpm, amplitude, noise, seed }))
        if (!result.ok) refused++
        else if (Math.abs(result.pulse.bpm - bpm) > 2) wrong++
      }
      console.log(`noise ${noise}, amplitude ${amplitude}: refused ${refused}%, accepted but >2 BPM off ${wrong}%`)
      if (noise === 0.15) expect(refused + wrong).toBe(0)
    }
  }
}, 60_000)
