import { useEffect, useState } from 'react'
import { useReducedMotion } from '../../useMediaQuery'

const SECTIONS = [
  { id: 'about', name: 'About' },
  { id: 'the-data', name: 'The data' },
  { id: 'the-models', name: 'The models' },
]

/** The section being read: the last one whose heading has passed the upper part of the screen. */
export function useCurrentSection() {
  const [current, setCurrent] = useState(SECTIONS[0].id)

  useEffect(() => {
    const mark = () => {
      const atEnd = scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2
      const passed = SECTIONS.filter(({ id }) => document.getElementById(id)!.getBoundingClientRect().top < innerHeight * 0.35)
      setCurrent((atEnd ? SECTIONS[SECTIONS.length - 1] : (passed.pop() ?? SECTIONS[0])).id)
    }
    mark()
    addEventListener('scroll', mark, { passive: true })
    addEventListener('resize', mark)
    return () => {
      removeEventListener('scroll', mark)
      removeEventListener('resize', mark)
    }
  }, [])

  return current
}

interface Props {
  /** left out for the row at the top, which scrolls away: it marks nothing and leaves out the top */
  current?: string
  className: string
}

/** Buttons that scroll to a section. Not links: the address after "#" names the page. */
export function SectionNav({ current, className }: Props) {
  const still = useReducedMotion()

  function go(id: string) {
    const heading = document.getElementById(id)!
    heading.scrollIntoView({ behavior: still ? 'auto' : 'smooth' })
    heading.focus({ preventScroll: true })
  }

  return (
    <nav aria-label="Sections of this page" className={className}>
      {SECTIONS.slice(current ? 0 : 1).map(({ id, name }) => (
        <button
          key={id}
          onClick={() => go(id)}
          aria-current={current === id ? 'location' : undefined}
          className={`min-h-11 text-left text-[16px] underline-offset-4 ${
            current === undefined ? 'text-main underline' : current === id ? 'font-semibold text-ink underline decoration-pulse decoration-2 underline-offset-8' : 'text-ink-2 hover:text-ink'
          }`}
        >
          {name}
        </button>
      ))}
    </nav>
  )
}
