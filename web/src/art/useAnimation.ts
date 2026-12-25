import { useEffect, useRef } from 'react'

/** Calls onFrame with the seconds since the previous frame, while running. */
export function useFrames(running: boolean, onFrame: (seconds: number) => void) {
  const latest = useRef(onFrame)
  latest.current = onFrame
  useEffect(() => {
    if (!running) return
    let last: number | null = null
    let id = requestAnimationFrame(function tick(now) {
      id = requestAnimationFrame(tick)
      // capped, so a stalled tab does not jump ahead
      if (last !== null) latest.current(Math.min(0.05, (now - last) / 1000))
      last = now
    })
    return () => cancelAnimationFrame(id)
  }, [running])
}
