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

/** The still used on the button that opens the film. */
export function FilmPoster() {
  return (
    <svg
      className="size-full font-sans"
      viewBox={BOX}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: filmFrame(POSTER_TIME, null) }}
    />
  )
}

export function FilmPlayer({ onTryFinger, onExamples }: { onTryFinger: () => void; onExamples: () => void }) {
  const still = useReducedMotion()
  const recording = useRecording()
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const player = useRef<HTMLDivElement>(null)

  const playFrom = (from: number) => {
    setTime(from >= FILM_SECONDS ? 0 : from)
    setStarted(true)
    setPlaying(true)
  }
  const toggle = () => (playing ? setPlaying(false) : playFrom(time))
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
      <div className="relative overflow-hidden rounded-t-[10px] bg-[#e7eff6]">
        <svg
          className="block aspect-video w-full cursor-pointer font-sans"
          viewBox={BOX}
          role="img"
          aria-label={LABEL}
          onClick={toggle}
          dangerouslySetInnerHTML={{ __html: filmFrame(started ? time : POSTER_TIME, recording) }}
        />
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
            <button type="button" className={primaryButton} onClick={onTryFinger}>
              Try it with your finger
            </button>
            <button type="button" className={secondaryButton} onClick={onExamples}>
              See more examples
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
