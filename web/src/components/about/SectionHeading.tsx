/** The heading of a long section; the section list scrolls to it and focuses it. */
export function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} tabIndex={-1} className="mt-14 scroll-mt-5 text-[28px] phone:mt-10 phone:text-[23px]">
      {children}
    </h2>
  )
}
