import { useSize } from './useSize'

const PERCENTS = [0, 10, 20, 30, 40] // the same for both histograms, so they can be compared

/** The share of pieces in each step of 10 mmHg. */
export function Histogram({ title, edges, counts }: { title: string; edges: number[]; counts: number[] }) {
  const [svg, { width, height }] = useSize<SVGSVGElement>(400, 210)
  const total = counts.reduce((sum, count) => sum + count, 0)
  const shares = counts.map((count) => (100 * count) / total)
  const [left, top, bottom] = [40, 8, height - 42]
  const step = (width - left - 14) / counts.length
  const y = (percent: number) => bottom - (percent / 40) * (bottom - top)
  const label = `${title} pressure. ${shares
    .map((share, i) => `${edges[i]} to ${edges[i + 1]} mmHg: ${share.toFixed(1)}%`)
    .join(', ')}.`

  return (
    <figure>
      <figcaption className="text-[16px] font-semibold text-ink phone:text-[15px]">{title}</figcaption>
      <svg
        ref={svg}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
        className="mt-1 block h-[210px] w-full fill-ink-2 text-[14px] phone:h-[190px] phone:text-[13px]"
      >
        {PERCENTS.map((percent) => (
          <g key={percent}>
            <path d={`M${left} ${y(percent)}H${width - 14}`} className="stroke-rule" />
            <text x={left - 6} y={y(percent) + 5} textAnchor="end">
              {percent}%
            </text>
          </g>
        ))}
        {shares.map((share, i) => (
          <rect
            key={edges[i]}
            x={left + i * step + 1}
            y={y(share)}
            width={step - 2}
            height={bottom - y(share)}
            rx="2"
            className="fill-main"
          />
        ))}
        {edges.map(
          (edge, i) =>
            edge % 20 === 0 && (
              <text key={edge} x={left + i * step} y={bottom + 18} textAnchor="middle">
                {edge}
              </text>
            ),
        )}
        <text x={left + (width - left - 14) / 2} y={height - 4} textAnchor="middle">
          mmHg
        </text>
      </svg>
    </figure>
  )
}
