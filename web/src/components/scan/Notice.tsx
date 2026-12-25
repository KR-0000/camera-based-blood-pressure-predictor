/** A heading, a few words and what to do next: every end of a scan uses this shape. */
export function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <h1 data-focus tabIndex={-1} className="text-[28px] phone:text-[23px]">
        {title}
      </h1>
      {children}
    </>
  )
}
