/** A long sheet of paper on the desk, with the heading that the section list scrolls to and focuses. */
export function Sheet({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[18px] bg-paper px-12 pt-10 pb-12 text-ink-2 compact:px-7 phone:rounded-[14px] phone:px-4 phone:pt-6 phone:pb-7">
      <h2 id={id} tabIndex={-1} className="scroll-mt-10 text-[34px] text-ink phone:text-[25px]">
        {title}
      </h2>
      {children}
    </section>
  )
}

/** One topic of a sheet: what it says on the left, what it shows on the right. */
export function Block({ title, text, children }: { title: string; text: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-9 grid grid-cols-[minmax(0,2fr)_minmax(0,5fr)] gap-x-12 gap-y-4 border-t border-rule pt-7 medium:grid-cols-1 phone:mt-7 phone:grid-cols-1 phone:pt-5">
      <div className="max-w-[60ch]">
        <h3 className="mb-2 text-[22px] text-ink phone:text-[19px]">{title}</h3>
        <div className="grid gap-3">{text}</div>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

export const note = 'max-w-[62ch] text-[15px] phone:text-[14px]'
export const figureTitle = 'text-[16px] font-semibold text-ink phone:text-[15px]'
