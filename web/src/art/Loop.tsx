import { useEffect, useRef, useState } from 'react'
import { COVERED, heroScene, LAYOUT, LOOP_SECONDS } from './hero'
import { usePhone, useReducedMotion } from '../useMediaQuery'
import { useFrames } from './useAnimation'

const LABEL = 'Animation: a person holds a phone and covers its camera with a fingertip while the phone records the pulse.'

/** The home animation, as large as its parent box allows. */
export function Loop() {
  const narrow = usePhone()
  const still = useReducedMotion()
  const [paused, setPaused] = useState(false)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const outer = useRef<HTMLDivElement>(null)
  const drawing = useRef<SVGSVGElement>(null)
  const time = useRef(0)
  const layout = LAYOUT[narrow ? 'narrow' : 'wide']
  const scale = Math.min(box.width / layout.w, box.height / layout.h)
  const shown = box.height >= layout.minHeight && box.width > 0 // too small to read: leave the space empty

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
    time.current = (time.current + seconds) % LOOP_SECONDS
    paint()
  })

  return (
    <div ref={outer} className="absolute inset-0">
      {shown && (
        <div
          className="absolute top-1/2 left-1/2 -translate-1/2"
          style={{ width: layout.w * scale, height: layout.h * scale }}
        >
          <svg ref={drawing} className="size-full" viewBox={`0 0 ${layout.w} ${layout.h}`} role="img" aria-label={LABEL} />
          {!still && (
            <button
              type="button"
              className="absolute bottom-2 left-2 min-h-[30px] cursor-pointer rounded-lg border border-line bg-white px-3 text-sm text-ink-2"
              aria-pressed={paused}
              onClick={() => setPaused(!paused)}
            >
              {paused ? 'Play' : 'Pause'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
