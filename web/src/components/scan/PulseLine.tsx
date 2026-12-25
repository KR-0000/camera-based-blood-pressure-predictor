/** The last few seconds of pulse while recording; a flat line until there is something to show. */
export function PulseLine({ values }: { values: ArrayLike<number> }) {
  const points = Array.from(values)
  const low = Math.min(...points)
  const range = Math.max(...points) - low || 1
  const path =
    points.length < 2
      ? 'M0 63H360'
      : points
          .map((v, i) => `${i ? 'L' : 'M'}${((i / (points.length - 1)) * 360).toFixed(1)} ${(72 - ((v - low) / range) * 60).toFixed(1)}`)
          .join('')

  return (
    <svg viewBox="0 0 360 80" preserveAspectRatio="none" aria-hidden="true" className="h-20 w-full phone:h-14 squat:h-10">
      <path
        d={path}
        className="fill-none stroke-pulse stroke-[2.4] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]"
      />
    </svg>
  )
}
