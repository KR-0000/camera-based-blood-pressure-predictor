import { FaceInCircle } from '../../art/FaceInCircle'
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
    <div className="flex items-center justify-center gap-16 text-left compact:gap-10 phone:flex-col phone:gap-2.5 phone:text-center">
      {kind === 'finger' && <FingerOnCamera />}
      {kind === 'face' && <FaceInCircle />}
      <div className="flex max-w-[500px] flex-col items-start gap-4 phone:items-center phone:gap-2.5">
        <h1 className="text-[38px] phone:text-[23px]">Try it with your {kind === 'face' ? 'face' : 'finger'}</h1>
        <p className="max-w-[44ch] text-ink-2 phone:text-[15px]">
          {kind === 'webcam'
            ? 'A webcam can show your heart rate only.'
            : 'You get your heart rate and, if the signal is clear enough, a predicted blood pressure.'}
        </p>
        <ol className="grid gap-2.5 text-[19px] leading-[1.4] phone:gap-1.5 phone:text-left phone:text-[16px]">
          {steps.map((step, i) => (
            <li key={step} className="grid grid-cols-[1.4em_1fr]">
              <b className="font-semibold text-main">{i + 1}</b>
              {step}
            </li>
          ))}
        </ol>
        <button data-focus className={`${primaryButton} mt-1 min-w-[220px]`} onClick={onStart}>
          Start
        </button>
        <p className="text-[15px] text-ink-2">Your video stays on this device and is never saved.</p>
      </div>
    </div>
  )
}
