import { FingerOnCamera } from '../../art/FingerOnCamera'
import { usePhone } from '../../useMediaQuery'
import { primaryButton } from '../button'
import type { ScanKind } from './words'

const STEPS: Record<ScanKind, string[]> = {
  finger: [
    'Lay a finger over the main back camera.',
    'Rest its tip on the edge of the light, so that the light shines through.',
    'When the circle is red, hold still for up to 35 seconds.',
  ],
  webcam: [
    'Cover the webcam with your fingertip.',
    'Shine a bright light on the back of your finger.',
    'Hold still for 15 seconds.',
  ],
  face: ['Face the screen.', 'Fill the circle with your face. A box shows where it is detected.'],
}

const faceLight = (phone: boolean) =>
  phone
    ? 'If your room is dark, sit facing a lamp.'
    : 'If your room is dark, hold a phone light behind the webcam, pointed at your face.'

/** What to do, before the camera is turned on. */
export function ReadyScreen({ kind, onStart }: { kind: ScanKind; onStart: () => void }) {
  const phone = usePhone()
  const steps = kind === 'face' ? [...STEPS.face, faceLight(phone)] : STEPS[kind]

  return (
    <>
      <h1 className="text-[28px] phone:text-[23px]">Try it with your {kind === 'face' ? 'face' : 'finger'}</h1>
      {kind === 'finger' && <FingerOnCamera />}
      <p className="max-w-[44ch] text-[15px] text-ink-2">
        {kind === 'webcam'
          ? 'A webcam can show your heart rate only.'
          : 'You get your heart rate and, if the signal is clear enough, a predicted blood pressure.'}
      </p>
      <ul className="grid gap-1.5">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
      <button data-focus className={`${primaryButton} min-w-[220px]`} onClick={onStart}>
        Start
      </button>
      <p className="text-[15px] text-ink-2">Your video stays on this device and is never saved.</p>
    </>
  )
}
