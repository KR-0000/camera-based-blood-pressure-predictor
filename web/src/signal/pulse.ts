// Turns the color of a face or a fingertip over time into a pulse, and says whether it can be trusted.
// The thresholds were chosen on synthetic data. Only a few real phones and webcams have been tried.
import type { Pressure } from './model'
import { preprocess, SAMPLES } from './preprocess'

export interface Color {
  r: number // 0-255
  g: number
  b: number
}

export type Source = 'face' | 'finger'

export interface Sample {
  t: number // seconds
  // Face: forehead, left cheek, right cheek; null without a face. Finger: patches of the frame.
  regions: Color[] | null
  // Face only: its center from the middle of the frame, and its width, as shares of the frame height.
  face?: { x: number; y: number; width: number }
  // Face: speed of its center, in face widths per second. Finger: brightness change per second.
  motion: number
  finger?: { covered: boolean } // finger only: is it on the lens?
  exposure?: 'automatic' | 'settling' | 'held' // finger only: is the camera's brightness being held still?
}

export type Problem =
  | 'face-lost'
  | 'no-finger'
  | 'movement'
  | 'too-dark'
  | 'too-bright'
  | 'dropped-frames'
  | 'weak-pulse'

export interface Pulse {
  values: Float64Array // uniform, FPS per second; higher means more blood in the skin
  moving: boolean[] // per value
  bpm: number
  snrDb: number
}

export type PulseResult = { ok: true; pulse: Pulse } | { ok: false; reason: Problem }

export const FPS = 30
export const MAX_GAP = 0.25 // s; half a beat at 120 BPM is about the most we can safely draw a line across
const MIN_FPS = 8 // just over twice the fastest heart rate (3.5 Hz); enough for heart rate only
const MIN_SECONDS = 10 // shorter than this and the heart rate is too coarse
const MAX_LOST = 0.1 // share of frames without a face or finger
const MIN_BRIGHTNESS = 50 // of 255; below this, sensor noise swamps a change of under 1%
const MIN_FINGER_RED = 60 // light through a finger is mostly red, so only red says if it is enough
const MIN_LEVEL = { r: 40, g: 8 } // a finger patch darker than this is mostly noise
const MAX_LEVEL = 245 // one brighter than this touches the camera's ceiling, which cuts the pulse off
const MIN_PATCHES = 0.5 // share of finger patches that must be usable: neither too dark nor too bright
// More than maxMoving of all frames above maxSpeed spoils a recording. For a face, landmark jitter
// stays well below the limit. A finger shifting or pressing makes brief brightness jumps, far faster
// than a 3% pulse at 210 BPM can change.
export const MOTION: Record<Source, { maxSpeed: number; maxMoving: number }> = {
  face: { maxSpeed: 0.4, maxMoving: 0.1 },
  finger: { maxSpeed: 1.5, maxMoving: 0.03 },
}
const TREND_HALF = Math.round(0.75 * FPS) // finger pulses are measured against a 1.5 s average
const JUMP = 0.005 // a change this large from one frame to the next, everywhere at once, is not a pulse
const JUMP_OVER_USUAL = 3.5 // it must also be this many times the usual change,
const JUMP_FRAMES = 4 // and the level must stay changed for this many frames; noise does not
const MIN_HZ = 0.7 // 42 BPM
const MAX_HZ = 3.5 // 210 BPM
const MIN_SNR_DB = 0 // the pulse must hold at least as much power as everything else together
const MAX_RIVAL = 0.5 // a real pulse stands out: no other rhythm may have more than this share of its power
const REGION_TOLERANCE = 5 // BPM
const MIN_AGREEING = 0.6 // share of the used finger patches that must agree with the combined rate
const STEP = 0.02 // Hz between spectrum points
const PEAK_TOLERANCE = 0.1 // relative difference allowed between spectrum and peak spacing

const POS_WINDOW = Math.round(1.6 * FPS) // the window length in Wang et al. (2017)

const MODEL_RATE = 125
const SECTION = 5 * FPS
const TRAINING_SPREAD = 0.5554 // standard deviation of the filtered training pulses
const SECTION_TOLERANCE = 12 // BPM; 5 seconds only resolves the rate to about this
const MAX_SPREAD_RATIO = 2 // a section this much wilder than the typical one holds a jolt

