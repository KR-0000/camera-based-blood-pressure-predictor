// TypeScript port of input_c in models/signals.py: the model's three input channels.

export const SAMPLES = 625 // 5 seconds at 125 Hz
const PADDING = 250

// scipy.signal.butter(2, [0.5, 8], 'bandpass', fs=125, output='sos'); each row is b0 b1 b2 a0 a1 a2.
const SOS = [
  [0.027859766117136035, 0.05571953223427207, 0.027859766117136035, 1, -1.4927424983800321, 0.6077819063875053],
  [1, -2, 1, 1, -1.9649795163240527, 0.965674532086163],
]
// scipy.signal.sosfilt_zi(SOS): each section's state after a long constant input of 1.
const ZI = [
  [0.9408436234318165, -0.5609006267069645],
  [-0.9687033895489525, 0.9687033895489525],
]
// sosfiltfilt's default padding for these two sections.
const FILTER_PADDING = 15

// scipy.signal.savgol_coeffs(11, 3, deriv, delta=1/125, use='dot'): weights for samples -5..+5.
const FIRST_DERIVATIVE = [
  7.284382284382283, -7.138694638694636, -12.917637917637927, -12.213480963480968, -7.18725718725719,
  -2.1015646942700064e-15, 7.187257187257187, 12.213480963480963, 12.91763791763792, 7.1386946386946395,
  -7.28438228438228,
]
const SECOND_DERIVATIVE = [
  546.3286713286708, 218.53146853146868, -36.421911421910906, -218.53146853146774, -327.797202797202,
  -364.21911421911346, -327.7972027972023, -218.5314685314682, -36.421911421911275, 218.53146853146853,
  546.3286713286714,
]

/** A zero is a dropped sample: draw a line between its neighbours (flat at either end). */
function interpolateZeros(signal: Float64Array): Float64Array {
  const known = [...signal.keys()].filter((i) => signal[i] !== 0)
  if (known.length === 0) return signal
  let next = 0 // index into `known` of the first good sample at or after i
  return signal.map((value, i) => {
    if (value !== 0) return value
    while (next < known.length && known[next] < i) next++
    const left = known[next - 1] ?? known[next]
    const right = known[next] ?? left
    if (left === right) return signal[left]
    return signal[left] + ((signal[right] - signal[left]) * (i - left)) / (right - left)
  })
}

/** Extend both ends by point-reflecting about the end sample, so level and slope carry on. */
function oddPad(signal: Float64Array, width: number): Float64Array {
  const last = signal.length - 1
  return Float64Array.from({ length: signal.length + 2 * width }, (_, i) => {
    const j = i - width
    if (j < 0) return 2 * signal[0] - signal[-j]
    if (j > last) return 2 * signal[last] - signal[2 * last - j]
    return signal[j]
  })
}

/** One forward pass of scipy's sosfilt, starting as if the first value had lasted forever. */
function filterForward(signal: Float64Array): Float64Array {
  const output = Float64Array.from(signal)
  SOS.forEach(([b0, b1, b2, , a1, a2], section) => {
    let [z0, z1] = ZI[section].map((z) => z * signal[0])
    output.forEach((x, i) => {
      const y = b0 * x + z0
      z0 = b1 * x - a1 * y + z1
      z1 = b2 * x - a2 * y
      output[i] = y
    })
  })
  return output
}

/** scipy's sosfiltfilt: filter forward, then backward, so peaks do not shift in time. */
function bandPass(signal: Float64Array): Float64Array {
  const forward = filterForward(oddPad(signal, FILTER_PADDING))
  const backward = filterForward(forward.reverse()).reverse()
  return backward.slice(FILTER_PADDING, -FILTER_PADDING)
}

/** Savitzky-Golay derivative of the samples inside the window; the padding supplies neighbours. */
function derivative(padded: Float32Array, weights: number[]): Float32Array {
  const half = (weights.length - 1) / 2
  return Float32Array.from({ length: SAMPLES }, (_, i) =>
    weights.reduce((sum, weight, k) => sum + weight * padded[PADDING + i - half + k], 0),
  )
}

/** 625 raw samples in; filtered pulse, slope and curvature out, as one 3 x 625 array. */
export function preprocess(raw: Float32Array): Float32Array {
  if (raw.length !== SAMPLES) throw new Error(`Expected ${SAMPLES} samples, got ${raw.length}`)
  const padded = oddPad(interpolateZeros(Float64Array.from(raw)), PADDING)
  // Python rounds to float32 before taking derivatives, so we do too.
  const filtered = Float32Array.from(bandPass(padded))

  const channels = new Float32Array(3 * SAMPLES)
  channels.set(filtered.subarray(PADDING, PADDING + SAMPLES), 0)
  channels.set(derivative(filtered, FIRST_DERIVATIVE), SAMPLES)
  channels.set(derivative(filtered, SECOND_DERIVATIVE), 2 * SAMPLES)
  return channels
}
