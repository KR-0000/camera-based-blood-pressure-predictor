import { Logo } from '../art/Logo'
import { SITE_NAME } from '../links'
import type { Route } from '../useRoute'
import { GitHubLink } from './Credits'
import { column } from './Page'

const TABS: [Route, string][] = [
  ['', 'Home'],
  ['examples', 'Real examples'],
  ['how', 'How it works'],
  ['about', 'About'],
]

// Scan screens belong to the first tab.
const tabOf = (route: Route): Route => (route === 'finger' || route === 'face' || route === 'webcam' ? '' : route)

/** One heartbeat under the current page's name. */
const Beat = () => (
  <svg viewBox="0 0 60 12" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 -bottom-2 h-3 w-full">
    <path
      d="M1 9H22C25 9 26 2 29 2S33 9 36 7.500S40 9 43 9H59"
      fill="none"
      stroke="var(--color-pulse)"
      strokeWidth="2.200"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
)

function TabLinks({ route, className }: { route: Route; className: string }) {
  return TABS.map(([tab, name]) => {
    const current = tabOf(route) === tab
    return (
      <a
        key={tab}
        href={`#/${tab}`}
        aria-current={current ? 'page' : undefined}
        className={`${className} ${current ? 'font-semibold text-ink' : 'text-ink-2 hover:text-ink'}`}
      >
        <span className="relative py-1">
          {name}
          {current && <Beat />}
        </span>
      </a>
    )
  })
}

export function Header({ route }: { route: Route }) {
  return (
    <header
      data-chrome
      className={`${column} flex h-16 flex-none items-center gap-6 phone:h-[52px] phone:justify-between big:[zoom:1.25]`}
    >
      <a
        href="#/"
        className="flex items-center gap-2.5 text-[17px] leading-[1.2] font-semibold compact:max-w-[220px] compact:text-[15px] phone:max-w-none"
      >
        <Logo className="size-9 flex-none phone:size-[30px]" />
        <span>{SITE_NAME}</span>
      </a>
      <nav aria-label="Main" className="ml-auto flex gap-[26px] compact:gap-[18px] tight:gap-3 phone:hidden">
        <TabLinks route={route} className="flex min-h-11 items-center text-[17px] whitespace-nowrap compact:text-[16px]" />
      </nav>
      <div className="hidden text-ink-2 phone:block">
        <GitHubLink iconOnly />
      </div>
    </header>
  )
}

/** The same tabs, fixed at the bottom of a phone screen. */
export function BottomBar({ route }: { route: Route }) {
  return (
    <nav
      data-chrome
      aria-label="Pages"
      className="fixed inset-x-0 bottom-0 z-5 hidden h-14 grid-cols-[repeat(4,auto)] border-t border-line bg-white phone:grid"
    >
      <TabLinks route={route} className="flex items-center justify-center text-center text-[13.5px] leading-[1.2] whitespace-nowrap" />
    </nav>
  )
}
