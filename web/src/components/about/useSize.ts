import { useEffect, useRef, useState } from 'react'

/** The shown size of an element, so that charts can be drawn at it and keep their text readable. */
export function useSize<T extends Element>(width: number, height: number) {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ width, height })

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const shown = entry.contentRect
      if (shown.width && shown.height) setSize({ width: shown.width, height: shown.height })
    })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])

  return [ref, size] as const
}
