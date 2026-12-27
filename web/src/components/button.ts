const base =
  'inline-flex min-h-12 items-center justify-center gap-2.5 rounded-[14px] px-[22px] text-[17px] font-semibold whitespace-nowrap transition-colors disabled:opacity-45'

export const primaryButton = `${base} bg-main text-white enabled:hover:bg-main-dark [a&]:hover:bg-main-dark`
export const secondaryButton = `${base} bg-second text-ink enabled:hover:bg-second-hover [a&]:hover:bg-second-hover`
/** On the desk, where the usual second button would look like a patch of wall. */
export const deskButton = `${base} px-2! phone:min-h-11 bg-desk-shade text-ink enabled:hover:bg-paper`
