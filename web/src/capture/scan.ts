// One scan from start to finish: help the visitor get into position, record 15 seconds, then predict.
// If the first 15 seconds hold no clear pulse, keep recording. In the end a face uses its clearest 15 seconds,
// and a finger, whose pulse can be very faint, uses the whole recording for a heart rate.
import { estimate } from '../signal/model'
import {
  extractPulse, isVisible, lightProblem, livePulse, MAX_GAP, modelWindows, MOTION, summarize,
  type Problem, type Pulse, type PulseResult, type Sample, type Source,
} from '../signal/pulse'
import { steadyRate } from '../signal/steadyRate'
import { createCamera, type CameraError } from './camera'

export const RECORD_SECONDS = 15
const MAX_SECONDS = 35 // give up after this long
const LOOK_INTERVAL = 1 // s between looks for a clear pulse, once there are 15 seconds
// Noise looks like a pulse now and then. Over many looks that would add up, so a pulse that never
// becomes clear must at least show the same heart rate again and again.
const MIN_AGREEING_LOOKS = 4
const LOOK_TOLERANCE = 4 // BPM
const STEADY_SECONDS = 3 // in position this long before recording starts, so brightness can settle
const HINT_DELAY = 0.3 // s; ignore shorter lapses so that messages do not flicker
const LIVE_INTERVAL = 0.1 // s between updates of the drawn signal
export const MIN_MODEL_FPS = 18 // slower cameras lose the pulse shape: the model does no better than guessing
const MIN_MODEL_SNR_DB = 10 // provisional: with 10 dB of added noise the model did no better than guessing

/** The face outline on screen, as shares of the frame height, so it is a circle on any camera. */
export const OUTLINE = { radius: 0.42, maxOffset: 0.15, minWidth: 0.28, maxWidth: 0.65 }

/** Must be fixed before recording can start or go on. */
export type PositionHint = 'no-face' | 'off-center' | 'too-far' | 'too-close' | 'no-finger' | 'finger-dark' | 'adjusting'
/** Worth fixing, but recording goes on. */
export type QualityHint = 'too-dark' | 'too-bright' | 'movement'
export type Hint = PositionHint | QualityHint

export interface ScanUpdate {
  phase: 'positioning' | 'recording'
  secondsLeft: number // of the recording; 0 while it goes on to find a clearer pulse
  face: Sample['face'] | null // where the face is, to draw a box around it
  hint: Hint | null
  live: Float64Array // the last few seconds of signal, to draw
}

export type ScanResult =
  // pressure is null when the pulse is good enough for heart rate but not for the model
  | { ok: true; pulse: Pulse; fps: number; pressure: ReturnType<typeof summarize> | null }
  | { ok: false; reason: Problem }

export function positionHint({ regions, face, finger, exposure }: Sample): PositionHint | null {
  if (exposure === 'settling') return 'adjusting' // the picture may be dark or white for a moment
  // In the dark a covered lens and an unlit room look the same, so ask for light before recording.
  if (finger && regions && lightProblem({ t: 0, motion: 0, regions, finger }) === 'too-dark') return 'finger-dark'
  if (finger) return finger.covered ? null : 'no-finger'
  if (!regions || !face) return 'no-face'
  if (face.width < OUTLINE.minWidth) return 'too-far'
  if (face.width > OUTLINE.maxWidth) return 'too-close'
  return Math.hypot(face.x, face.y) > OUTLINE.maxOffset ? 'off-center' : null
}

const frameRate = (samples: Sample[]) => (samples.length - 1) / (samples[samples.length - 1].t - samples[0].t)

/** Clear enough for a blood pressure, not only a heart rate? */
const clearEnough = (samples: Sample[], pulse: Pulse) =>
  frameRate(samples) >= MIN_MODEL_FPS && pulse.snrDb > MIN_MODEL_SNR_DB

/** One look at the last 15 seconds of a recording. */
export interface Look {
  samples: Sample[]
  result: PulseResult
}

