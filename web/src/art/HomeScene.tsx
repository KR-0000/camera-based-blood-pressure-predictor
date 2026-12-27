import { useLayoutEffect, useRef, useState } from 'react'
import { PauseIcon, PlayIcon } from '../components/Icons'
import { usePhone, useReducedMotion } from '../useMediaQuery'
import { CLOSE_SCENE, COVERED, emptyDesk, LOOP_SECONDS, SCENE, sceneAt } from './hero'
import { useFrames } from './useAnimation'

const LABEL =
  'Animation: a person at a desk covers the camera and light of a phone with a fingertip. The screen of the phone, shown large, records the pulse.'
const RUNS = 3 // then it rests, so that it does not distract from the page
const DESK = 420 // height of the desk edge in the drawing

/** The person at the desk, filling the parent box. `wall` is the height above the desk edge, in pixels. */
export function HomeScene({ wall }: { wall: number }) {
  const phone = usePhone()
  const still = useReducedMotion()
  const [paused, setPaused] = useState(false)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const drawing = useRef<SVGSVGElement>(null)
  const time = useRef(0)
  const runs = useRef(0)
  const { width, height } = box

  const scene = phone ? CLOSE_SCENE : SCENE
  const shown = wall >= 72 && width > 0 // lower than that it is too small to read: leave the wall empty
  // The page's column, and inside it the space right of the words and left of the pause button.
  const gutter = Math.max(width > 1240 ? 32 : 20, (width - 1360) / 2 + 32)
  const from = phone ? 0 : gutter + Math.min(560, width * 0.44)
  const to = phone ? width : width - gutter - (width > 1240 ? 132 : 60)
  const scale = Math.max(0.2, Math.min(2.1, wall / scene.height, (to - from) / (scene.right - scene.left)))
  const spare = to - from - (scene.right - scene.left) * scale
  const left = scene.left - (from + spare * (phone ? 0.5 : 0.7)) / scale

  const paint = () => {
    if (drawing.current)
      drawing.current.innerHTML = shown ? sceneAt(still ? COVERED : time.current, phone) : emptyDesk()
  }
  useLayoutEffect(() => {
    const parent = drawing.current!.parentElement!
    setBox({ width: parent.clientWidth, height: parent.clientHeight })
    const watcher = new ResizeObserver(([entry]) => setBox(entry.contentRect))
    watcher.observe(parent)
    return () => watcher.disconnect()
  }, [])
  useLayoutEffect(paint)
  useFrames(shown && !paused && !still, (seconds) => {
    if (document.querySelector('dialog[open]')) return
    time.current += seconds
    if (time.current >= LOOP_SECONDS) {
      time.current -= LOOP_SECONDS
      runs.current++
    }
    if (runs.current >= RUNS - 1 && time.current >= COVERED) setPaused(true)
    paint()
  })

  return (
    <>
      <svg
        ref={drawing}
        className="absolute inset-0 size-full font-sans"
        viewBox={`${left} ${DESK - wall / scale} ${Math.max(1, width / scale)} ${Math.max(1, height / scale)}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={shown ? LABEL : 'An empty desk'}
      />
      {shown && !still && (
        <button
          type="button"
          aria-label={paused ? 'Play the animation' : 'Pause the animation'}
          className="absolute inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[14px] px-3 text-[15px] leading-[1.2] text-ink-2 hover:bg-second hover:text-ink"
          style={{ right: phone ? 6 : gutter - 12, top: wall - (phone ? 50 : 60) }}
          onClick={() => {
            runs.current = 0
            setPaused(!paused)
          }}
        >
          {paused ? <PlayIcon className="size-4" /> : <PauseIcon className="size-4" />}
          <span className="text-left compact:hidden">
            {paused ? 'Play' : 'Pause'}
            <br />
            animation
          </span>
        </button>
      )}
    </>
  )
}
