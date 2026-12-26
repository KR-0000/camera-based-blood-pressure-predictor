import { useEffect, useRef, useState } from 'react'
import { COVERED, heroScene, LAYOUT, LOOP_SECONDS } from './hero'
import { usePhone, useReducedMotion } from '../useMediaQuery'
import { PauseIcon, PlayIcon } from '../components/Icons'
import { useFrames } from './useAnimation'

const LABEL = 'Animation: a person holds a phone and covers its camera with a fingertip while the phone records the pulse.'

const RUNS = 3 // then it rests, so that it does not distract from the page
const CONTROLS = 56 // pixels kept free under the drawing for the buttons

/** The home animation, as large as its parent box allows, with the button that opens the longer film. */
export function Loop({ onWalkthrough }: { onWalkthrough: () => void }) {
  const narrow = usePhone()
  const still = useReducedMotion()
  const [paused, setPaused] = useState(false)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const outer = useRef<HTMLDivElement>(null)
  const drawing = useRef<SVGSVGElement>(null)
  const time = useRef(0)
  const runs = useRef(0)
  const layout = LAYOUT[narrow ? 'narrow' : 'wide']
  const height = box.height - CONTROLS
  const scale = Math.min(box.width / layout.w, height / layout.h)
  const shown = height >= layout.minHeight && box.width > 0 // too small to read: leave the space empty

  const paint = () => {
    if (drawing.current) drawing.current.innerHTML = heroScene(still ? COVERED : time.current, narrow)
  }
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setBox(entry.contentRect))
    watcher.observe(outer.current!)
    return () => watcher.disconnect()
  }, [])
  useEffect(paint, [shown, narrow, still])
  useFrames(shown && !paused && !still, (seconds) => {
    if (document.querySelector('dialog[open]')) return
    time.current += seconds
    if (time.current >= LOOP_SECONDS) {
      time.current -= LOOP_SECONDS
      runs.current++
    }
    // Rest on the moment that explains the most: the finger on the camera and the pulse on screen.
    if (runs.current >= RUNS - 1 && time.current >= COVERED) setPaused(true)
    paint()
  })

  const toggle = () => {
    runs.current = 0
    setPaused(!paused)
  }

  return (
    <div ref={outer} className="absolute inset-0 flex flex-col items-center justify-center phone:justify-start">
      {shown && (
        <svg
          ref={drawing}
          style={{ width: layout.w * scale, height: layout.h * scale }}
          viewBox={`0 0 ${layout.w} ${layout.h}`}
          role="img"
          aria-label={LABEL}
        />
      )}
      <div className="flex flex-none items-center justify-center gap-2 pt-3 phone:pt-2" style={{ height: CONTROLS }}>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border-2 border-main bg-white px-4 text-[16px] font-semibold whitespace-nowrap text-main transition-colors hover:bg-second"
          onClick={onWalkthrough}
        >
          <PlayIcon className="size-[18px]" />
          Watch the full walkthrough
        </button>
        {shown && !still && (
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] px-3 text-[15px] text-ink-2 transition-colors hover:bg-second"
            onClick={toggle}
          >
            {paused ? <PlayIcon className="size-4" /> : <PauseIcon className="size-4" />}
            {paused ? 'Play' : 'Pause'}
          </button>
        )}
      </div>
    </div>
  )
}
