interface Bar {
  label: string
  value: number
  /** drawn in the main blue; the others are the quiet comparison */
  strong?: boolean
}

/** Horizontal bars as a real list, each with its label above and its number at the end. */
export function Bars({ bars, max, format }: { bars: Bar[]; max: number; format: (value: number) => string }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {bars.map(({ label, value, strong }) => (
        <li key={label}>
          <span className={`block text-[15px] leading-snug phone:text-[14px] ${strong ? 'font-semibold text-ink' : ''}`}>
            {label}
          </span>
          <span className="mt-1 flex items-center gap-2">
            <span aria-hidden="true" className="h-3.5 flex-1">
              <span
                className={`block h-full min-w-[3px] rounded-r ${strong ? 'bg-main' : 'bg-[#b9cde0]'}`}
                style={{ width: `${(value / max) * 100}%` }}
              />
            </span>
            <span className="w-[3.2em] flex-none text-right text-[15px] text-ink tabular-nums phone:text-[14px]">
              {format(value)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}
