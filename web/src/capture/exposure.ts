// Holds a phone camera's brightness still while a finger covers it.
//
// Left alone, a phone corrects its brightness in sudden steps of about 1%, several times larger than
// the pulse (about 0.2% on a Pixel 9). Holding it needs both an exposure time and a light sensitivity
// (ISO): Chrome on Android falls back to a very low sensitivity, a black picture, if given only the time.
import type { Sample } from '../signal/pulse'

export type Exposure = 'automatic' | 'settling' | 'held'

const TARGET = 150 // red level, of 255
const GOOD = { low: 100, high: 200 } // close enough to stop adjusting
const LOST = { low: 65, high: 230 } // so far off that it must be adjusted again
const WAIT = 0.5 // s for a change to reach the picture
const COVERED_FIRST = 0.7 // s with a finger on the lens before taking over
const LIFTED = 1.5 // s without a finger before giving the brightness back to the phone
const MAX_TRIES = 12
const MAX_FACTOR = 6 // per change
const GAMMA = 2.2 // a picture's levels rise more slowly than the light that made them
const TIME = { min: 5, usual: 160, max: 320 } // in 0.1 ms; the usual 16 ms allows 60 pictures a second
const MAX_ISO = 3200

type Range = { min: number; max: number }

/** Returns a function to call with every sample; it says who is in charge of the brightness. */
export function holdExposure(track: MediaStreamTrack) {
  const abilities = track.getCapabilities?.() as
    | { exposureMode?: string[]; exposureTime?: Range; iso?: Range; torch?: boolean }
    | undefined
  // Phones only: webcams have no light, and some remember manual settings after the page closes.
  const able = abilities?.torch && abilities.exposureMode?.includes('manual') && abilities.exposureTime && abilities.iso
  const iso = { min: abilities?.iso?.min ?? 0, max: Math.min(MAX_ISO, abilities?.iso?.max ?? 0) }

  let state: Exposure = 'automatic'
  let light = TIME.usual * 400 // exposure time x sensitivity; kept, so that a second try starts close
  let since: number | null = null // the finger has been on (automatic) or off (otherwise) since then
  let changedAt = 0
  let tries = 0

  const apply = (settings: object) =>
    void track.applyConstraints({ advanced: [{ ...settings, torch: true } as object] }).catch(() => {})

  function hold(t: number) {
    const sensitivity = Math.round(Math.min(iso.max, Math.max(iso.min, light / TIME.usual)))
    const exposureTime = Math.min(TIME.max, Math.max(TIME.min, light / sensitivity))
    light = sensitivity * exposureTime
    apply({ exposureMode: 'manual', exposureTime, iso: sensitivity })
    changedAt = t
  }

  function release() {
    state = 'automatic'
    since = null
    apply({ exposureMode: 'continuous' })
  }

  return ({ t, regions, finger }: Sample): Exposure => {
    if (!able || !regions || !finger || tries >= MAX_TRIES) return state
    const level = regions.reduce((sum, c) => sum + c.r, 0) / regions.length

    if (state === 'automatic') {
      since = finger.covered && level > GOOD.low / 2 ? (since ?? t) : null
      if (since !== null && t - since >= COVERED_FIRST) {
        state = 'settling'
        since = null
        hold(t)
      }
      return state
    }

    // A dark picture says nothing about the finger, so only a lit one without a finger counts as lifted.
    since = !finger.covered && level > LOST.low ? (since ?? t) : null
    if (since !== null && t - since >= LIFTED) {
      release()
      tries = 0
      return state
    }
    if (t - changedAt < WAIT) return state

    const { low, high } = state === 'held' ? LOST : GOOD
    if (level >= low && level <= high) {
      state = 'held'
      tries = 0
      return state
    }
    state = 'settling'
    if (++tries >= MAX_TRIES) release() // this phone does not follow; its own brightness is better than none
    else {
      light *= Math.min(MAX_FACTOR, Math.max(1 / MAX_FACTOR, (TARGET / Math.max(level, 1)) ** GAMMA))
      hold(t)
    }
    return state
  }
}