// Plain loops: these run thousands of times per recording.
function mean(values: ArrayLike<number>): number {
  let sum = 0
  for (let i = 0; i < values.length; i++) sum += values[i]
  return sum / values.length
}

function spread(values: ArrayLike<number>): number {
  const center = mean(values)
  let sum = 0
  for (let i = 0; i < values.length; i++) sum += (values[i] - center) ** 2
  return Math.sqrt(sum / values.length)
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

export const brightness = (regions: Color[]) => mean(regions.map(({ r, g, b }) => (r + g + b) / 3))

/** Straight-line values on an even time grid, from unevenly timed ones. */
function resample(times: number[], values: number[]): Float64Array {
  const length = Math.floor((times[times.length - 1] - times[0]) * FPS) + 1
  let i = 0
  return Float64Array.from({ length }, (_, k) => {
    const t = times[0] + k / FPS
    while (i < times.length - 2 && times[i + 1] < t) i++
    const fraction = (t - times[i]) / (times[i + 1] - times[i])
    return values[i] + (values[i + 1] - values[i]) * fraction
  })
}

/**
 * POS (Wang et al. 2017): in short windows, divide each color by its average, then combine the
 * colors so that brightness changes cancel and the blood's color change remains.
 */
function pos(red: Float64Array, green: Float64Array, blue: Float64Array): Float64Array {
  const length = Math.min(POS_WINDOW, green.length)
  const sum = new Float64Array(green.length)
  const count = new Float64Array(green.length)

  for (let start = 0; start + length <= green.length; start++) {
    const [r, g, b] = [red, green, blue].map((channel) => {
      const window = channel.subarray(start, start + length)
      const level = mean(window) || 1
      return window.map((v) => v / level)
    })
    const s1 = g.map((v, i) => v - b[i])
    const s2 = g.map((v, i) => v + b[i] - 2 * r[i])
    const alpha = spread(s1) / (spread(s2) || 1)
    const h = s1.map((v, i) => v + alpha * s2[i])
    const center = mean(h)
    h.forEach((v, i) => {
      // Minus: more blood absorbs more green light, so POS falls as blood volume rises.
      sum[start + i] -= v - center
      count[start + i]++
    })
  }
  return sum.map((v, i) => v / count[i])
}

/**
 * One color against its slow trend, upside down: more blood lets less light through the finger.
 * The ends are mirrored (and flipped) so that drift does not leak into the first and last second.
 */
function dips(values: Float64Array): Float64Array {
  const last = values.length - 1
  const half = Math.min(TREND_HALF, last)
  const at = (i: number) =>
    i < 0 ? 2 * values[0] - values[-i] : i > last ? 2 * values[last] - values[2 * last - i] : values[i]
  const level = mean(values) || 1
  return values.map((v, i) => {
    let sum = 0
    for (let k = i - half; k <= i + half; k++) sum += at(k)
    return (sum / (2 * half + 1) - v) / level
  })
}

/**
 * A phone corrects its brightness in sudden steps that hit all patches in the same frame and are far
 * larger than the pulse. Take each step out and carry on at the old level.
 */
function removeJumps(patches: number[][]): number[][] {
  const logs = patches.map((patch) => patch.map((v) => Math.log(Math.max(v, 1))))
  const changes = logs[0].map((_, k) => (k ? median(logs.map((log) => log[k] - log[k - 1])) : 0))
  const limit = Math.max(JUMP, JUMP_OVER_USUAL * median(changes.map(Math.abs)))
  const level = logs[0].map((_, k) => median(logs.map((log) => log[k])))
  const jumps = changes.map((change, k) => {
    if (Math.abs(change) <= limit) return false
    const lasting = median(level.slice(k, k + JUMP_FRAMES)) - median(level.slice(Math.max(0, k - JUMP_FRAMES), k))
    return lasting / change > 0.5
  })
  return logs.map((log) => {
    let removed = 0
    return log.map((v, k) => {
      if (jumps[k]) removed += v - log[k - 1]
      return Math.exp(v - removed)
    })
  })
}

/** Does the frame have something to read: a face, or a finger on the lens? */
export const isVisible = (s: Sample) => s.regions !== null && s.finger?.covered !== false
const visible = (samples: Sample[]) => samples.filter(isVisible)

const usable = (level: number, c: 'r' | 'g') => level >= MIN_LEVEL[c] && level <= MAX_LEVEL

/**
 * The finger patches worth reading in red and in green. A light beside the lens leaves one side of the
 * finger too bright and the other too dark, but the part between them still holds the pulse.
 * A color with too few good patches is left out.
 */
function usablePatches(seen: Sample[]) {
  const patches = seen[0].regions!.map((_, i) => i)
  return (['r', 'g'] as const)
    .map((c) => ({ c, levels: patches.map((i) => median(seen.map((s) => s.regions![i][c]))) }))
    .map(({ c, levels }) => ({ c, levels, patches: patches.filter((i) => usable(levels[i], c)) }))
    .filter((color) => color.patches.length >= MIN_PATCHES * patches.length)
}

/** The average red of the usable finger patches on the even time grid; empty if too few are usable. */
export function redLevel(samples: Sample[]): Float64Array {
  const seen = visible(samples)
  const red = seen.length > 1 ? usablePatches(seen).find(({ c }) => c === 'r') : undefined
  if (!red) return new Float64Array()
  const even = removeJumps(red.patches.map((i) => seen.map((s) => s.regions![i].r)))
  return resample(seen.map((s) => s.t), even[0].map((_, k) => mean(even.map((patch) => patch[k]))))
}

const average = (signals: Float64Array[]) => signals[0].map((_, i) => mean(signals.map((s) => s[i])))

/**
 * The pulse of each region, on the even time grid. Needs at least two visible frames.
 * A face combines its colors (POS); a finger uses whichever single color shows the clearer pulse,
 * with bright patches counting for more because they are less noisy. Empty if no color is usable.
 */
function regionPulses(samples: Sample[], source: Source): Float64Array[] {
  const seen = visible(samples)
  const times = seen.map((s) => s.t)
  const color = (region: number, c: keyof Color) => resample(times, seen.map((s) => s.regions![region][c]))

  if (source === 'face')
    return seen[0].regions!.map((_, region) => pos(color(region, 'r'), color(region, 'g'), color(region, 'b')))

  const candidates = usablePatches(seen).map(({ c, levels, patches }) => {
    const typical = mean(patches.map((i) => levels[i]))
    const even = removeJumps(patches.map((i) => seen.map((s) => s.regions![i][c])))
    const regions = patches.map((i, k) => dips(resample(times, even[k])).map((v) => (v * levels[i]) / typical))
    return { regions, snrDb: analyzeSpectrum(average(regions)).snrDb }
  })
  return candidates.sort((a, b) => b.snrDb - a.snrDb)[0]?.regions ?? []
}

/** Power at each frequency from low to high, in fine steps (a Hann-windowed Fourier transform). */
function spectrum(signal: Float64Array, low: number, high: number) {
  const center = mean(signal)
  const tapered = signal.map(
    (v, i) => (v - center) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (signal.length - 1))),
  )
  return Array.from({ length: Math.round((high - low) / STEP) + 1 }, (_, k) => {
    const hz = low + k * STEP
    // Turn a unit arrow by one fixed step per sample: far cheaper than a sine and cosine each time.
    const turnX = Math.cos((2 * Math.PI * hz) / FPS)
    const turnY = Math.sin((2 * Math.PI * hz) / FPS)
    let [x, y, re, im] = [1, 0, 0, 0]
    for (let i = 0; i < tapered.length; i++) {
      re += tapered[i] * x
      im += tapered[i] * y
      const nextX = x * turnX - y * turnY
      y = x * turnY + y * turnX
      x = nextX
    }
    return { hz, power: re * re + im * im }
  })
}

