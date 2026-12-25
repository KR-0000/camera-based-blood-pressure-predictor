import { GITHUB_URL, PERSONAL_SITE_URL } from '../links'
import { ExternalLink } from './ExternalLink'
import { GitHubIcon } from './Icons'

export const BuiltBy = () => (
  <span>
    Built by{' '}
    <ExternalLink href={PERSONAL_SITE_URL} className="min-h-6 font-semibold text-ink underline decoration-1">
      Kushagra Dhall
    </ExternalLink>
  </span>
)

/** `iconOnPhone`: the header has no room for the word on a phone. */
export const GitHubLink = ({ iconOnPhone = false }: { iconOnPhone?: boolean }) => (
  <ExternalLink
    href={GITHUB_URL}
    className={`min-h-10 hover:underline ${iconOnPhone ? 'phone:min-w-10 phone:justify-center phone:[&>svg:first-child]:size-[22px] phone:[&>span]:sr-only phone:[&>svg:last-child]:hidden' : ''}`}
  >
    <GitHubIcon />
    <span>GitHub</span>
  </ExternalLink>
)
