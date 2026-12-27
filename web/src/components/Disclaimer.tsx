import { column } from './Page'

/** The line under the header of every page. */
export const Disclaimer = () => (
  <p
    data-chrome
    className={`${column} flex-none pb-1.5 text-[14px] leading-[1.35] text-ink-2 phone:py-1 big:[zoom:1.25]`}
  >
    <span className="block max-w-[66ch]">
      This is an <b className="font-semibold text-ink underline underline-offset-2">educational prototype</b>. Live camera
      predictions are experimental and not for clinical use, so trust a blood pressure cuff over this website.
    </span>
  </p>
)
