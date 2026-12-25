import { useSyncExternalStore } from 'react'

const ROUTES = ['', 'examples', 'how', 'about', 'finger', 'face', 'webcam', 'check'] as const
export type Route = (typeof ROUTES)[number]

const read = (): Route => {
  const path = location.hash.replace(/^#\/?/, '')
  return ROUTES.find((route) => route === path) ?? '' // unknown addresses go home
}

/** The page named after "#/" in the address. */
export function useRoute(): Route {
  return useSyncExternalStore((changed) => {
    addEventListener('hashchange', changed)
    return () => removeEventListener('hashchange', changed)
  }, read)
}
