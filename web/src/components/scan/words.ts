// Everything a scan screen says: what to do while scanning, and what went wrong with a next step.
import type { CameraError } from '../../capture/camera'
import type { Hint, ScanUpdate } from '../../capture/scan'
import type { Problem, Source } from '../../signal/pulse'

/** What the visitor chose: a fingertip on a phone, a face, or a fingertip on a computer's webcam. */
export type ScanKind = Source | 'webcam'

/** The engine reads a finger on a webcam the same way as one on a phone. */
export const sourceOf = (kind: ScanKind): Source => (kind === 'face' ? 'face' : 'finger')

export interface Words {
  title: string
  advice: string
}

const HINTS: Record<Hint, string> = {
  'no-face': 'Move into the circle',
  'off-center': 'Move into the circle',
  'too-far': 'Come closer',
  'too-close': 'Move back a little',
  'no-finger': 'Cover the main camera, with your fingertip on the light',
  'finger-dark': 'Too dark. Rest your fingertip on the light',
  adjusting: 'Good. Adjusting to your finger',
  'too-dark': 'Too dark',
  'too-bright': 'Press more gently',
  movement: 'Hold still',
}

// A webcam has no flash and is not pressed on, so some hints need other words.
const WEBCAM_HINTS: Partial<Record<Hint, string>> = {
  'no-finger': 'Cover the whole webcam',
  'finger-dark': 'Too dark. Add light',
  'too-dark': 'Too dark. Add light',
  'too-bright': 'Too bright. Move the light back',
}

/** The one message shown while the camera is on, and whether it asks for something to be fixed. */
export function liveMessage(kind: ScanKind, { hint, phase, secondsLeft }: ScanUpdate, hasRecorded: boolean) {
  const calm = (text: string) => ({ text, warn: false })
  const fix = (text: string) => ({ text, warn: true })

  if (kind === 'face') {
    if (hint === 'no-face' || hint === 'off-center')
      return hasRecorded ? fix('Move back into the circle') : calm('Move into the circle')
    if (hint === 'too-bright') return fix('Too bright. Turn away from the light')
  }
  if (hint === 'adjusting') return calm(HINTS.adjusting)
  if (!hint && phase === 'positioning') return calm('Good. Hold still, starting soon')
  if (!hint) return calm(phase === 'recording' && !secondsLeft ? 'Keep holding still' : 'Hold still')
  if (hint === 'no-finger' && !hasRecorded)
    return calm(kind === 'webcam' ? 'Cover the webcam with your fingertip' : HINTS['no-finger'])
  if (kind === 'webcam') return fix(WEBCAM_HINTS[hint] ?? HINTS[hint])
  // In the dark a phone's flash is what is missing.
  return fix(kind === 'finger' && hint === 'too-dark' ? HINTS['finger-dark'] : HINTS[hint])
}

const WEAK = 'We could not read a clear pulse'

export function rejection(kind: ScanKind, reason: Problem): Words {
  const advice: Record<ScanKind, string> = {
    finger: 'Rest your hand on a table, keep the circle bright red and press gently.',
    webcam: 'Rest your hand on a table, cover the whole webcam and keep a bright light on your finger.',
    face: 'Sit facing a lamp or a window, rest your elbows on a table and hold still.',
  }
  const pick = (finger: string, webcam: string, face: string) => ({ finger, webcam, face })[kind]
  const all: Record<Problem, Words> = {
    'weak-pulse': { title: WEAK, advice: advice[kind] },
    movement: {
      title: 'There was too much movement',
      advice: kind === 'face' ? 'Rest your elbows on a table and try again.' : 'Rest your hand on a table and try again.',
    },
    'face-lost': { title: 'Your face left the circle', advice: 'Keep your face inside the circle until the ring is full.' },
    'no-finger': {
      title: 'Your finger came off the camera',
      advice: pick(
        'Keep the circle red until the ring is full.',
        'Keep the whole webcam covered until the ring is full.',
        '',
      ),
    },
    'too-dark': {
      title: 'It was too dark',
      advice: pick(
        'Rest your fingertip on the light, with your finger over the camera.',
        'Shine a bright light on the back of your finger.',
        'Turn on a lamp in front of you and try again.',
      ),
    },
    'too-bright': {
      title: 'It was too bright',
      advice: pick(
        'Press more gently and try again.',
        'Move the light a little further from your finger.',
        'Turn away from the bright light and try again.',
      ),
    },
    'dropped-frames': {
      title: 'The camera could not keep up',
      advice: 'Close other apps and tabs, keep this page open and try again.',
    },
  }
  return all[reason]
}

export const CAMERA_PROBLEMS: Record<CameraError | 'insecure', Words> = {
  denied: {
    title: 'The camera is blocked',
    advice: "Allow the camera for this website in your browser's settings, then try again.",
  },
  'no-camera': { title: 'No camera was found', advice: 'Connect a camera, or open this website on your phone.' },
  'in-use': { title: 'The camera is busy', advice: 'Close other apps or tabs that use the camera, then try again.' },
  insecure: {
    title: 'This page cannot use the camera',
    advice: 'The camera only works on a secure address. Open the website with https at the start.',
  },
  failed: { title: 'The scan could not start', advice: 'Check your connection and your camera, then try again.' },
}
