// How often pure noise is mistaken for a pulse. In its own file so it runs alongside the others.
import { expect, it } from 'vitest'
import { extractPulse } from './pulse'
import { scene } from './synthetic'

it.each([
  ['independent noise', { noise: 0.5 }],
  ['noise shared by all regions', { noise: 0.1, sharedNoise: 0.5 }],
])('rarely accepts %s without a pulse', (name, noise) => {
  const seeds = Array.from({ length: 200 }, (_, i) => i + 1)
  const accepted = seeds.filter((seed) => extractPulse(scene({ ...noise, amplitude: 0, seed })).ok)
  console.log(`False acceptance, ${name}: ${accepted.length} of ${seeds.length}`)
  expect(accepted.length / seeds.length).toBeLessThanOrEqual(0.05)
}, 60_000)
