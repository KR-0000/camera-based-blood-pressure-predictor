import { curvature, filtered, inputSize, original, slope } from './example'
import { TraceChart } from './TraceChart'

const STEPS = [
  {
    title: 'Original',
    about: 'The light sensor’s reading. The whole line drifts down, which often comes from breathing or movement.',
    values: original,
    tone: 'pulse',
  },
  {
    title: 'Filtered',
    about:
      'A band-pass filter keeps changes between 0.5 and 8 times a second. This removes most of the slow drift and fast noise, and the heartbeats stay. Missing readings are filled with a straight line first.',
    values: filtered,
    tone: 'pulse',
  },
  { title: 'Slope', about: 'How fast the signal rises and falls (first derivative).', values: slope, tone: 'main' },
  { title: 'Curvature', about: 'How sharply it bends (second derivative).', values: curvature, tone: 'main' },
] as const

/** The same recording after each step, every chart on the same time axis. */
export function StepsFigure() {
  return (
    <>
      <ol>
        {STEPS.map(({ title, about, values, tone }, i) => (
          <li
            key={title}
            className="grid grid-cols-[230px_minmax(0,1fr)] items-center gap-5 border-t border-rule py-3 first:border-0 first:pt-0 phone:grid-cols-1 phone:gap-1"
          >
            <div>
              <h4 className="text-[17px] font-semibold text-ink phone:text-[16px]">
                {i + 1}. {title}
              </h4>
              <p className="text-[15px] leading-snug phone:text-[14px]">{about}</p>
            </div>
            <TraceChart
              values={values}
              tone={tone}
              time={i === STEPS.length - 1}
              className={i === STEPS.length - 1 ? 'h-[126px]' : 'h-[110px]'}
              label={`${title} signal over 5 seconds`}
            />
          </li>
        ))}
      </ol>
      <p className="mt-1 text-ink">The models receive the last three together: {inputSize}.</p>
    </>
  )
}
