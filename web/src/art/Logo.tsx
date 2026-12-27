/** A camera with a pulse line: the site reads your pulse through a camera. public/favicon.svg is the same drawing. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="var(--color-main)" d="M9 13H13.8Q14.8 13 15.4 12.2L17 9.8Q17.9 8.5 19.4 8.5H28.6Q30.1 8.500 31 9.8L32.6 12.2Q33.2 13 34.2 13H39A5 5 0 0 1 44 18V36A5 5 0 0 1 39 41H9A5 5 0 0 1 4 36V18A5 5 0 0 1 9 13Z" />
      <path fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" d="M10 28H16.5L20 20L25.5 34.5L29.5 24.5L31.5 28H38" />
    </svg>
  )
}
