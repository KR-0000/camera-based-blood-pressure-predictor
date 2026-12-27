import { useEffect, useRef } from 'react'
import { cameraView, VIEW_RADIUS } from './cameraView'
import { track } from './draw'
import { useReducedMotion } from '../useMediaQuery'
import { useFrames } from './useAnimation'

const SECONDS = 3.6
/* [time, how far the finger is on]: wait, slide on, stay, slide off */
const MOVE: [number, number][] = [[0, 0], [0.4, 0], [1.6, 1], [2.9, 1], [3.6, 0]]

/** A small loop showing where the fingertip goes on the back of a phone. */
export function FingerOnCamera() {
  const still = useReducedMotion()
  const drawing = useRef<SVGSVGElement>(null)
  const time = useRef(0)
  const paint = () => {
    drawing.current!.innerHTML = cameraView(still ? 1 : track(time.current, MOVE))
  }
  useEffect(paint, [still])
  useFrames(!still, (seconds) => {
    time.current = (time.current + seconds) % SECONDS
    paint()
  })
  const r = VIEW_RADIUS
  return (
    <svg
      ref={drawing}
      className="size-[min(340px,44vh)] flex-none phone:size-[min(180px,20vh)] squat:size-[min(120px,14vh)]"
      viewBox={`${-r} ${-r} ${2 * r} ${2 * r}`}
      role="img"
      aria-label="A fingertip slides over the camera and light on the back of a phone"
    />
  )
}
