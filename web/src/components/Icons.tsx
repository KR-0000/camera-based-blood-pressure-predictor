function Icon({ className = 'size-5', children }: { className?: string; children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`flex-none fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round] ${className}`}
    >
      {children}
    </svg>
  )
}

export const FingerIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <rect x="6" y="2" width="12" height="20" rx="3" />
    <circle cx="10" cy="6.5" r="1.6" />
    <path d="M11 18.5h2" />
  </Icon>
)

export const FaceIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
    <path d="M9 10h.1M15 10h.1M8.5 14.5q3.5 3 7 0" />
  </Icon>
)

export const PlayIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M7 4v16l13-8z" fill="currentColor" stroke="none" />
  </Icon>
)

export const PauseIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M8 5v14M16 5v14" strokeWidth="3.5" />
  </Icon>
)

export const CloseIcon = () => (
  <Icon>
    <path d="M5 5l14 14M19 5L5 19" />
  </Icon>
)

export const BackIcon = () => (
  <Icon>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Icon>
)

export const OutIcon = () => (
  <Icon className="size-[11px] stroke-[3]">
    <path d="M6 18L18 6M8 6h10v10" />
  </Icon>
)

export const GitHubIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className="size-[18px] flex-none fill-current ">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
  </svg>
)
