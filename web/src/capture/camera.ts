// Owns the camera, for a face or a fingertip: turns it on, reads every frame, and always turns it off again.
// Frames and colors stay in this browser tab; nothing here sends anything anywhere.
import { isVisible, type Sample, type Source } from '../signal/pulse'
import { faceFrames, loadFaceReader, type ReadFace } from './faceReader'
import { fingerFrames } from './fingerReader'

export type CameraError = 'denied' | 'no-camera' | 'in-use' | 'failed'

const SIZE: MediaTrackConstraints = { width: 640, height: 480 }
// Webcams slow down in dim light to gather more of it, but the model needs at least about 20 a second.
const FAST: MediaTrackConstraints = { frameRate: { ideal: 30, min: 20 } }
const LONGEST_EXPOSURE = 330 // in units of 0.1 ms; a longer one cannot give 30 frames a second
// Not "exact": a laptop with only a front webcam must still work for a finger.
const FACING: Record<Source, string> = { face: 'user', finger: 'environment' }
const SETTLE_SECONDS = 1.5 // let automatic exposure and white balance find the subject before locking them

const ERRORS: Record<string, CameraError> = {
  NotAllowedError: 'denied',
  SecurityError: 'denied',
  NotFoundError: 'no-camera',
  OverconstrainedError: 'no-camera',
  NotReadableError: 'in-use',
}

export const cameraError = (error: unknown): CameraError => ERRORS[(error as Error)?.name] ?? 'failed'

/** One video frame as a sample; `t` is when it was captured, in seconds. */
export type ReadFrame = (video: HTMLVideoElement, t: number) => Sample

/** Where the camera meets the browser. Tests pass fakes. */
export interface Browser {
  openStream: () => Promise<MediaStream>
  loadReader: () => Promise<ReadFrame>
  page: EventTarget // fires 'pagehide'
}

let faceReader: Promise<ReadFace> | undefined

/** Loaded once and reused; a failed download can be retried. */
const loadFace = () =>
  (faceReader ??= loadFaceReader().catch((error) => {
    faceReader = undefined
    throw error
  }))

/** Insist on a fast camera first; accept a slow one if that is all there is. */
async function openCamera(source: Source): Promise<MediaStream> {
  const video = { ...SIZE, facingMode: FACING[source] }
  const open = (more: MediaTrackConstraints) =>
    navigator.mediaDevices.getUserMedia({ video: { ...video, ...more }, audio: false })
  try {
    return await open(FAST)
  } catch (error) {
    if ((error as Error).name !== 'OverconstrainedError') throw error
    return open({ frameRate: 30 })
  }
}

const realBrowser = (source: Source): Browser => ({
  openStream: () => openCamera(source),
  // A finger needs no model, so none is downloaded.
  loadReader: async () => (source === 'face' ? faceFrames(await loadFace()) : fingerFrames()),
  page: window,
})

/**
 * Applying constraints replaces the earlier ones, so keep a list and send all of it each time.
 * A setting the camera lacks is skipped or refused; both are fine.
 */
function constrain(track: MediaStreamTrack) {
  const held: MediaTrackConstraintSet[] = []
  return (setting: object) => {
    held.push(setting as MediaTrackConstraintSet)
    return track.applyConstraints({ advanced: [...held] }).catch(() => {})
  }
}

/** Exposure that drifts by itself looks like a pulse. Not every browser can lock it. */
async function lockExposure(track: MediaStreamTrack, apply: ReturnType<typeof constrain>) {
  const can = (track.getCapabilities?.() ?? {}) as Record<string, string[] | undefined>
  if (can.exposureMode?.includes('manual')) {
    const { exposureTime } = track.getSettings() as { exposureTime?: number }
    const capped = exposureTime && { exposureTime: Math.min(exposureTime, LONGEST_EXPOSURE) }
    await apply({ exposureMode: 'manual', ...capped })
  }
  if (can.whiteBalanceMode?.includes('manual')) await apply({ whiteBalanceMode: 'manual' })
}

/** Call onFrame once for every new video frame. Returns a function that stops. */
function watchFrames(video: HTMLVideoElement, onFrame: (ms: number) => void): () => void {
  let handle: number
  if ('requestVideoFrameCallback' in video) {
    const next: VideoFrameRequestCallback = (now, frame) => {
      handle = video.requestVideoFrameCallback(next)
      onFrame(frame.captureTime ?? now)
    }
    handle = video.requestVideoFrameCallback(next)
    return () => video.cancelVideoFrameCallback(handle)
  }
  // Older browsers: check on every screen refresh whether the video has moved on.
  const fallback = video as HTMLVideoElement
  let shown = -1
  const next = (now: number) => {
    handle = requestAnimationFrame(next)
    if (fallback.currentTime === shown) return
    shown = fallback.currentTime
    onFrame(now)
  }
  handle = requestAnimationFrame(next)
  return () => cancelAnimationFrame(handle)
}

export function createCamera(
  source: Source,
  onSample: (sample: Sample) => void,
  onError: (error: CameraError) => void,
  browser: Browser = realBrowser(source),
) {
  let session = 0 // goes up on every stop, so that slow steps can tell they were cancelled
  let cleanUp: (() => void)[] = []

  function stop() {
    session++
    cleanUp.forEach((undo) => undo())
    cleanUp = []
  }

  /** Call from a click. Resolves once frames are flowing, or after stop(), or with onError. */
  async function start(video: HTMLVideoElement): Promise<void> {
    stop()
    const current = session
    const cancelled = () => current !== session
    browser.page.addEventListener('pagehide', stop)
    cleanUp.push(() => browser.page.removeEventListener('pagehide', stop))

    const fail = (error: unknown) => {
      if (cancelled()) return
      stop()
      onError(cameraError(error))
    }

    try {
      const stream = await browser.openStream()
      const release = () => stream.getTracks().forEach((track) => track.stop())
      if (cancelled()) return release() // stopped while the permission question was open
      const [track] = stream.getVideoTracks()
      const apply = constrain(track)
      if (source === 'finger') {
        // Phones often misreport whether they have a flash, so just try. Off before the camera stops.
        void apply({ torch: true })
        const off = { advanced: [{ torch: false } as object] }
        cleanUp.push(() => void track.applyConstraints(off).catch(() => {}))
      }
      cleanUp.push(release, () => (video.srcObject = null))
      // A webcam has no flash, so a covered lens is dark and automatic exposure slows it to 10 frames a second.
      const webcam = track.getSettings?.().facingMode !== 'environment'
      if (source === 'finger' && webcam) void lockExposure(track, apply)

      track.addEventListener('ended', () => fail(new Error('Camera unplugged')))
      video.muted = true
      video.playsInline = true
      video.srcObject = stream
      const [readFrame] = await Promise.all([browser.loadReader(), video.play()])
      if (cancelled()) return

      let visibleSince: number | null = null
      let locked = false
      const stopFrames = watchFrames(video, (ms) => {
        try {
          const sample = readFrame(video, ms / 1000)
          visibleSince = isVisible(sample) ? (visibleSince ?? sample.t) : null
          if (!locked && visibleSince !== null && sample.t - visibleSince >= SETTLE_SECONDS) {
            locked = true
            void lockExposure(track, apply)
          }
          onSample(sample)
        } catch (error) {
          fail(error)
        }
      })
      cleanUp.push(stopFrames)
    } catch (error) {
      fail(error)
    }
  }

  return { start, stop }
}
