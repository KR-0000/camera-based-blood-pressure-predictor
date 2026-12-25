// The one real recording shown on the About page, and its model inputs, computed here in the browser.
import { preprocess, SAMPLES } from '../../signal/preprocess'
import data from './data.json'

const channels = preprocess(Float32Array.from(data.example.ppg))

export const original = data.example.ppg
export const filtered = channels.subarray(0, SAMPLES)
export const slope = channels.subarray(SAMPLES, 2 * SAMPLES)
export const curvature = channels.subarray(2 * SAMPLES)
export const inputSize = `3 lines of ${SAMPLES} values`

/** An SVG path through the values, spread evenly from left to right. */
export function linePath(values: ArrayLike<number>, x: (share: number) => number, y: (value: number) => number) {
  return Array.from(values, (v, i) => `${i ? 'L' : 'M'}${x(i / (values.length - 1)).toFixed(1)} ${y(v).toFixed(1)}`).join('')
}
