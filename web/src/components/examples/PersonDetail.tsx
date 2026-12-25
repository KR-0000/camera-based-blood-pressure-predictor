import { useEffect, useRef, useState } from 'react'
import { estimate, type Pressure } from '../../signal/model'
import { preprocess, SAMPLES } from '../../signal/preprocess'
import { usePhone, useReducedMotion } from '../../useMediaQuery'
import { primaryButton } from '../button'
import type { Person } from './people'
import { Prediction, Working } from './Prediction'
import { SignalChart } from './SignalChart'

export interface Recording extends Pressure {
  id: number
  ppg: number[]
}

const WORKING_MS = 1700 // long enough to see that the models are being run

const whole = ({ sbp, dbp }: Pressure): Pressure => ({ sbp: Math.round(sbp), dbp: Math.round(dbp) })

type Run = 'waiting' | 'working' | 'failed' | Pressure

interface Props {
  person: Person
  recording: Recording
  cleaned: boolean
  onCleaned: (cleaned: boolean) => void
}

/** One person: their signal and the live prediction. Mounted anew for each person, which resets it. */
export function PersonDetail({ person, recording, cleaned, onCleaned }: Props) {
  const phone = usePhone()
  const still = useReducedMotion()
  const [run, setRun] = useState<Run>('waiting')
  const outcome = useRef<HTMLDivElement>(null)
  const latest = useRef(0) // so that an older press cannot overwrite a newer one
  const signal = cleaned ? preprocess(Float32Array.from(recording.ppg)).subarray(0, SAMPLES) : recording.ppg

  async function predict() {
    const press = ++latest.current
    setRun('working')
    const pause = new Promise((done) => setTimeout(done, still ? 0 : WORKING_MS))
    try {
      const [pressure] = await Promise.all([estimate(Float32Array.from(recording.ppg)), pause])
      if (press === latest.current) setRun(whole(pressure))
    } catch {
      if (press === latest.current) setRun('failed')
    }
  }

  // On a phone, bring the answer above the fixed button.
  useEffect(() => {
    if (phone && run !== 'waiting')
      outcome.current!.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' })
  }, [run, phone, still])

  return (
    <section aria-label="Selected person" className="rounded-xl bg-white px-6 py-[18px] phone:px-3 phone:py-2.5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-[24px] phone:text-[20px]">{person.name}</h2>
          <p className="text-[15px] text-ink-2">5 seconds of pulse</p>
        </div>
        <button
          className={`${primaryButton} phone:fixed phone:inset-x-4 phone:bottom-16 phone:z-4 phone:shadow-[0_0_0_8px_var(--color-ground)]`}
          onClick={predict}
          disabled={run === 'working'}
        >
          Predict blood pressure
        </button>
      </div>

      <div className="mt-2">
        <div role="group" aria-label="Signal shown" className="flex justify-end gap-1">
          {[true, false].map((choice) => (
            <button
              key={String(choice)}
              aria-pressed={cleaned === choice}
              onClick={() => onCleaned(choice)}
              className={`min-h-[34px] rounded-lg px-3 text-[15px] ${cleaned === choice ? 'bg-second font-semibold' : 'text-ink-2'}`}
            >
              {choice ? 'Cleaned' : 'Original'}
            </button>
          ))}
        </div>
        <SignalChart values={signal} label={`${cleaned ? 'Cleaned' : 'Original'} pulse signal, 5 seconds`} />
      </div>

      <div
        ref={outcome}
        aria-live="polite"
        className="mt-2.5 flex min-h-[176px] flex-col justify-center border-t border-line pt-2.5 phone:min-h-[150px] phone:scroll-mb-32"
      >
        {run === 'waiting' && (
          <p className="text-center text-ink-2">Press “Predict blood pressure” to see what the models say.</p>
        )}
        {run === 'working' && <Working signal={signal} />}
        {run === 'failed' && (
          <p className="text-center">The prediction model did not load. Check your connection and press the button again.</p>
        )}
        {typeof run === 'object' && <Prediction predicted={run} actual={whole(recording)} />}
      </div>
    </section>
  )
}
