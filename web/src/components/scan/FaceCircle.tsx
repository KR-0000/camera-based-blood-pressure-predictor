import { useId, useState } from 'react'
import { OUTLINE, type ScanUpdate } from '../../capture/scan'

interface Props {
  video: React.Ref<HTMLVideoElement>
  hidden: boolean
  lit: boolean // recording: everything outside the circle turns plain white
  progress: number // 0 to 100
  face: ScanUpdate['face'] | undefined
}

const BOX = { width: 1.2, height: 1.5 } // around the face, in face widths

/** The visitor's own mirrored camera picture with the circle their face goes in. */
export function FaceCircle({ video, hidden, lit, progress, face }: Props) {
  const [frame, setFrame] = useState({ width: 640, height: 480 })
  const mask = useId()

  const { width, height } = frame
  const shownWidth = Math.min(width, (height * 340) / 260) // trim the sides of a very wide picture
  // A share of the height, as the engine measures it. An upright phone picture is too narrow for that.
  const radius = Math.min(OUTLINE.radius * height, 0.47 * shownWidth)
  const circle = { cx: shownWidth / 2, cy: height / 2, r: radius }

  const measure = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const { videoWidth, videoHeight } = e.currentTarget
    if (videoWidth) setFrame({ width: videoWidth, height: videoHeight })
  }

  return (
    // clipped a little all around, or the video shows through there as a hairline on the white page
    <div
      className={`relative mx-auto max-w-full overflow-hidden [--tall:38dvh] [clip-path:inset(2px)] phone:[--tall:43dvh] ${lit ? 'bg-white' : 'bg-second'} ${hidden ? 'hidden' : ''}`}
      style={{ aspectRatio: `${shownWidth} / ${height}`, width: `calc(var(--tall) * ${shownWidth / height})` }}
    >
      <video
        ref={video}
        onLoadedMetadata={measure}
        onResize={measure}
        aria-label="Your camera"
        className="absolute top-0 left-1/2 h-full max-w-none -translate-x-1/2 -scale-x-100"
        muted
        playsInline
      />
      <svg viewBox={`0 0 ${shownWidth} ${height}`} aria-hidden="true" className="absolute inset-0 size-full">
        <mask id={mask}>
          <rect width={shownWidth} height={height} fill="#fff" />
          <circle {...circle} fill="#000" />
        </mask>
        {/* one pixel past each edge, so that no line of video shows through */}
        <rect
          x="-2"
          y="-2"
          width={shownWidth + 4}
          height={height + 4}
          mask={`url(#${mask})`}
          fill="#fff"
          fillOpacity={lit ? 1 : 0.86}
        />
        {/* where the face is detected; the short glide hides the jitter from frame to frame */}
        {face && (
          <rect
            x={(-BOX.width / 2) * face.width * height}
            y={(-BOX.height / 2) * face.width * height}
            width={BOX.width * face.width * height}
            height={BOX.height * face.width * height}
            rx={height / 30}
            fill="none"
            strokeWidth={height / 140}
            className="stroke-white transition-transform duration-150 ease-out [filter:drop-shadow(0_0_2px_rgb(51_38_58/0.7))]"
            style={{ transform: `translate(${shownWidth / 2 - face.x * height}px, ${(face.y + 0.5) * height}px)` }}
          />
        )}
        <circle {...circle} fill="none" className="stroke-main" strokeWidth={height / 90} />
        <circle
          {...circle}
          fill="none"
          pathLength="100"
          strokeDasharray={`${progress} 100`}
          strokeWidth={height / 42}
          transform={`rotate(-90 ${circle.cx} ${circle.cy})`}
          className={`stroke-main transition-[stroke-dasharray] duration-300 [stroke-linecap:round] ${progress ? '' : 'opacity-0'}`}
        />
      </svg>
    </div>
  )
}
