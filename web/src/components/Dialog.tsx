import { useEffect, useRef } from 'react'
import { CloseIcon } from './Icons'

interface Props {
  label: string
  className?: string
  onClose: () => void
  children: React.ReactNode
}

/** A pop-up shown while mounted. The close button, Escape and a click outside all close it. */
export function Dialog({ label, className = '', onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const pressedOutside = useRef(false)

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal()
  }, [])

  // Closing through the element first lets the browser return focus to the button that opened it.
  const close = () => dialog.current!.close()

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onClose={onClose}
      // A drag that merely ends outside must not close it, so both ends of the click are checked.
      onPointerDown={(e) => (pressedOutside.current = e.target === dialog.current)}
      onClick={(e) => e.target === dialog.current && pressedOutside.current && close()}
      className={`m-auto max-h-[calc(100dvh-24px)] max-w-[calc(100vw-24px)] rounded-xl bg-white text-ink shadow-[0_12px_40px_rgba(14,35,72,0.18)] backdrop:bg-ink/45 ${className}`}
    >
      {/* padding sits inside, so that a click on it is not a click outside */}
      <div className="px-6 pt-[52px] pb-6 phone:px-2 phone:pb-2">
        <button
          aria-label="Close"
          onClick={close}
          className="absolute top-2 right-2 flex size-10 items-center justify-center rounded-lg hover:bg-second"
        >
          <CloseIcon />
        </button>
        {children}
      </div>
    </dialog>
  )
}
