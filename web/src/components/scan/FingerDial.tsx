interface Props {
  video: React.Ref<HTMLVideoElement>
  hidden: boolean
  progress: number // 0 to 100
}

/** A ring that fills while recording, around the live picture, so it is clear which lens to cover. */
export function FingerDial({ video, hidden, progress }: Props) {
  return (
    <div className={`relative aspect-square w-[min(220px,21vh)] phone:w-[min(180px,24vh)] squat:w-[116px] ${hidden ? 'hidden' : ''}`}>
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
      <video
        ref={video}
        aria-label="Your camera"
        className="absolute inset-[14%] size-[72%] rounded-full bg-line object-cover"
        muted
        playsInline
      />
    </div>
  )
}
