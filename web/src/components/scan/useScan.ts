// Follows one visit to a scan screen: ready, camera on, working out the result, and what went wrong.
import { useEffect, useRef, useState } from 'react'
import type { CameraError } from '../../capture/camera'
import { analyze, createScan, type Look, type ScanResult, type ScanUpdate } from '../../capture/scan'
import type { Source } from '../../signal/pulse'

export type ScanState =
  | { step: 'ready' }
  | { step: 'starting' }
  // hasRecorded stays true after recording has begun once, even if it has to begin again
  | { step: 'live'; update: ScanUpdate; hasRecorded: boolean }
  | { step: 'analyzing' }
  | { step: 'done'; result: ScanResult }
  | { step: 'camera-problem'; problem: CameraError | 'insecure' }
  | { step: 'left-tab' }
  | { step: 'model-failed'; look: Look }

export function useScan(source: Source) {
  const [state, setState] = useState<ScanState>({ step: 'ready' })
  const video = useRef<HTMLVideoElement>(null)
  const camera = useRef<ReturnType<typeof createScan>>(null)
  const cameraOn = useRef(false)
  const attempt = useRef(0) // goes up on every stop, so that a late result of an old attempt is dropped

  function stop() {
    attempt.current++
    cameraOn.current = false
    camera.current?.stop()
  }

  async function work(look: Look) {
    const current = attempt.current
    setState({ step: 'analyzing' })
    await new Promise((done) => setTimeout(done, 50)) // let the message appear before the heavy work
    try {
      const result = await analyze(look)
      if (current === attempt.current) setState({ step: 'done', result })
    } catch {
      if (current === attempt.current) setState({ step: 'model-failed', look })
    }
  }

  /** Call from a click. */
  function start() {
    stop()
    if (!navigator.mediaDevices?.getUserMedia) {
      setState({ step: 'camera-problem', problem: window.isSecureContext ? 'no-camera' : 'insecure' })
      return
    }
    setState({ step: 'starting' })
    cameraOn.current = true
    camera.current = createScan(source, {
      onUpdate: (update) =>
        setState((before) => ({
          step: 'live',
          update,
          hasRecorded: update.phase === 'recording' || (before.step === 'live' && before.hasRecorded),
        })),
      onRecorded: (look) => {
        cameraOn.current = false
        void work(look)
      },
      onError: (problem) => {
        cameraOn.current = false
        setState({ step: 'camera-problem', problem })
      },
    })
    void camera.current.start(video.current!)
  }

  function cancel() {
    stop()
    setState({ step: 'ready' })
  }

  // Leaving the page turns the camera off.
  useEffect(() => stop, [])

  // A hidden tab gets few or no frames, so the recording would have holes.
  useEffect(() => {
    const onHide = () => {
      if (!document.hidden || !cameraOn.current) return
      stop()
      setState({ step: 'left-tab' })
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  return { state, video, start, cancel, retry: work }
}
