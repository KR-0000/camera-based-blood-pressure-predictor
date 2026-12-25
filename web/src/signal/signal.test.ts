import { readFileSync } from 'node:fs'
import * as ort from 'onnxruntime-web/wasm'
import { describe, expect, it } from 'vitest'
import examples from '../../public/data/examples.json'
import fixtures from './fixtures.json'
import { createEstimator } from './model'
import { preprocess, SAMPLES } from './preprocess'

const largest = (values: number[]) => values.reduce((a, b) => Math.max(a, Math.abs(b)), 0)

describe('preprocess', () => {
  it.each(fixtures.inputs)('matches Python input_c: $name', ({ raw, expected }) => {
    const actual = preprocess(Float32Array.from(raw))

    expected.forEach((channel, c) => {
      const differences = channel.map((value, i) => actual[c * SAMPLES + i] - value)
      // Relative, because the derivative channels are hundreds of times larger.
      expect(largest(differences) / largest(channel)).toBeLessThan(1e-6)
    })
  })

  it('rejects a window of the wrong length', () => {
    expect(() => preprocess(new Float32Array(624))).toThrow('625')
  })
})

describe('exported model', () => {
  it('matches all 36 Python estimates within 0.1 mmHg', async () => {
    const estimate = createEstimator(() =>
      ort.InferenceSession.create(readFileSync('public/model/bp.onnx')),
    )
    expect(examples).toHaveLength(36)
    const differences: number[] = []

    for (const [i, example] of examples.entries()) {
      const actual = await estimate(Float32Array.from(example.ppg))
      const python = fixtures.estimates[i]
      expect(python.id).toBe(example.id)
      differences.push(actual.sbp - python.sbp, actual.dbp - python.dbp)
    }

    console.log(`Largest difference from Python: ${largest(differences)} mmHg`)
    expect(largest(differences)).toBeLessThanOrEqual(0.1)
  })
})
