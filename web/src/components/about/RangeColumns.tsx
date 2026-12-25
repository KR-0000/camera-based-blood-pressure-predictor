import data from './data.json'

const { cuts, groups } = data.systolicRanges
const names = [
  `${cuts[0]} or lower`,
  ...cuts.slice(1).map((cut, i) => `${cuts[i] + 1} to ${cut}`),
  `above ${cuts[cuts.length - 1]}`,
]
const tallest = Math.max(...groups.map((group) => group.error))

/** Average systolic error for each range of the real pressure. */
export function RangeColumns() {
  return (
    <figure className="mt-5">
      <figcaption className="text-[16px] font-semibold text-ink phone:text-[15px]">
        Average systolic error in mmHg, by real systolic pressure
      </figcaption>
      <ul className="mt-2 grid grid-cols-5 gap-2 text-center text-[15px] leading-snug phone:gap-1 phone:text-[13px]">
        {groups.map(({ error, windows }, i) => (
          <li key={names[i]} className="flex flex-col">
            <span className="flex h-44 flex-col items-center justify-end border-b border-line">
              <span className="font-semibold text-ink">{error.toFixed(1)}</span>
              <span
                aria-hidden="true"
                className="mt-1 w-full max-w-16 rounded-t bg-main phone:max-w-9"
                style={{ height: `${(error / tallest) * 140}px` }}
              />
            </span>
            <span className="mt-1.5 text-ink">{names[i]}</span>
            <span>
              {windows.toLocaleString('en-US')} <span className="block">pieces</span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  )
}
