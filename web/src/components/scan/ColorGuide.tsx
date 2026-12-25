// What the live picture should look like, beside the two ways it usually goes wrong.
const LOOKS: [string, string][] = [
  ['Good: bright red all over', 'radial-gradient(circle at 45% 45%, #ee4a30, #d63420)'],
  ['One side dark: slide a little', 'linear-gradient(90deg, #e03a24 25%, #1c0504 85%)'],
  ['Too dark: move closer to the light', 'radial-gradient(circle, #4a0f0b, #1c0504)'],
]

export function ColorGuide() {
  return (
    <ul aria-label="Colors to look for" className="grid w-full max-w-[400px] grid-cols-3 gap-3 text-[13px] leading-[1.25] text-ink-2">
      {LOOKS.map(([label, background], i) => (
        <li key={label} className={`flex flex-col items-center gap-1 ${i ? '' : 'font-semibold text-ink'}`}>
          <span className={`size-9 rounded-full ${i ? '' : 'outline-[3px] outline-offset-2 outline-main'}`} style={{ background }} />
          {label}
        </li>
      ))}
    </ul>
  )
}
