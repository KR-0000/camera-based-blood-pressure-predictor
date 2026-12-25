/** A camera with a heart: the site reads your pulse through a camera. public/favicon.svg is the same drawing. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#2a65a8" d="M9 13H13.8Q14.8 13 15.4 12.2L17 9.8Q17.9 8.5 19.4 8.5H28.6Q30.1 8.500 31 9.8L32.6 12.2Q33.2 13 34.2 13H39A5 5 0 0 1 44 18V36A5 5 0 0 1 39 41H9A5 5 0 0 1 4 36V18A5 5 0 0 1 9 13Z" />
      <path fill="#fff" d="M24 36C17 31 14 27.5 14 23.3C14 20 16.5 18 19 18C21.2 18 23 19.2 24 21C25 19.2 26.8 18 29 18C31.5 18 34 20 34 23.3C34 27.5 31 31 24 36Z" />
    </svg>
  )
}
