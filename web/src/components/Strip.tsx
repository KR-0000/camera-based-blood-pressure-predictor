/* Record, Clean, Predict: the three steps with a small drawing each, under the home page. */

/** One camera pulse: quick rounded rise, slower fall with a small shoulder. */
function pulseAt(phase: number) {
  const x = phase - Math.floor(phase)
  return [x - 1, x, x + 1].reduce(
    (sum, d) =>
      sum + Math.exp(-(((d - 0.24) / (d < 0.24 ? 0.085 : 0.17)) ** 2)) + 0.3 * Math.exp(-(((d - 0.58) / 0.12) ** 2)),
    0,
  )
}

function wave(from: number, to: number, middle: number, height: number, beat: number) {
  let d = ''
  for (let x = from; x <= to; x += 2)
    d += `${d ? 'L' : 'M'}${x} ${(middle - height * (pulseAt((x - from) / beat) - 0.4)).toFixed(1)}`
  return d
}

function Face({ x, y }: { x: number; y: number }) {
  return (
    <>
      <circle cx={x} cy={y} r="10" fill="#b97c56" />
      <path fill="#2a1a1e" d={`M${x - 10} ${y - 1}c0-15 20-15 20 0-5-1-8-3-10-6-2 3-5 5-10 6z`} />
      <circle cx={x - 3.5} cy={y + 2} r="1.2" fill="#241719" />
      <circle cx={x + 3.5} cy={y + 2} r="1.2" fill="#241719" />
      <path d={`M${x - 3} ${y + 5.5}q3 2.5 6 0`} fill="none" stroke="#8a3330" strokeWidth="1.4" />
    </>
  )
}

const RECORD = (
  <>
    {/* a fingertip on the back of a phone, a face in a phone, and a saved card with a person and a pulse */}
    <rect x="4" y="6" width="38" height="64" rx="8" fill="#2d3f63" />
    <circle cx="17" cy="20" r="6" className="fill-ink" stroke="#9db4e8" strokeWidth="1.5" />
    <path d="M20 24L40 58" stroke="#c3906f" strokeWidth="15" />
    <path d="M20.5 25L24 31" stroke="#e4c3ae" strokeWidth="8" />
    <rect x="58" y="6" width="38" height="64" rx="8" className="fill-white stroke-ink-2 stroke-2" />
    <Face x={77} y={32} />
    <path d="M65 60c1-18 23-18 24 0z" className="fill-main" />
    <rect x="117" y="10" width="34" height="52" rx="4" className="fill-white stroke-ink-2 stroke-[1.4]" />
    <rect x="112" y="15" width="34" height="55" rx="4" className="fill-white stroke-ink-2 stroke-[1.4]" />
    <circle cx="129" cy="29" r="7" fill="#8593ab" />
    <path d="M118 50c1-15 21-15 22 0z" fill="#8593ab" />
    <path d="M117 61h7l3-6 4 10 3-4h8" fill="none" className="stroke-pulse stroke-[1.8]" />
  </>
)

const CLEAN = (
  <g fill="none">
    <path
      d="M28 18l5-6 4 9 4-13 5 14 4-6 5 3 4-14 5 19 4-9 5 5 4-12 5 14 4-7 5 4 4-11 5 13 4-6 5 3 4-8 5 10 4-4 6 1"
      className="stroke-ink-2 stroke-[1.3] opacity-55"
    />
    <path d="M78 30v9m-4-4 4 4 4-4" className="stroke-ink-2 stroke-[1.6] opacity-60" />
    <path d={wave(28, 128, 62, 18, 44)} className="stroke-pulse stroke-[2.4]" />
  </g>
)

const PREDICT = (
  <>
    <path d={wave(16, 66, 44, 17, 30)} fill="none" className="stroke-pulse stroke-[2.4]" />
    <path d="M73 39h11m-4-4 4 4-4 4" fill="none" className="stroke-ink-2 stroke-[1.6] opacity-60" />
    <rect x="90" y="24" width="56" height="30" rx="7" className="fill-white stroke-ink-2 stroke-[1.4]" />
    <text x="118" y="44" textAnchor="middle" className="fill-ink text-[14px] font-semibold">
      118/74
    </text>
  </>
)

const STEPS = [
  { title: '1. Record', text: "Use your finger, your face, or a fictional person's recording.", drawing: RECORD },
  { title: '2. Clean', text: 'Noise from light and movement is removed.', drawing: CLEAN },
  { title: '3. Predict', text: 'Machine learning models predict your blood pressure.', drawing: PREDICT },
]

export function Strip({ className = '' }: { className?: string }) {
  return (
    <ol
      aria-label="How it works, in three steps"
      className={`grid flex-none grid-cols-3 gap-9 border-t border-line py-3 medium:gap-4 short:py-1.5 ${className}`}
    >
      {STEPS.map(({ title, text, drawing }) => (
        <li key={title} className="flex items-center gap-4 medium:gap-2.5">
          <svg
            viewBox="0 0 156 76"
            aria-hidden="true"
            className="h-[76px] w-[156px] flex-none [stroke-linecap:round] [stroke-linejoin:round] medium:h-[54px] medium:w-[110px] short:h-[58px] short:w-[119px]"
          >
            {drawing}
          </svg>
          <div>
            <h2 className="text-[17px]">{title}</h2>
            <p className="text-[15px] leading-[1.35] text-ink-2 medium:text-[14px] short:text-[14px]">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
