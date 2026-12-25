const PARTS = [
  { key: 'train', name: 'Training', fill: 'bg-main' },
  { key: 'validation', name: 'Validation', fill: 'bg-[#7ea3cb]' },
  { key: 'test', name: 'Test', fill: 'bg-[#b9cde0]' },
] as const

/** One bar cut into the three groups, each named underneath. */
export function SplitBar({ splits }: { splits: Record<(typeof PARTS)[number]['key'], number> }) {
  const total = splits.train + splits.validation + splits.test
  return (
    <>
      <div aria-hidden="true" className="mt-4 flex gap-0.5 overflow-hidden rounded">
        {PARTS.map(({ key, fill }) => (
          <span key={key} className={`h-6 ${fill}`} style={{ flex: splits[key] }} />
        ))}
      </div>
      {/* on a phone the two small parts are too narrow for their names, so these gather at the right */}
      <ul className="mt-1.5 flex gap-0.5 text-[15px] leading-snug phone:gap-4 phone:text-[14px]">
        {PARTS.map(({ key, name }) => (
          <li
            key={key}
            style={{ flex: splits[key] }}
            className={`min-w-0 ${key === 'train' ? 'phone:flex-1!' : 'phone:flex-none! phone:text-right'}`}
          >
            <span className="block font-semibold text-ink">{name}</span>
            <span className="block">{splits[key].toLocaleString('en-US')}</span>
            <span className="block">{Math.round((100 * splits[key]) / total)}%</span>
          </li>
        ))}
      </ul>
    </>
  )
}
