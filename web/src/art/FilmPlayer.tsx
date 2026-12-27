import { useEffect, useRef, useState } from 'react'
import { primaryButton, secondaryButton } from '../components/button'
import { useReducedMotion } from '../useMediaQuery'
import { ENDING_TIME, FILM_HEIGHT, FILM_SECONDS, FILM_WIDTH, filmFrame, POSTER_TIME } from './film'
import { useRecording } from './recording'
import { useFrames } from './useAnimation'

const BOX = `0 0 ${FILM_WIDTH} ${FILM_HEIGHT}`
const LABEL =
  'Short animation: a person picks up their phone, opens the app and covers the camera with a fingertip. The pulse is cleaned, prepared and read by machine learning models, which predict an example blood pressure of 118 over 74.'
const control = 'min-h-10 min-w-10 rounded-lg px-2 text-[15px] text-ink-2 hover:bg-second'
const clock = (seconds: number) => `0:${String(Math.floor(seconds)).padStart(2, '0')}`

/** Shown for a moment after a click: play or pause, with one heartbeat running through it. */
function PlayMark({ playing }: { playing: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
      <svg viewBox="0 0 400 120" className="mark-line col-start-1 row-start-1 w-[46%] overflow-visible">
        <path
          d="M0 60H92C104 60 108 44 118 44S132 60 142 60H156L176 6L204 114L224 46L236 60H268C282 60 288 40 302 40S320 60 332 60H400"
          pathLength="100"
          fill="none"
          stroke="var(--color-pulse)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="mark col-start-1 row-start-1 grid size-[88px] place-items-center rounded-[24px] border-4 border-white bg-main text-white shadow-[0_6px_20px_rgb(0_0_0/0.18)] phone:size-16 phone:rounded-[18px]">
        <svg viewBox="0 0 24 24" className="size-11 phone:size-8">
          {playing ? (
            <path d="M8 5.500v13l10.500-6.500z" fill="currentColor" stroke="currentColor" strokeWidth="1.500" strokeLinejoin="round" />
          ) : (
            <path d="M8.500 6v12M15.500 6v12" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          )}
        </svg>
      </span>
    </div>
  )
}

export function FilmPlayer({ onTryFinger, onExamples }: { onTryFinger: () => void; onExamples: () => void }) {
  const still = useReducedMotion()
  const recording = useRecording()
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [mark, setMark] = useState<{ id: number; playing: boolean } | null>(null)
  const player = useRef<HTMLDivElement>(null)

  const playFrom = (from: number) => {
    setTime(from >= FILM_SECONDS ? 0 : from)
    setStarted(true)
    setPlaying(true)
  }
  const toggle = () => {
    setMark((last) => ({ id: (last?.id ?? 0) + 1, playing: !playing }))
    if (playing) setPlaying(false)
    else playFrom(time)
  }
  // by a timer, not the end of the animation, which people who asked for less motion never get
  useEffect(() => {
    if (!mark) return
    const timer = setTimeout(() => setMark(null), 900)
    return () => clearTimeout(timer)
  }, [mark])
  useEffect(() => {
    if (!still) playFrom(0)
  }, [])
  useFrames(playing, (seconds) => {
    setTime((t) => Math.min(FILM_SECONDS, t + seconds))
  })
  useEffect(() => {
    if (time >= FILM_SECONDS) setPlaying(false)
  }, [time])

  const icon = playing ? <path d="M8 5v14M16 5v14" strokeWidth="3" /> : <path d="M7 4v16l13-8z" fill="currentColor" />
  return (
    <div ref={player} className="bg-white">
      <div className="relative overflow-hidden rounded-t-[10px] bg-second">
        <svg
          className="pointer-events-none block aspect-video w-full font-sans"
          viewBox={BOX}
          role="img"
          aria-label={LABEL}
          dangerouslySetInnerHTML={{ __html: filmFrame(started ? time : POSTER_TIME, recording) }}
        />
        {/* Over the picture, not on it: the picture is redrawn every frame, which would lose half the clicks.
            The Pause button below does the same for a keyboard. */}
        <div className="absolute inset-0 cursor-pointer" onClick={toggle} />
        {mark && <PlayMark key={mark.id} playing={mark.playing} />}
        {!started && (
          <button
            type="button"
            aria-label="Play the animation"
            className="absolute top-3/4 left-[74%] flex h-14 w-[76px] -translate-1/2 items-center justify-center rounded-xl bg-main text-white"
            onClick={() => playFrom(0)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 fill-current">
              <path d="M7 4v16l13-8z" />
            </svg>
          </button>
        )}
        {started && time >= ENDING_TIME && (
          <div className="absolute top-[60%] right-[4%] left-[56%] flex flex-col gap-2.5 phone:static phone:p-2.5">
            <button type="button" className={primaryButton} onClick={onExamples}>
              See real examples
            </button>
            <button type="button" className={secondaryButton} onClick={onTryFinger}>
              Try it with your finger
            </button>
          </div>
        )}
      </div>
      <div className="flex items-center gap-1.5 rounded-b-[10px] border border-t-0 border-line px-2 py-1">
        <button type="button" className={control} aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="mx-auto size-5 fill-none stroke-current stroke-[1.7]">
            {icon}
          </svg>
        </button>
        <input
          type="range"
          min={0}
          max={FILM_SECONDS}
          step={0.05}
          value={time}
          aria-label="Time in the animation"
          className="min-w-10 flex-1 accent-main"
          onChange={(e) => {
            setPlaying(false)
            setStarted(true)
            setTime(Number(e.target.value))
          }}
        />
        <output className="text-sm whitespace-nowrap text-ink-2 tabular-nums phone:hidden">
          {clock(time)} / {clock(FILM_SECONDS)}
        </output>
        <button type="button" className={control} onClick={() => playFrom(0)}>
          Replay
        </button>
        <button
          type="button"
          className={control}
          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : player.current!.requestFullscreen?.())}
        >
          Enlarge
        </button>
      </div>
    </div>
  )
}