/**
 * Heart rate is the strongest frequency. Pulse-to-noise compares the power near it, and near its
 * double (the pulse is not a pure wave), with all the other power a pulse could occupy. The rival is
 * the strongest other frequency, as a share of the heart rate's power.
 */
function analyzeSpectrum(signal: Float64Array) {
  const bins = spectrum(signal, 0.6, 4.5)
  let best = -1
  bins.forEach(({ hz, power }, i) => {
    if (hz >= MIN_HZ && hz <= MAX_HZ && (best < 0 || power > bins[best].power)) best = i
  })
  // A parabola through the top three points places the peak between the steps.
  const [a, b, c] = [bins[best - 1].power, bins[best].power, bins[best + 1].power]
  const peak = bins[best].hz + (STEP * (a - c)) / (2 * (a - 2 * b + c) || 1)

  const width = (2 * FPS) / signal.length // how far one pure tone smears, in Hz
  let pulse = 0
  let noise = 0
  let strongest = 0 // outside the pulse
  for (const { hz, power } of bins) {
    if (Math.abs(hz - peak) <= width || Math.abs(hz - 2 * peak) <= width) pulse += power
    else {
      noise += power
      if (hz >= MIN_HZ && hz <= MAX_HZ) strongest = Math.max(strongest, power)
    }
  }
  // A perfectly flat signal has no power at all: call that no pulse.
  const snrDb = pulse > 0 ? 10 * Math.log10(pulse / noise) : -Infinity
  return { bpm: 60 * peak, snrDb, rival: strongest / bins[best].power }
}

