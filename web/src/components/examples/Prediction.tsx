import type { Pressure } from '../../signal/model'
import { closeness } from './closeness'

function Pair({ title, pressure, className }: { title: string; pressure: Pressure; className: string }) {
  return (
    <div className={`rounded-[10px] border p-2 ${className}`}>
      <h3 className="text-[16px] phone:text-[14px]">{title}</h3>
      <p className="text-[40px] leading-[1.2] tabular-nums phone:text-[30px]">
        <b className="font-semibold">{pressure.sbp}</b>
        <span className="mx-1.5 text-ink-2">/</span>
        <b className="font-semibold">{pressure.dbp}</b>{' '}
        <small className="text-[14px] text-ink-2 phone:block phone:leading-none">mmHg</small>
      </p>
    </div>
  )
}

export function Prediction({ predicted, actual }: { predicted: Pressure; actual: Pressure }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4 text-center">
        <Pair title="Predicted blood pressure" pressure={predicted} className="border-second bg-second" />
        <Pair title="Actual blood pressure" pressure={actual} className="border-line" />
      </div>
      <p className="mt-2 text-center leading-[1.35] font-semibold">{closeness(predicted, actual)}</p>
      <p className="mt-0.5 text-center text-[15px] text-ink-2">
        Top number: pressure when the heart beats. Bottom number: pressure between beats.
      </p>
    </>
  )
}

/** The signal travelling into the models while they run. */
export function Working({ signal }: { signal: ArrayLike<number> }) {
  const part = Array.from(signal).slice(0, 250)
  const low = Math.min(...part)
  const range = Math.max(...part) - low || 1
  const path = part.map((v, i) => `${i ? 'L' : 'M'}${((i / 249) * 130).toFixed(1)} ${(58 - ((v - low) / range) * 46).toFixed(1)}`)

  return (
    <div className="flex items-center justify-center gap-3">
      <svg viewBox="0 0 320 70" aria-hidden="true" className="w-[min(320px,55%)]">
        <path d="M6 35H300" className="stroke-line" />
        <g className="translate-x-[170px] motion-safe:animate-[feed_1.7s_linear]">
          <path d={path.join('')} className="fill-none stroke-pulse stroke-[2.4]" />
        </g>
      </svg>
      <span className="rounded-[10px] bg-second px-[18px] py-3.5 font-semibold">Machine learning models</span>
    </div>
  )
}
