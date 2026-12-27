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

export const GitHubLink = ({ iconOnly = false }: { iconOnly?: boolean }) => (
  <ExternalLink
    href={GITHUB_URL}
    className={`min-h-10 hover:underline ${iconOnly ? 'min-w-10 justify-center [&>span]:sr-only [&>svg:first-child]:size-[22px] [&>svg:last-child]:hidden' : ''}`}
  >
    <GitHubIcon />
    <span>GitHub</span>
  </ExternalLink>
)
