import { useEffect, useRef, useState } from 'react'

const SECONDS = [0, 1, 2, 3, 4, 5]

/** Five seconds of pulse, drawn at the size it is shown so that the labels stay readable. */
export function SignalChart({ values, label }: { values: ArrayLike<number>; label: string }) {
  const svg = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ width: 600, height: 180 })

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width: Math.max(280, width), height: height || 180 })
    })
    observer.observe(svg.current!)
    return () => observer.disconnect()
  }, [])

  const { width, height } = size
  const points = Array.from(values)
  const low = Math.min(...points)
  const range = Math.max(...points) - low || 1
  const [top, bottom] = [10, height - 26]
  const x = (share: number) => 8 + share * (width - 16)
  const path = points
    .map((v, i) => `${i ? 'L' : 'M'}${x(i / (points.length - 1)).toFixed(1)} ${(bottom - ((v - low) / range) * (bottom - top)).toFixed(1)}`)
    .join('')

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className="h-[clamp(126px,calc(100vh-560px),300px)] w-full short:h-[126px] phone:h-[clamp(110px,18vh,170px)]"
    >
      {SECONDS.map((s) => (
        <g key={s}>
          <path d={`M${x(s / 5)} ${top}V${bottom}`} className="stroke-rule" />
          <text
            x={x(s / 5)}
            y={height - 6}
            textAnchor={s === 0 ? 'start' : s === 5 ? 'end' : 'middle'}
            className="fill-ink-2 text-[13px]"
          >
            {s} s
          </text>
        </g>
      ))}
      <path d={path} className="fill-none stroke-pulse stroke-[2.4] [stroke-linecap:round] [stroke-linejoin:round]" />
    </svg>
  )
}
