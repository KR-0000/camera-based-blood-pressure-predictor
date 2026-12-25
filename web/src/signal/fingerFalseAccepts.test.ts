// How often pure noise on a fingertip is mistaken for a pulse. Its own file so it runs in parallel.
import { expect, it } from 'vitest'
import { extractPulse } from './pulse'
import { fingerScene } from './synthetic'

it.each([
  ['independent noise', { noise: 0.5 }],
  ['noise shared by all strips', { noise: 0.1, sharedNoise: 0.5 }],
])('rarely accepts %s without a pulse', (name, noise) => {
  const seeds = Array.from({ length: 200 }, (_, i) => i + 1)
  const accepted = seeds.filter(
    (seed) => extractPulse(fingerScene({ ...noise, amplitude: 0, seed }), 'finger').ok,
  )
  console.log(`Finger false acceptance, ${name}: ${accepted.length} of ${seeds.length}`)
  expect(accepted.length / seeds.length).toBeLessThanOrEqual(0.05)
}, 60_000)
