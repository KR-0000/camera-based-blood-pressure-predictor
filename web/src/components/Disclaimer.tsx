import type { Route } from '../useRoute'

/** The line under the header. The home page on a computer has room to say how the site was built. */
export function Disclaimer({ route }: { route: Route }) {
  const home = route === ''
  return (
    <p
      data-chrome
      className="flex-none bg-second px-4 py-[5px] text-center text-[14px] leading-[1.35] text-balance text-ink-2 phone:px-3 phone:py-1 big:[zoom:1.25]"
    >
      This is an <b className="font-semibold text-ink underline underline-offset-2">educational prototype</b>.{' '}
      {home && (
        <span className="phone:hidden">
          It was built by processing hospital recordings, then training and evaluating machine learning models on them.
          The live camera part is experimental and not for clinical use, so trust a blood pressure cuff over this
          website.
        </span>
      )}
      <span className={home ? 'hidden phone:inline' : ''}>
        Live camera predictions are experimental and not for clinical use, so trust a blood pressure cuff over this
        website.
      </span>
    </p>
  )
}