/** The clearest look whose heart rate other looks confirm; otherwise why the last one failed. */
export function bestLook(looks: Look[]): Look {
  const rates = looks.flatMap(({ result }) => (result.ok ? [result.pulse.bpm] : []))
  const clearness = ({ result }: Look) => (result.ok ? result.pulse.snrDb : -Infinity)
  const best = looks.reduce((a, b) => (clearness(b) > clearness(a) ? b : a))
  if (best.result.ok) {
    const { bpm } = best.result.pulse
    if (rates.filter((rate) => Math.abs(rate - bpm) <= LOOK_TOLERANCE).length >= MIN_AGREEING_LOOKS) return best
  }
  const last = looks[looks.length - 1]
  return last.result.ok ? { ...last, result: { ok: false, reason: 'weak-pulse' } } : last
}

/** A heart rate from everything recorded. Too faint for more, so its clearness is left at nothing. */
function faintPulse(samples: Sample[], failed: Look): Look {
  const bpm = steadyRate(samples)
  if (bpm !== null) return { samples, result: { ok: true, pulse: { values: new Float64Array(), moving: [], bpm, snrDb: -Infinity } } }
  return failed.result.ok ? { ...failed, result: { ok: false, reason: 'weak-pulse' } } : failed
}

export async function analyze({ samples, result }: Look): Promise<ScanResult> {
  if (!result.ok) return result
  const fps = frameRate(samples)
  const goodEnough = clearEnough(samples, result.pulse)
  const windows = goodEnough ? modelWindows(result.pulse) : []
  const estimates = []
  for (const window of windows) estimates.push(await estimate(window))
  return { ok: true, pulse: result.pulse, fps, pressure: estimates.length ? summarize(estimates) : null }
}

interface Handlers {
  onSample?: (sample: Sample) => void // every one, to log a trial
  onUpdate: (update: ScanUpdate) => void
  onRecorded: (look: Look) => void // the camera is already off; analyze() comes next
  onError: (error: CameraError) => void
}

export function createScan(source: Source, { onSample: log, onUpdate, onRecorded, onError }: Handlers) {
  let recent: Sample[] = [] // while positioning: only for drawing
  let recording: Sample[] = []
  let steadySince: number | null = null // in position without a break since then
  let lastGood = 0
  let pending: { hint: Hint | null; since: number } = { hint: null, since: 0 }
  let shownHint: Hint | null = null
  let live = new Float64Array()
  let drawnAt = 0
  let looks: Look[] = []

  /** Show a hint once it has lasted a moment. */
  function settleHint(hint: Hint | null, t: number) {
    if (hint !== pending.hint) pending = { hint, since: t }
    if (t - pending.since >= HINT_DELAY) shownHint = hint
  }

  function onSample(sample: Sample) {
    log?.(sample)
    const { t } = sample
    const position = positionHint(sample)
    const moving = sample.motion > MOTION[source].maxSpeed
    settleHint(position ?? lightProblem(sample) ?? (moving ? 'movement' : null), t)

    if (!position) {
      lastGood = t
      steadySince ??= t
    } else if (t - lastGood > MAX_GAP) {
      // A pulse with a hole in it cannot be used, so leaving the position starts the recording again.
      steadySince = null
      recording = []
      looks = []
    }

    if (steadySince !== null && t - steadySince >= STEADY_SECONDS) recording.push(sample)
    recent = [...recent.filter((s) => s.t > t - 6), sample]
    if (t - drawnAt >= LIVE_INTERVAL) {
      drawnAt = t
      live = livePulse(recent.filter(isVisible), source) as typeof live
    }

    const recorded = recording.length ? t - recording[0].t : 0
    if (recorded >= RECORD_SECONDS + looks.length * LOOK_INTERVAL) {
      const samples = recording.filter((s) => s.t >= t - RECORD_SECONDS)
      const look = { samples, result: extractPulse(samples, source) }
      looks.push(look)
      const clear = look.result.ok && clearEnough(samples, look.result.pulse)
      if (clear || recorded >= MAX_SECONDS) {
        camera.stop()
        onRecorded(clear ? look : source === 'finger' ? faintPulse(recording, look) : bestLook(looks))
        return
      }
    }
    onUpdate({
      phase: recording.length ? 'recording' : 'positioning',
      secondsLeft: Math.max(0, RECORD_SECONDS - recorded),
      face: sample.face ?? null,
      hint: shownHint,
      live,
    })
  }

  const camera = createCamera(source, onSample, onError)
  return camera
}
