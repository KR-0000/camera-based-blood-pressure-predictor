import { useEffect, useRef } from 'react'
import { Disclaimer } from './components/Disclaimer'
import { BottomBar, Header } from './components/Header'
import { SITE_NAME } from './links'
import About from './pages/About'
import Examples from './pages/Examples'
import Face from './pages/Face'
import Finger from './pages/Finger'
import Home from './pages/Home'
import HowItWorks from './pages/HowItWorks'
import Webcam from './pages/Webcam'
import { useRoute, type Route } from './useRoute'

const PAGES: Record<Route, { title: string; Page: () => React.ReactNode }> = {
  '': { title: '', Page: Home },
  examples: { title: 'Real examples', Page: Examples },
  how: { title: 'How it works', Page: HowItWorks },
  about: { title: 'About', Page: About },
  finger: { title: 'Finger', Page: Finger },
  face: { title: 'Face', Page: Face },
  webcam: { title: 'Finger on a webcam', Page: Webcam },
}

export default function App() {
  const route = useRoute()
  const { title, Page } = PAGES[route]
  const main = useRef<HTMLElement>(null)
  const shown = useRef(route)

  useEffect(() => {
    document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME
    // After moving to another page, start reading and tabbing from its top. Not on the first load.
    if (shown.current === route) return
    shown.current = route
    scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [route, title])

  return (
    <>
      {/* not a plain link: the address after "#" names the page */}
      <button
        className="fixed top-2 left-2 z-10 -translate-y-20 rounded-[10px] bg-paper px-3 py-2 focus:translate-y-0"
        onClick={() => main.current?.focus()}
      >
        Skip to content
      </button>
      <Header route={route} />
      <Disclaimer />
      <main ref={main} tabIndex={-1} className="flex min-w-0 flex-1 flex-col">
        <Page />
      </main>
      <BottomBar route={route} />
    </>
  )
}
