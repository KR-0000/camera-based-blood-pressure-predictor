// Owns the webcam: turns it on, reads every frame, and always turns it off again.
// Frames and colors stay in this browser tab; nothing here sends anything anywhere.
import type { Sample } from '../signal/pulse'
import { loadFaceReader, type FaceReading, type ReadFace } from './faceReader'

export type CameraError = 'denied' | 'no-camera' | 'in-use' | 'failed'

const VIDEO: MediaTrackConstraints = { facingMode: 'user', width: 640, height: 480, frameRate: 30 }
const SETTLE_MS = 2000 // let automatic exposure and white balance find the face before locking them

const ERRORS: Record<string, CameraError> = {
  NotAllowedError: 'denied',
  SecurityError: 'denied',
  NotFoundError: 'no-camera',
  OverconstrainedError: 'no-camera',
  NotReadableError: 'in-use',
}

export const cameraError = (error: unknown): CameraError => ERRORS[(error as Error)?.name] ?? 'failed'

/** Where the camera meets the browser. Tests pass fakes. */
export interface Browser {
  openStream: () => Promise<MediaStream>
  loadReader: () => Promise<ReadFace>
  page: EventTarget // fires 'pagehide'
}

let reader: Promise<ReadFace> | undefined

const realBrowser = (): Browser => ({
  openStream: () => navigator.mediaDevices.getUserMedia({ video: VIDEO, audio: false }),
  // Loaded once and reused; a failed download can be retried.
  loadReader: () =>
    (reader ??= loadFaceReader().catch((error) => {
      reader = undefined
      throw error
    })),
  page: window,
})

/** Exposure that drifts by itself looks like a pulse. Not every browser can lock it. */
async function lockExposure(track: MediaStreamTrack) {
  const can = (track.getCapabilities?.() ?? {}) as Record<string, string[] | undefined>
  for (const setting of ['exposureMode', 'whiteBalanceMode']) {
    if (!can[setting]?.includes('manual')) continue
    const advanced = [{ [setting]: 'manual' } as MediaTrackConstraintSet]
    await track.applyConstraints({ advanced }).catch(() => {})
  }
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

export function createFaceCamera(
  onSample: (sample: Sample) => void,
  onError: (error: CameraError) => void,
  browser: Browser = realBrowser(),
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
      cleanUp.push(release, () => (video.srcObject = null))

      const [track] = stream.getVideoTracks()
      track.addEventListener('ended', () => fail(new Error('Camera unplugged')))
      video.muted = true
      video.playsInline = true
      video.srcObject = stream
      const [readFace] = await Promise.all([browser.loadReader(), video.play()])
      if (cancelled()) return

      let previous: (FaceReading & { t: number }) | null = null
      const stopFrames = watchFrames(video, (ms) => {
        try {
          const face = readFace(video, performance.now())
          const t = ms / 1000
          const motion =
            face && previous && t > previous.t
              ? Math.hypot(face.center.x - previous.center.x, face.center.y - previous.center.y) /
                face.width /
                (t - previous.t)
              : 0
          previous = face && { ...face, t }
          onSample({ t, regions: face?.regions ?? null, motion })
        } catch (error) {
          fail(error)
        }
      })
      const lock = setTimeout(() => void lockExposure(track), SETTLE_MS)
      cleanUp.push(stopFrames, () => clearTimeout(lock))
    } catch (error) {
      fail(error)
    }
  }

  return { start, stop }
}
