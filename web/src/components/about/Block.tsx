/** One white card with its own small heading. */
export function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4 rounded-xl bg-white px-7 py-6 text-ink-2 phone:px-3.5 phone:py-4">
      <h3 className="mb-2 text-[21px] text-ink phone:text-[19px]">{title}</h3>
      {children}
    </section>
  )
}

export const text = 'max-w-[70ch]'
export const note = 'max-w-[75ch] text-[15px] phone:text-[14px]'
export const figureTitle = 'text-[16px] font-semibold text-ink phone:text-[15px]'
