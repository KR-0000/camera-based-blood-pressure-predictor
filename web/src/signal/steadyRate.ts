// Heart rate from a long, faint finger recording.
//
// On some phones the pulse changes the picture by only about 0.1%, less than the slow drift of a finger
// that never lies perfectly still. Three things bring it out: looking at how fast the color changes,
// which flattens drift; limiting jolts; and adding up the rhythm of many overlapping 15-second pieces.
// The limits come from 12 recordings on a Pixel 9 and from made-up drift without a pulse, which passes
// about 2% of the time. The beat's shape stays too noisy for blood pressure: see DECISIONS.md.
import { FPS, median, redLevel, type Sample } from './pulse'

const WINDOW = 15 * FPS
const STEP = 2.5 * FPS
const MIN_BPM = 42
const MAX_BPM = 210
const BPM_STEP = 0.6
const SMOOTH = [-2, 3, 6, 7, 6, 3, -2].map((w) => w / 21) // Savitzky-Golay: 7 points, a parabola
const MAX_JOLT = 3.5 // slopes beyond this many standard deviations are cut to it
const APART = 12 // BPM; closer than this is the same rhythm
const MIN_HEIGHT = 4 // of the best rhythm, over the typical one
const MIN_LEAD = 1.5 // of the best rhythm, over the next best

/** Falling red means more blood, so the slope is turned upside down. */
function slopes(red: Float64Array): Float64Array {
  const at = (i: number) => red[Math.max(0, Math.min(red.length - 1, i))]
  const smooth = red.map((_, i) => SMOOTH.reduce((sum, w, k) => sum + w * at(i + k - 3), 0))
  const slope = smooth.map((_, i) => (smooth[Math.max(0, i - 1)] - smooth[Math.min(red.length - 1, i + 1)]) / 2)
  const center = median([...slope])
  const limit = MAX_JOLT * 1.4826 * median([...slope].map((v) => Math.abs(v - center)))
  return slope.map((v) => Math.max(-limit, Math.min(limit, v - center)))
}

/** Power of one rhythm in a piece, tapered at both ends. */
function power(piece: Float64Array, bpm: number): number {
  const turn = (2 * Math.PI * bpm) / 60 / FPS
  let [re, im] = [0, 0]
  piece.forEach((v, i) => {
    const taper = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (piece.length - 1))
    re += v * taper * Math.cos(turn * i)
    im += v * taper * Math.sin(turn * i)
  })
  return re * re + im * im
}

/** The heart rate in beats per minute, or null if no rhythm stands out. */
export function steadyRate(samples: Sample[]): number | null {
  const red = redLevel(samples)
  if (red.length < WINDOW) return null
  const slope = slopes(red.map(Math.log))
  const rates = Array.from({ length: Math.floor((MAX_BPM - MIN_BPM) / BPM_STEP) + 1 }, (_, i) => MIN_BPM + i * BPM_STEP)
  const total = rates.map(() => 0)

  for (let start = 0; start + WINDOW <= slope.length; start += STEP) {
    const piece = slope.subarray(start, start + WINDOW)
    const strength = piece.reduce((sum, v) => sum + v * v, 0) || 1
    // A heartbeat is not a pure wave, so its double counts too.
    rates.forEach((bpm, i) => (total[i] += (power(piece, bpm) + 0.5 * power(piece, 2 * bpm)) / strength))
  }

  const best = total.indexOf(Math.max(...total))
  const next = Math.max(...total.filter((_, i) => Math.abs(rates[i] - rates[best]) > APART))
  const clear = total[best] >= MIN_HEIGHT * median(total) && total[best] >= MIN_LEAD * next
  return clear ? rates[best] : null
}
