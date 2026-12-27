import { useState } from 'react'
import { STEPS } from '../art/howSteps'
import { StepDrawing } from '../art/StepDrawing'
import { deskButton, primaryButton } from '../components/button'
import { Dialog } from '../components/Dialog'
import { column, Desk, Page } from '../components/Page'

/** The five steps as cards on the desk. A phone has no room for the names, so there they are numbers. */
function Steps({ at, onPick }: { at: number; onPick: (step: number) => void }) {
  return (
    <ol className="grid grid-cols-5 gap-3 compact:gap-2 phone:order-first phone:col-span-2 phone:mb-0.5">
      {STEPS.map((step, i) => (
        <li key={step.name}>
          <button
            type="button"
            aria-current={i === at ? 'step' : undefined}
            aria-label={step.name}
            onClick={() => onPick(i)}
            className={`flex h-full min-h-[68px] w-full items-center gap-3 rounded-[14px] px-4 py-2 text-left text-[17px] leading-[1.2] transition-colors compact:gap-2 compact:px-3 compact:text-[15.5px] phone:min-h-11 phone:justify-center phone:px-0 ${i === at ? 'bg-main font-semibold text-white' : 'bg-paper hover:bg-white'}`}
          >
            <span className={`text-[24px] font-semibold phone:text-[18px] ${i === at ? '' : 'text-main'}`}>{i + 1}</span>
            <span className="phone:hidden">{step.name}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}

const cell = 'border-b border-rule px-1.5 py-2'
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
  const [at, setAt] = useState(0)
  const [asking, setAsking] = useState(false)
  const step = STEPS[at]
  const last = at === STEPS.length - 1

  return (
    <Page>
      <div className={`${column} grid flex-1 grid-cols-[minmax(0,5fr)_minmax(0,8fr)] content-center gap-12 compact:gap-8 phone:flex phone:flex-col phone:items-stretch phone:gap-2`}>
        <div className="phone:pt-1">
          <h1 className="squat:sr-only">How it works</h1>
          <div aria-live="polite" className="mt-6 min-h-[248px] short:mt-3 phone:mt-1.5 phone:min-h-[108px]">
            <h2 className="text-[26px] phone:text-[19px]">
              {at + 1}. {step.name}
            </h2>
            <p className="mt-2 max-w-[42ch] text-[19px] leading-[1.5] text-ink-2 phone:mt-0.5 phone:max-w-none phone:text-[15px] phone:leading-[1.4]">
              {step.text}
            </p>
          </div>
        </div>
        {/* a sheet of paper on the wall */}
        <div className="my-4 rounded-[18px] bg-paper p-7 short:my-3 short:p-4 phone:mt-0 phone:mb-3 phone:flex phone:min-h-[170px] squat:min-h-[160px] phone:flex-1 phone:self-stretch phone:p-3">
          <div className="relative h-[clamp(230px,calc(100dvh-400px),440px)] w-full big:h-[clamp(230px,calc(80dvh-400px),480px)] phone:h-auto">
            <StepDrawing step={step} />
          </div>
        </div>
      </div>

      <Desk
        className="phone:pb-1"
        foot={
          <button
            type="button"
            className="min-h-11 text-[16px] text-main underline underline-offset-4 phone:text-[15px]"
            onClick={() => setAsking(true)}
          >
            How accurate is it?
          </button>
        }
      >
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-stretch gap-3 compact:gap-2 phone:grid-cols-2">
          <button
            type="button"
            className={`${deskButton} w-[104px] compact:w-[84px] phone:w-auto`}
            disabled={at === 0}
            onClick={() => setAt(at - 1)}
          >
            Back
          </button>
          <Steps at={at} onPick={setAt} />
          <button
            type="button"
            className={`${primaryButton} w-[132px] px-2! compact:w-[112px] phone:min-h-11 phone:w-auto`}
            onClick={() => setAt(last ? 0 : at + 1)}
          >
            {last ? 'Start again' : 'Next'}
          </button>
        </div>
      </Desk>
      {asking && <AccuracyDialog onClose={() => setAsking(false)} />}
    </Page>
  )
}