/** Heart rate from the typical time between beats, as a second opinion on the spectrum's. */
function peakRate(signal: Float64Array, expectedBpm: number): number {
  // Remove slow drift (1 s average) and single-frame jitter (3 frame average).
  const around = (i: number, half: number, of: Float64Array) =>
    mean(of.subarray(Math.max(0, i - half), i + half + 1))
  const level = signal.map((v, i) => v - around(i, FPS / 2, signal))
  const smooth = level.map((_, i) => around(i, 1, level))

  // A beat is the highest point within 0.45 of an expected beat on both sides.
  const reach = Math.max(1, Math.floor((0.45 * 60 * FPS) / expectedBpm))
  const peaks: number[] = []
  for (let i = reach; i < smooth.length - reach; i++) {
    const nearby = smooth.subarray(i - reach, i + reach + 1)
    if (smooth[i] > 0 && smooth[i] === Math.max(...nearby)) {
      // Fit a parabola through the top three points to time the peak between frames.
      const [a, b, c] = [smooth[i - 1], smooth[i], smooth[i + 1]]
      peaks.push(i + (a - c) / (2 * (a - 2 * b + c) || 1))
    }
  }
  if (peaks.length < 2) return 0
  return (60 * FPS) / median(peaks.slice(1).map((p, i) => p - peaks[i]))
}

const largestGap = (times: number[]) => Math.max(0, ...times.slice(1).map((t, i) => t - times[i]))

/** Too little or too much light in one frame? For hints while the visitor is scanning. */
export function lightProblem({ regions, finger }: Sample): 'too-dark' | 'too-bright' | null {
  if (!regions) return null
  if (!finger) return brightness(regions) < MIN_BRIGHTNESS ? 'too-dark' : null
  if (mean(regions.map((c) => c.r)) < MIN_FINGER_RED) return 'too-dark'
  const good = regions.filter((color) => usable(color.r, 'r') || usable(color.g, 'g')).length
  if (good >= MIN_PATCHES * regions.length) return null
  return regions.some((color) => color.r > MAX_LEVEL) ? 'too-bright' : 'too-dark'
}

/** The first thing wrong with the recording itself, before looking for a pulse in it. */
function recordingProblem(samples: Sample[], source: Source): Problem | null {
  const times = samples.map((s) => s.t)
  const duration = samples.length > 1 ? times[times.length - 1] - times[0] : 0
  if (duration < MIN_SECONDS || largestGap(times) > MAX_GAP || (samples.length - 1) / duration < MIN_FPS)
    return 'dropped-frames'

  const seen = visible(samples)
  // Checked first for a finger: in the dark, whether the lens is covered cannot be told.
  if (source === 'finger' && median(samples.map((s) => mean(s.regions!.map((c) => c.r)))) < MIN_FINGER_RED)
    return 'too-dark'
  const ends = [times[0], ...seen.map((s) => s.t), times[times.length - 1]]
  if (seen.length < (1 - MAX_LOST) * samples.length || largestGap(ends) > MAX_GAP)
    return source === 'face' ? 'face-lost' : 'no-finger'
  if (source === 'face' && median(seen.map((s) => brightness(s.regions!))) < MIN_BRIGHTNESS) return 'too-dark'
  if (source === 'finger' && !usablePatches(seen).length) return 'too-bright'
  const { maxSpeed, maxMoving } = MOTION[source]
  if (samples.filter((s) => s.motion > maxSpeed).length > maxMoving * samples.length) return 'movement'
  return null
}

