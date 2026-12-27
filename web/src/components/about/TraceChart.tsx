import { linePath } from './example'
import { useSize } from './useSize'

const SECONDS = [0, 1, 2, 3, 4, 5]
const STROKES = { pulse: 'stroke-pulse', main: 'stroke-main' }

interface Props {
  values: ArrayLike<number>
  label: string
  tone: keyof typeof STROKES
  /** y gridlines with their numbers; the first and last are the edges of the chart */
  ticks?: number[]
  /** sample numbers to mark with a dot */
  dots?: number[]
  /** write the seconds underneath */
  time?: boolean
  /** room at the left for y numbers; charts stacked together need the same */
  gutter?: number
  className?: string
}

/** Five seconds of one signal. Charts of equal width and gutter line up in time. */
export function TraceChart({ values, label, tone, ticks, dots = [], time, gutter = 0, className = 'h-[110px]' }: Props) {
  const [svg, { width, height }] = useSize<SVGSVGElement>(600, 110)
  const low = ticks ? ticks[0] : Math.min(...Array.from(values))
  const high = ticks ? ticks[ticks.length - 1] : Math.max(...Array.from(values))
  const [top, bottom] = [8, height - (time ? 24 : 8)]
  const x = (share: number) => gutter + 6 + share * (width - gutter - 12)
  const y = (value: number) => bottom - ((value - low) / (high - low || 1)) * (bottom - top)

  return (
    <svg ref={svg} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className={`block w-full ${className}`}>
      {SECONDS.map((s) => (
        <g key={s}>
          <path d={`M${x(s / 5)} ${top}V${bottom}`} className="stroke-rule" />
          {time && (
            <text
              x={x(s / 5)}
              y={height - 6}
              textAnchor={s === 0 ? 'start' : s === 5 ? 'end' : 'middle'}
              className="fill-ink-2 text-[14px] phone:text-[13px]"
            >
              {s} s
            </text>
          )}
        </g>
      ))}
      {ticks?.map((tick) => (
        <g key={tick}>
          <path d={`M${x(0)} ${y(tick)}H${x(1)}`} className="stroke-rule" />
          <text x={gutter - 2} y={y(tick) + 5} textAnchor="end" className="fill-ink-2 text-[14px] phone:text-[13px]">
            {tick}
          </text>
        </g>
      ))}
      <path
        d={linePath(values, x, y)}
        className={`fill-none stroke-2 [stroke-rulecap:round] [stroke-rulejoin:round] ${STROKES[tone]}`}
      />
      {dots.map((i) => (
        <circle key={i} cx={x(i / (values.length - 1))} cy={y(values[i])} r="4.5" className="fill-main stroke-paper stroke-2" />
      ))}
    </svg>
  )
}
