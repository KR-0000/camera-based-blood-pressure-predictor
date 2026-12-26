// Temporary and not linked from anywhere: runs real finger scans and keeps what the camera reported.
import { useEffect, useRef, useState } from 'react'
import { createScan, type ScanUpdate } from '../capture/scan'
import { primaryButton, secondaryButton } from '../components/button'
import { Page } from '../components/Page'
import { ColorGuide } from '../components/scan/ColorGuide'
import { FingerDial } from '../components/scan/FingerDial'
import { PulseLine } from '../components/scan/PulseLine'
import { liveMessage } from '../components/scan/words'
import type { Sample } from '../signal/pulse'

const TRIALS = 5

interface Trial {
  report: string
  samples: Sample[]
}

// Kept while the tab is open, also when visiting other pages. Never stored on the phone.
const trials: Trial[] = []

/** Hand every trial's average colors to the phone's share menu, or save them as a file. No pictures. */
async function share() {
  const text = trials.map(({ report, samples }, i) => {
    const rows = samples.map(({ t, motion, regions, exposure }) =>
      [t.toFixed(4), motion.toFixed(4), exposure?.[0] ?? '-', ...regions!.flatMap((c) => [c.r, c.g, c.b].map((v) => v.toFixed(3)))].join(','),
    )
    return `=== trial ${i + 1}\n${report}\n---\n${rows.join('\n')}\n`
  })
  const file = new File(text, 'camera-check.txt', { type: 'text/plain' })
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {})
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
}

/** What the camera says about itself, without the ids that tell devices apart. */
function describeCamera(video: HTMLVideoElement) {
  const track = (video.srcObject as MediaStream | null)?.getVideoTracks()[0]
  return JSON.stringify({ ...track?.getSettings(), deviceId: undefined, groupId: undefined })
}

export default function Check() {
  const video = useRef<HTMLVideoElement>(null)
  const scan = useRef<ReturnType<typeof createScan>>(null)
  const samples = useRef<Sample[]>([])
  const settings = useRef<string[]>([])
  const [count, setCount] = useState(trials.length)
  const [update, setUpdate] = useState<ScanUpdate | 'starting' | null>(null)
  const [text, setText] = useState('')
  useEffect(() => () => scan.current?.stop(), [])

  function finish(outcome: string) {
    scan.current?.stop()
    if (samples.current.length) trials.push({ report: [outcome, ...settings.current].join('\n'), samples: samples.current })
    setCount(trials.length)
    setText(outcome)
    setUpdate(null)
  }

  function start() {
    samples.current = []
    settings.current = []
    setText('')
    setUpdate('starting')
    scan.current = createScan('finger', {
      onSample: (sample) => {
        samples.current.push(sample)
        const passed = sample.t - samples.current[0].t
        if (passed >= settings.current.length) settings.current.push(`${passed.toFixed(1)} s ${describeCamera(video.current!)}`)
      },
      onUpdate: setUpdate,
      onRecorded: ({ result }) =>
        finish(result.ok ? `pulse ${result.pulse.bpm.toFixed(0)} BPM, ${result.pulse.snrDb.toFixed(1)} dB` : result.reason),
      onError: (error) => finish(`camera: ${error}`),
    })
    void scan.current.start(video.current!)
  }

  const live = update !== null && update !== 'starting' ? update : null
  return (
    <Page className="items-center gap-3 py-3 text-center">
      <h1 className="text-[23px]">Camera check</h1>
      {update === null && (
        <p>
          Lay a finger over the main camera with its tip on the edge of the light. Recording waits until it looks right.
          Do this {TRIALS} times the same way, then share.
        </p>
      )}
      {live && (
        <p role="status" className="text-[21px] font-semibold">
          {liveMessage('finger', live, live.phase === 'recording').text}
        </p>
      )}
      <FingerDial video={video} hidden={update === null} progress={live?.phase === 'recording' ? (1 - live.secondsLeft / 15) * 100 : 0} />
      {update !== null && <ColorGuide />}
      {live && <PulseLine values={live.live} />}
      {update === null ? (
        <button className={primaryButton} onClick={start}>
          {count ? `Start trial ${count + 1}` : 'Start'}
        </button>
      ) : (
        <button className={secondaryButton} onClick={() => finish('stopped by hand')}>
          Stop and keep this trial
        </button>
      )}
      {count > 0 && update === null && (
        <button className={secondaryButton} onClick={() => void share()}>
          Share {count === 1 ? '1 trial' : `all ${count} trials`}
        </button>
      )}
      <p className="font-semibold">{text}</p>
      <p className="text-[14px] text-ink-2">Keep this tab open until you have shared. Only average colors are kept, no pictures.</p>
    </Page>
  )
}