/** A finger's color drifts slowly, which can look like a slow pulse, so its rate is checked twice more. */
function fingerRateAgrees(values: Float64Array, patches: Float64Array[], bpm: number) {
  const agreeing = patches.filter((s) => Math.abs(analyzeSpectrum(s).bpm - bpm) <= REGION_TOLERANCE)
  return agreeing.length >= MIN_AGREEING * patches.length && Math.abs(peakRate(values, bpm) - bpm) <= PEAK_TOLERANCE * bpm
}

export function extractPulse(samples: Sample[], source: Source = 'face'): PulseResult {
  const problem = recordingProblem(samples, source)
  if (problem) return { ok: false, reason: problem }

  const regions = regionPulses(samples, source)
  const values = average(regions)
  const { bpm, snrDb, rival } = analyzeSpectrum(values)
  const clear = snrDb >= MIN_SNR_DB && rival <= MAX_RIVAL
  if (!clear || (source === 'finger' && !fingerRateAgrees(values, regions, bpm))) return { ok: false, reason: 'weak-pulse' }

  const times = samples.map((s) => s.t)
  const speeds = resample(times, samples.map((s) => s.motion))
  // The visible samples may start or end a frame inside the recording, so match the pulse's length.
  const moving = Array.from(values, (_, i) => speeds[Math.min(i, speeds.length - 1)] > MOTION[source].maxSpeed)
  return { ok: true, pulse: { values, moving, bpm, snrDb } }
}

/** The last few seconds of pulse, for drawing while recording. No quality checks. */
export function livePulse(samples: Sample[], source: Source = 'face', seconds = 6): Float64Array {
  const newest = samples[samples.length - 1]?.t ?? 0
  const recent = samples.filter((s) => s.t >= newest - seconds)
  if (visible(recent).length < 2) return new Float64Array()
  const regions = regionPulses(recent, source)
  return regions.length ? average(regions) : new Float64Array()
}

/** Smooth (Catmull-Rom) curve through the 30 Hz values, read at the model's 125 Hz. */
function toModelRate(values: Float64Array): Float64Array {
  const at = (i: number) => values[Math.max(0, Math.min(values.length - 1, i))]
  return Float64Array.from({ length: SAMPLES }, (_, k) => {
    const position = (k * FPS) / MODEL_RATE
    const i = Math.floor(position)
    const x = position - i
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    return b + 0.5 * x * (c - a + x * (2 * a - 5 * b + 4 * c - d + x * (3 * (b - c) + d - a)))
  })
}

/** A camera has no hospital sensor units, so give the pulse the spread the model was trained on. */
function rescale(window: Float64Array): Float32Array {
  const center = mean(window)
  const centered = Float32Array.from(window, (v) => v - center)
  const filtered = preprocess(centered).subarray(0, SAMPLES)
  const scale = TRAINING_SPREAD / spread(filtered)
  return centered.map((v) => v * scale)
}

/** Clean 5-second sections, 1 second apart, ready for the model. May be empty. */
export function modelWindows({ values, moving, bpm }: Pulse): Float32Array[] {
  const starts: number[] = []
  for (let start = 0; start + SECTION <= values.length; start += FPS) starts.push(start)
  const sections = starts.map((start) => values.subarray(start, start + SECTION))
  const typical = median(sections.map(spread))

  return sections
    .filter(
      (section, i) =>
        !moving.slice(starts[i], starts[i] + SECTION).some(Boolean) &&
        spread(section) <= MAX_SPREAD_RATIO * typical &&
        Math.abs(analyzeSpectrum(section).bpm - bpm) <= SECTION_TOLERANCE,
    )
    .map((section) => rescale(toModelRate(section)))
}

/** Median and range of the estimates from all sections (at least one). */
export function summarize(estimates: Pressure[]) {
  const stats = (values: number[]) => ({
    median: median(values),
    min: Math.min(...values),
    max: Math.max(...values),
  })
  return { sbp: stats(estimates.map((e) => e.sbp)), dbp: stats(estimates.map((e) => e.dbp)) }
}
