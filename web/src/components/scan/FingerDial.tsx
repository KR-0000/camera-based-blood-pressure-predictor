import type { Hint } from '../../capture/scan'

// The round window stands for the lens: it shows what the camera is getting.
function lensColor(hint: Hint | null | undefined) {
  if (hint === 'finger-dark' || hint === 'too-dark') return 'bg-[#4a3b45]'
  return hint === 'too-bright' ? 'bg-[#e6cfc6]' : 'bg-[#e8ae98]'
}

/** A ring that fills while recording, around a picture of how well the lens is covered. */
export function FingerDial({ progress, hint }: { progress: number; hint: Hint | null | undefined }) {
  return (
    <div className="relative aspect-square w-[min(220px,28vh)] phone:w-[min(180px,24vh)]">
      <svg viewBox="0 0 120 120" aria-hidden="true" className="size-full -rotate-90 fill-none stroke-[6]">
        <circle cx="60" cy="60" r="52" className="stroke-line" />
        <circle
          cx="60"
          cy="60"
          r="52"
          pathLength="100"
          strokeDasharray={`${progress} 100`}
          className={`stroke-main transition-[stroke-dasharray] duration-300 [stroke-linecap:round] ${progress ? '' : 'opacity-0'}`}
        />
      </svg>
      <div className={`absolute inset-[14%] overflow-hidden rounded-full ${lensColor(hint)}`}>
        {hint === 'no-finger' && (
          <span className="absolute inset-0 bg-[#8593ab] [clip-path:polygon(55%_0,100%_0,100%_100%,30%_100%)]" />
        )}
      </div>
    </div>
  )
}
