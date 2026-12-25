import { Logo } from '../art/Logo'
import { SITE_NAME } from '../links'
import type { Route } from '../useRoute'
import { BuiltBy, GitHubLink } from './Credits'

const TABS: [Route, string][] = [
  ['', 'Home'],
  ['examples', 'Real examples'],
  ['how', 'How it works'],
  ['about', 'About'],
]

// Scan screens belong to the first tab.
const tabOf = (route: Route): Route => (route === 'finger' || route === 'face' || route === 'webcam' ? '' : route)

function TabLinks({ route, className }: { route: Route; className: string }) {
  return TABS.map(([tab, name]) => {
    const current = tabOf(route) === tab
    return (
      <a
        key={tab}
        href={`#/${tab}`}
        aria-current={current ? 'page' : undefined}
        className={`${className} ${current ? 'font-semibold text-ink' : 'text-ink-2'}`}
      >
        <span className="relative py-1">
          {name}
          {current && (
            <span className="absolute -bottom-1 left-1/2 -ml-3 h-[3px] w-6 rounded-sm bg-ink/75" />
          )}
        </span>
      </a>
    )
  })
}

export function Header({ route }: { route: Route }) {
  return (
    <header
      data-chrome
      className="grid h-16 flex-none grid-cols-[1fr_auto_1fr] items-center gap-6 border-b border-line px-8 compact:gap-4 compact:px-5 phone:flex phone:h-[52px] phone:justify-between phone:px-4 big:[zoom:1.25]"
    >
      <a
        href="#/"
        className="flex items-center gap-2.5 text-[17px] leading-[1.2] font-semibold compact:max-w-[220px] compact:text-[15px] phone:max-w-none"
      >
        <Logo className="size-9 flex-none phone:size-[30px]" />
        <span>{SITE_NAME}</span>
      </a>
      <nav aria-label="Main" className="flex gap-[26px] compact:gap-[18px] tight:gap-3 phone:hidden">
        <TabLinks route={route} className="flex min-h-11 items-center text-[17px] whitespace-nowrap compact:text-[16px]" />
      </nav>
      <div className="flex items-center justify-end gap-5 text-[15px] whitespace-nowrap text-ink-2 compact:gap-3.5 compact:text-[14px]">
        <span className="tight:max-w-[136px] tight:leading-[1.3] tight:whitespace-normal phone:hidden">
          <BuiltBy />
        </span>
        <GitHubLink iconOnPhone />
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
      className="fixed inset-x-0 bottom-0 z-5 hidden h-14 grid-cols-4 border-t border-line bg-white phone:grid"
    >
      <TabLinks route={route} className="flex items-center justify-center px-1 text-center text-[14px] leading-[1.2]" />
    </nav>
  )
}
