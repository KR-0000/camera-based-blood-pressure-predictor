import { useSyncExternalStore } from 'react'

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const list = matchMedia(query)
      list.addEventListener('change', changed)
      return () => list.removeEventListener('change', changed)
    },
    () => matchMedia(query).matches,
  )
}

/** The same width at which the layout switches to its phone form. */
export const usePhone = () => useMediaQuery('(max-width: 900px)')

export const useReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)')
