/** The centered column every page sits in. */
export function Page({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={`mx-auto flex w-full max-w-[1208px] flex-1 flex-col px-6 phone:px-4 big:[zoom:1.25] ${className}`}>
      {children}
    </div>
  )
}
