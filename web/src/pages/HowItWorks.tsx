import { useState } from 'react'
import { STEPS } from '../art/howSteps'
import { StepDrawing } from '../art/StepDrawing'
import { primaryButton, secondaryButton } from '../components/button'
import { Dialog } from '../components/Dialog'
import { Page } from '../components/Page'
import { Strip } from '../components/Strip'
import { usePhone } from '../useMediaQuery'

/* phones have no room for the five names, so the buttons become dots */
function Timeline({ at, onPick }: { at: number; onPick: (step: number) => void }) {
  return (
    <ol className="mt-[18px] grid grid-cols-5 phone:mt-1 phone:flex phone:justify-center phone:gap-0.5 squat:mt-0">
      {STEPS.map((step, i) => (
        <li
          key={step.name}
          className="relative before:absolute before:top-[18px] before:right-[calc(50%+24px)] before:h-0.5 before:w-[calc(100%-48px)] before:bg-line first:before:hidden phone:before:hidden"
        >
          <button
            type="button"
            aria-current={i === at ? 'step' : undefined}
            aria-label={step.name}
            onClick={() => onPick(i)}
            className="group flex w-full flex-col items-center gap-1.5 px-1 text-[16px] leading-tight text-ink-2 aria-[current=step]:font-semibold aria-[current=step]:text-ink phone:h-8 phone:w-10 phone:justify-center phone:px-0"
          >
            <i
              className={`flex size-9 items-center justify-center rounded-[10px] border font-semibold not-italic group-aria-[current=step]:border-main group-aria-[current=step]:bg-main group-aria-[current=step]:text-white phone:size-3 phone:rounded-full phone:text-[0px] ${i < at ? 'border-line bg-second' : 'border-line bg-white'}`}
            >
              {i + 1}
            </i>
            <span className="phone:hidden">{step.name}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}

const cell = 'border-b border-line px-1.5 py-2'
const rows = [
  ["This site's prediction", '11', '6'],
  ['Guessing the same typical value for everyone', '18', '9'],
]

function AccuracyDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog label="How accurate is it?" onClose={onClose} className="w-[520px]">
      <h2 className="mb-3 text-[22px]">How accurate is it?</h2>
      <table className="w-full border-collapse text-left text-[16px]">
        <thead>
          <tr>
            <th className={cell}>Average error, mmHg</th>
            <th className={`${cell} text-center`}>Top</th>
            <th className={`${cell} text-center`}>Bottom</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, top, bottom]) => (
            <tr key={name}>
              <th className={`${cell} font-normal`}>{name}</th>
              <td className={`${cell} text-center text-[22px] font-semibold`}>{top}</td>
              <td className={`${cell} text-center text-[22px] font-semibold`}>{bottom}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[16px] text-ink-2">
        Tested on 75,601 five-second pieces of hospital recordings. The recordings came from finger sensors, not cameras,
        so camera predictions are less certain.
      </p>
    </Dialog>
  )
}

export default function HowItWorks() {
  const phone = usePhone()
  /* -1 is the overview: the three drawings that phones see first */
  const [chosen, setChosen] = useState(-1)
  const [asking, setAsking] = useState(false)
  const at = phone ? chosen : Math.max(0, chosen)
  const step = STEPS[at]
  const last = at === STEPS.length - 1

  return (
    <Page className="pt-[22px] pb-[18px] phone:pt-2.5 phone:pb-3">
      <h1 className="text-center phone:text-[22px] squat:sr-only">How it works</h1>
      <Timeline at={at} onPick={setChosen} />
      <div className="mt-4 flex items-center justify-center gap-3.5 phone:mt-0.5 phone:justify-between">
        <button
          type="button"
          className={`${secondaryButton} w-[150px] phone:min-h-11 phone:w-[118px] phone:px-2`}
          disabled={at < 0 || (at === 0 && !phone)}
          onClick={() => setChosen(at - 1)}
        >
          Back
        </button>
        <p className="hidden font-semibold whitespace-nowrap phone:block squat:text-[15px]">
          {step ? `Step ${at + 1} of ${STEPS.length}` : 'Overview'}
        </p>
        <button
          type="button"
          className={`${primaryButton} w-[150px] phone:min-h-11 phone:w-[118px] phone:px-2`}
          onClick={() => setChosen(last ? 0 : at + 1)}
        >
          {last ? 'Start again' : 'Next'}
        </button>
      </div>

      {step ? (
        <section className="mt-[18px] grid grid-cols-[minmax(0,4fr)_minmax(0,7fr)] items-center gap-8 rounded-xl bg-white px-7 py-[26px] phone:mt-2.5 phone:flex phone:flex-1 phone:flex-col phone:items-stretch phone:gap-2 phone:p-3.5 squat:px-3 squat:py-2.5">
          <div aria-live="polite">
            <h2 className="text-2xl phone:text-[19px]">
              {at + 1}. {step.name}
            </h2>
            <p className="mt-2.5 text-ink-2 phone:mt-1 phone:text-[15px] phone:leading-[1.4]">{step.text}</p>
          </div>
          <div className="relative h-[clamp(210px,calc(100dvh-450px),360px)] big:h-[clamp(210px,calc(80dvh-450px),360px)] phone:h-auto phone:min-h-[170px] phone:flex-1">
            <StepDrawing step={step} />
          </div>
        </section>
      ) : (
        <div className="mt-3.5 flex-1">
          <Strip className="phone:grid-cols-1 phone:gap-7 phone:border-0" />
        </div>
      )}

      {/* one place on every step: under a card of constant height, so it never moves */}
      <button
        type="button"
        className="mt-2 min-h-10 self-center text-[16px] text-main underline underline-offset-4 phone:mt-1 phone:min-h-8 phone:text-[15px]"
        onClick={() => setAsking(true)}
      >
        How accurate is it?
      </button>
      {asking && <AccuracyDialog onClose={() => setAsking(false)} />}
    </Page>
  )
}
