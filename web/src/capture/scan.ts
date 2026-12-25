// One scan from start to finish: help the visitor get into position, record 15 seconds, then predict.
import { estimate } from '../signal/model'
import {
  extractPulse, isVisible, lightProblem, livePulse, MAX_GAP, modelWindows, MOTION, summarize,
  type Problem, type Pulse, type Sample, type Source,
} from '../signal/pulse'
import { createCamera, type CameraError } from './camera'

export const RECORD_SECONDS = 15
const STEADY_SECONDS = 2.5 // in position this long before recording starts, so brightness can settle
const HINT_DELAY = 0.3 // s; ignore shorter lapses so that messages do not flicker
const LIVE_INTERVAL = 0.1 // s between updates of the drawn signal
export const MIN_MODEL_FPS = 18 // slower cameras lose the pulse shape: the model does no better than guessing
const MIN_MODEL_SNR_DB = 10 // provisional: with 10 dB of added noise the model did no better than guessing

/** The face outline on screen, as shares of the frame height, so it is a circle on any camera. */
export const OUTLINE = { radius: 0.42, maxOffset: 0.15, minWidth: 0.28, maxWidth: 0.65 }

/** Must be fixed before recording can start or go on. */
export type PositionHint = 'no-face' | 'off-center' | 'too-far' | 'too-close' | 'no-finger' | 'finger-dark'
/** Worth fixing, but recording goes on. */
export type QualityHint = 'too-dark' | 'too-bright' | 'movement'
export type Hint = PositionHint | QualityHint

export interface ScanUpdate {
  phase: 'positioning' | 'recording'
  secondsLeft: number // of the recording
  hint: Hint | null
  live: Float64Array // the last few seconds of signal, to draw
}

export type ScanResult =
  // pressure is null when the pulse is good enough for heart rate but not for the model
  | { ok: true; pulse: Pulse; fps: number; pressure: ReturnType<typeof summarize> | null }
  | { ok: false; reason: Problem }

export function positionHint({ regions, face, finger }: Sample): PositionHint | null {
  // In the dark a covered lens and an unlit room look the same, so ask for light before recording.
  if (finger && regions && lightProblem({ t: 0, motion: 0, regions, finger }) === 'too-dark') return 'finger-dark'
  if (finger) return finger.covered ? null : 'no-finger'
  if (!regions || !face) return 'no-face'
  if (face.width < OUTLINE.minWidth) return 'too-far'
  if (face.width > OUTLINE.maxWidth) return 'too-close'
  return Math.hypot(face.x, face.y) > OUTLINE.maxOffset ? 'off-center' : null
}

export async function analyze(samples: Sample[], source: Source): Promise<ScanResult> {
  const result = extractPulse(samples, source)
  if (!result.ok) return result
  const fps = (samples.length - 1) / (samples[samples.length - 1].t - samples[0].t)
  const goodEnough = fps >= MIN_MODEL_FPS && result.pulse.snrDb > MIN_MODEL_SNR_DB
  const windows = goodEnough ? modelWindows(result.pulse) : []
  const estimates = []
  for (const window of windows) estimates.push(await estimate(window))
  return { ok: true, pulse: result.pulse, fps, pressure: estimates.length ? summarize(estimates) : null }
}

interface Handlers {
  onUpdate: (update: ScanUpdate) => void
  onRecorded: (samples: Sample[]) => void // the camera is already off; analyze() comes next
  onError: (error: CameraError) => void
}

export function createScan(source: Source, { onUpdate, onRecorded, onError }: Handlers) {
  let recent: Sample[] = [] // while positioning: only for drawing
  let recording: Sample[] = []
  let steadySince: number | null = null // in position without a break since then
  let lastGood = 0
  let pending: { hint: Hint | null; since: number } = { hint: null, since: 0 }
  let shownHint: Hint | null = null
  let live = new Float64Array()
  let drawnAt = 0

  /** Show a hint once it has lasted a moment. */
  function settleHint(hint: Hint | null, t: number) {
    if (hint !== pending.hint) pending = { hint, since: t }
    if (t - pending.since >= HINT_DELAY) shownHint = hint
  }

  function onSample(sample: Sample) {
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
    }

    if (steadySince !== null && t - steadySince >= STEADY_SECONDS) recording.push(sample)
    recent = [...recent.filter((s) => s.t > t - 6), sample]
    if (t - drawnAt >= LIVE_INTERVAL) {
      drawnAt = t
      live = livePulse(recent.filter(isVisible), source) as typeof live
    }

    const recorded = recording.length ? t - recording[0].t : 0
    if (recorded >= RECORD_SECONDS) {
      camera.stop()
      onRecorded(recording)
      return
    }
    onUpdate({
      phase: recording.length ? 'recording' : 'positioning',
      secondsLeft: RECORD_SECONDS - recorded,
      hint: shownHint,
      live,
    })
  }

  const camera = createCamera(source, onSample, onError)
  return camera
}
