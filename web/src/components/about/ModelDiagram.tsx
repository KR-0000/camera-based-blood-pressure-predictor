import data from './data.json'
import { curvature, filtered, linePath, slope } from './example'

const box = 'rounded-[10px] border border-line px-3.5 py-3'
const name = 'block text-[16px] leading-snug font-semibold text-ink phone:text-[15px]'
const detail = 'block text-[15px] leading-snug phone:text-[14px]'

const [resnetShare, cnnShare] = data.weights.map((weight) => `${Math.round(weight * 100)}%`)
const NETWORKS = [
  {
    title: 'Residual network (ResNet)',
    about: '61,042 parameters. Shortcuts between layers help it train deeper.',
    share: resnetShare,
  },
  { title: 'Short CNN', about: '13,378 parameters. Three layers, looks at simpler shapes.', share: cnnShare },
]

/** The three real input lines of the example recording, drawn small. */
function InputDrawing() {
  return (
    <svg viewBox="0 0 160 96" preserveAspectRatio="none" aria-hidden="true" className="mt-2 block h-24 w-full">
      {[filtered, slope, curvature].map((values, row) => {
        const low = Math.min(...values)
        const range = Math.max(...values) - low
        return (
          <path
            key={row}
            d={linePath(values, (share) => 2 + share * 156, (v) => row * 32 + 28 - ((v - low) / range) * 24)}
            className={`fill-none stroke-[1.5] [vector-effect:non-scaling-stroke] ${row ? 'stroke-main' : 'stroke-pulse'}`}
          />
        )
      })}
    </svg>
  )
}

/** A line pointing right on a computer and down on a phone. */
function Arrow({ label }: { label?: string }) {
  return (
    <span className="flex w-16 flex-none flex-col items-center phone:w-auto phone:flex-row phone:justify-center phone:gap-2">
      {label && <span className="text-[16px] font-semibold text-ink">{label}</span>}
      <svg viewBox="0 0 40 12" aria-hidden="true" className="h-3 w-10 flex-none fill-none stroke-ink-2 stroke-[1.5] phone:my-3.5 phone:rotate-90">
        <path d="M2 6H37M32 2l5 4-5 4" />
      </svg>
    </span>
  )
}

/** The inputs go through both networks, and their answers are mixed into one. */
export function ModelDiagram() {
  return (
    <div className="mt-5 flex items-center gap-1 phone:flex-col phone:items-stretch phone:gap-0">
      <div className={`${box} w-[190px] flex-none phone:w-auto`}>
        <span className={name}>Filtered pulse, slope, curvature</span>
        <InputDrawing />
      </div>
      <Arrow />
      <ul className="flex flex-1 flex-col gap-3 phone:grid phone:grid-cols-2 phone:gap-2.5">
        {NETWORKS.map(({ title, about, share }) => (
          <li key={title} className="flex items-center gap-1 phone:flex-col phone:items-stretch phone:gap-0">
            <div className={`${box} flex-1 phone:px-2.5`}>
              <span className={name}>{title}</span>
              <span className={detail}>{about}</span>
            </div>
            <Arrow label={share} />
          </li>
        ))}
      </ul>
      <div className={`${box} w-[150px] flex-none bg-second text-center phone:w-auto`}>
        <span className={name}>Blood pressure</span>
        <span className={detail}>Systolic / diastolic</span>
      </div>
    </div>
  )
}
