// The finger, face and webcam pages: what is shown at each step of a scan.
import { useEffect, useRef, useState } from 'react'
import { RECORD_SECONDS } from '../../capture/scan'
import { primaryButton, secondaryButton } from '../button'
import { Dots } from '../Dots'
import { BackIcon } from '../Icons'
import { column, Desk, Page } from '../Page'
import { ColorGuide } from './ColorGuide'
import { FaceCircle } from './FaceCircle'
import { FingerDial } from './FingerDial'
import { Notice } from './Notice'
import { PulseLine } from './PulseLine'
import { ReadyScreen } from './ReadyScreen'
import { Results } from './Results'
import { useScan } from './useScan'
import { CAMERA_PROBLEMS, liveMessage, sourceOf, type ScanKind } from './words'

const SLOW_MS = 8000

function SlowStart() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <p role="status" className="max-w-[44ch] text-[15px] text-ink-2">
      {slow && 'This is taking a while. If your browser asks to use the camera, choose Allow.'}
    </p>
  )
}

export function ScanScreen({ kind }: { kind: ScanKind }) {
  const source = sourceOf(kind)
  const { state, video, start, cancel, retry } = useScan(source)
  const body = useRef<HTMLDivElement>(null)

  const on = state.step === 'starting' || state.step === 'live'
  const update = state.step === 'live' ? state.update : undefined
  const recording = update?.phase === 'recording'
  const progress = recording ? (1 - update.secondsLeft / RECORD_SECONDS) * 100 : 0
  // Once recording has begun the page stays white, so that a short lapse does not make it flash.
  const lit = source === 'face' && state.step === 'live' && state.hasRecorded

  useEffect(() => {
    document.body.classList.toggle('lit', lit)
    return () => document.body.classList.remove('lit')
  }, [lit])

  // Move keyboard and screen reader to what is new, but leave them alone on arrival.
  const view = on ? 'camera' : state.step
  const lastView = useRef(view)
  useEffect(() => {
    if (lastView.current === view) return
    lastView.current = view
    body.current!.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true })
  }, [view])

  const live = state.step === 'live' ? liveMessage(kind, state.update, state.hasRecorded) : null
  const message =
    state.step === 'starting' ? 'Getting ready' : state.step === 'analyzing' ? 'Reading your pulse' : (live?.text ?? '')

  return (
    <Page>
      <div className={`${column} flex flex-1 flex-col items-center pb-3 text-center`}>
      <a
        href="#/"
        className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg text-[16px] text-ink-2 underline-offset-4 hover:underline"
      >
        <BackIcon />
        Back to home
      </a>
      <div ref={body} className={`flex w-full ${state.step === 'ready' ? 'max-w-[980px]' : 'max-w-[600px]'} flex-1 flex-col items-center justify-center gap-3.5 py-3 phone:gap-2.5 phone:py-2`}>
        {/* always present, so that screen readers hear each change */}
        <p
          role="status"
          className={
            message
              ? `flex min-h-16 items-center justify-center text-[24px] leading-[1.3] font-semibold text-balance phone:min-h-14 phone:text-[21px] ${live?.warn ? 'text-warn' : ''}`
              : 'sr-only'
          }
        >
          {message}
          {(state.step === 'starting' || state.step === 'analyzing') && <Dots />}
        </p>

        {/* the video must exist when Start is pressed, so it is never removed, only hidden */}
        {source === 'face' ? (
          <FaceCircle video={video} hidden={!on} lit={lit} progress={progress} face={update?.face} />
        ) : (
          <FingerDial video={video} hidden={!on} progress={progress} />
        )}

        {state.step === 'ready' && <ReadyScreen kind={kind} onStart={start} />}

        {on && (
          <>
            <p className="min-h-[27px] text-ink-2 tabular-nums">
              {recording && update.secondsLeft > 0 && `${Math.ceil(update.secondsLeft)} seconds left`}
              {recording && !update.secondsLeft && (
                <>
                  Looking for a clearer pulse
                  <Dots />
                </>
              )}
            </p>
            {kind === 'finger' && <ColorGuide />}
            {source === 'finger' && <PulseLine values={recording ? update.live : []} />}
            {state.step === 'starting' && <SlowStart />}
            <button data-focus className={secondaryButton} onClick={cancel}>
              Cancel
            </button>
          </>
        )}

        {state.step === 'done' && <Results kind={kind} result={state.result} onAgain={cancel} />}

        {state.step === 'camera-problem' && (
          <Notice title={CAMERA_PROBLEMS[state.problem].title}>
            <p className="max-w-[44ch]">{CAMERA_PROBLEMS[state.problem].advice}</p>
            <button className={primaryButton} onClick={start}>
              Try again
            </button>
          </Notice>
        )}

        {state.step === 'left-tab' && (
          <Notice title="The scan stopped">
            <p className="max-w-[44ch]">You left this page while the camera was on. Keep it open and try again.</p>
            <button className={primaryButton} onClick={start}>
              Try again
            </button>
          </Notice>
        )}

        {state.step === 'model-failed' && (
          <Notice title="The prediction model did not load">
            <p className="max-w-[44ch]">Your recording is still here. Check your connection and try again.</p>
            <button className={primaryButton} onClick={() => retry(state.look)}>
              Try again
            </button>
          </Notice>
        )}
      </div>
      </div>
      {/* a phone needs the height for the camera picture */}
      <Desk className="phone:hidden" />
    </Page>
  )
}
