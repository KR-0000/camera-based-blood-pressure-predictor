import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../useMediaQuery'
import type { Step } from './howSteps'
import { useRecording } from './recording'
import { useFrames } from './useAnimation'

/** One step's animation, played once each time the step is opened. Fills its parent box. */
export function StepDrawing({ step }: { step: Step }) {
  const still = useReducedMotion()
  const recording = useRecording()
  const drawing = useRef<SVGSVGElement>(null)
  const elapsed = useRef(0)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [done, setDone] = useState(false)

  const paint = () => {
    const { width, height } = size
    if (!recording || !width) return
    const u = still ? 1 : Math.min(1, elapsed.current / step.ms)
    drawing.current!.innerHTML = step.draw(width, height, u, recording)
    if (u === 1) setDone(true)
  }

  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setSize(entry.contentRect))
    watcher.observe(drawing.current!)
    return () => watcher.disconnect()
  }, [])
  useEffect(() => {
    elapsed.current = 0
    setDone(false)
  }, [step])
  useEffect(paint, [step, size, recording, still])
  useFrames(!done && !still && recording !== null, (seconds) => {
    elapsed.current += seconds * 1000
    paint()
  })

  return (
    <>
      <svg ref={drawing} className="absolute inset-0 size-full font-sans" role="img" aria-label={step.label} />
      {!recording && <p className="absolute inset-0 flex items-center justify-center text-[15px] text-ink-2">Loading a recording</p>}
    </>
  )
}
