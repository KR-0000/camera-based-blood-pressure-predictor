import { OutIcon } from './Icons'

interface Props {
  href: string
  className?: string
  children: React.ReactNode
}

/** A link that leaves the site, opening in a new tab. */
export function ExternalLink({ href, className = '', children }: Props) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className={`inline-flex items-center gap-[5px] underline-offset-4 ${className}`}
    >
      {children}
      <OutIcon />
    </a>
  )
}
