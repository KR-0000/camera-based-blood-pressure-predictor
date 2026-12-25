import { useState } from 'react'
import type { ScanResult } from '../../capture/scan'
import { usePhone } from '../../useMediaQuery'
import { primaryButton, secondaryButton } from '../button'
import { QrDialog } from '../QrDialog'
import { Notice } from './Notice'
import { rejection, type ScanKind } from './words'

interface Props {
  kind: ScanKind
  result: ScanResult
  onAgain: () => void
}

function Pressure({ name, stats }: { name: string; stats: { median: number; min: number; max: number } }) {
  return (
    <p className="flex min-w-[130px] flex-col leading-[1.35] phone:min-w-[110px]">
      <b className="text-[68px] leading-[1.1] font-semibold phone:text-[56px]">{Math.round(stats.median)}</b>
      <span>{name}</span>
      <small className="text-[15px] text-ink-2">
        {Math.round(stats.min)} to {Math.round(stats.max)} during the scan
      </small>
    </p>
  )
}

const Again = ({ onAgain, className = primaryButton }: { onAgain: () => void; className?: string }) => (
  <button className={className} onClick={onAgain}>
    Try again
  </button>
)

/** A button that opens the QR code of this website. */
function ShowQrCode({ className }: { className: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className={className} onClick={() => setOpen(true)}>
        Show the QR code
      </button>
      {open && <QrDialog onClose={() => setOpen(false)} />}
    </>
  )
}

/** Why there is a heart rate but no blood pressure, and what to do about it. */
function HeartRateOnly({ kind, onAgain }: { kind: ScanKind; onAgain: () => void }) {
  const phone = usePhone()

  // The webcam screen is for computers, however narrow the window.
  if (!phone || kind === 'webcam')
    return (
      <>
        <p className="max-w-[44ch]">
          {kind === 'face'
            ? 'Your webcam picked up your heart rate. Blood pressure needs a clearer signal than most webcams give. Try your finger on a phone.'
            : 'A webcam can read your heart rate. For blood pressure, try your finger on a phone.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <ShowQrCode className={primaryButton} />
          <Again onAgain={onAgain} className={secondaryButton} />
        </div>
      </>
    )

  return (
    <>
      <p className="max-w-[44ch]">
        We could read your heart rate, but the signal was not clear enough for a blood pressure prediction.{' '}
        {kind === 'face'
          ? 'Your finger gives a clearer signal.'
          : 'Rest your hand on a table, press gently and try again.'}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        {kind === 'face' && (
          <a className={primaryButton} href="#/finger">
            Try your finger
          </a>
        )}
        <Again onAgain={onAgain} className={kind === 'face' ? secondaryButton : primaryButton} />
      </div>
    </>
  )
}

export function Results({ kind, result, onAgain }: Props) {
  if (!result.ok) {
    const { title, advice } = rejection(kind, result.reason)
    return (
      <Notice title={title}>
        <p className="max-w-[44ch]">{advice}</p>
        {/* a webcam often finds no pulse, so offer the other ways too */}
        {kind === 'webcam' && result.reason === 'weak-pulse' ? (
          <div className="flex flex-wrap justify-center gap-3">
            <Again onAgain={onAgain} />
            <a className={secondaryButton} href="#/face">
              Try it with your face
            </a>
            <ShowQrCode className={secondaryButton} />
          </div>
        ) : (
          <Again onAgain={onAgain} />
        )}
      </Notice>
    )
  }

  const rate = (
    <p className="text-[20px]">
      <b className="text-[48px] font-semibold">{Math.round(result.pulse.bpm)}</b> beats per minute
    </p>
  )

  // A finger on a webcam is too unsteady for a blood pressure, even if the engine offers one.
  if (!result.pressure || kind === 'webcam')
    return (
      <Notice title="Your heart rate">
        {rate}
        <HeartRateOnly kind={kind} onAgain={onAgain} />
      </Notice>
    )

  return (
    <Notice title="Your predicted blood pressure">
      <div className="flex items-start gap-[18px]">
        <Pressure name="Top number" stats={result.pressure.sbp} />
        <span aria-hidden="true" className="text-[52px] text-ink-2">
          /
        </span>
        <Pressure name="Bottom number" stats={result.pressure.dbp} />
      </div>
      {rate}
      <p className="font-semibold">This is an experimental prediction, not a medical reading.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Again onAgain={onAgain} />
        <a className={secondaryButton} href="#/how">
          How it works
        </a>
      </div>
    </Notice>
  )
}
