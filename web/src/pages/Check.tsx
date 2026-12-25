// Temporary and not linked from anywhere: shows what a phone's camera reports while a finger covers it.
import { useEffect, useRef, useState } from 'react'
import { createCamera } from '../capture/camera'
import { primaryButton, secondaryButton } from '../components/button'
import { Page } from '../components/Page'
import { PulseLine } from '../components/scan/PulseLine'
import { extractPulse, livePulse, type Sample } from '../signal/pulse'

const SECONDS = 25
const ANALYZED = 15 // the last seconds, once the finger is in place
const [COLUMNS, ROWS] = [8, 6]

/** The picture as a coarse grid of "red/green/blue" values. */
function grid(video: HTMLVideoElement) {
  const canvas = document.createElement('canvas')
  canvas.width = COLUMNS
  canvas.height = ROWS
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(video, 0, 0, COLUMNS, ROWS)
  const { data } = context.getImageData(0, 0, COLUMNS, ROWS)
  return Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLUMNS }, (_, x) => [...data.slice(4 * (y * COLUMNS + x), 4 * (y * COLUMNS + x) + 3)].join('/')).join(' '),
  ).join('\n')
}

function describe(samples: Sample[]) {
  const outcome = (list: Sample[]) => {
    if (list.length < 2) return 'too few frames'
    const result = extractPulse(list, 'finger')
    return result.ok ? `${result.pulse.bpm.toFixed(0)} BPM, ${result.pulse.snrDb.toFixed(1)} dB` : result.reason
  }
  const share = (test: (s: Sample) => boolean) => `${Math.round((100 * samples.filter(test).length) / samples.length)}%`
  const last = samples[samples.length - 1]
  const color = (c: 'r' | 'g' | 'b') => last.regions!.map((region) => region[c].toFixed(0)).join(' ')
  const gap = Math.max(0, ...samples.slice(1).map((s, i) => s.t - samples[i].t))
  return [
    `result: ${outcome(samples)}`,
    `if covered: ${outcome(samples.map((s) => ({ ...s, finger: { ...s.finger!, covered: true } })))}`,
    `covered ${share((s) => s.finger!.covered)}, moving ${share((s) => s.motion > 1.5)}`,
    `fps ${((samples.length - 1) / (last.t - samples[0].t)).toFixed(1)}, longest gap ${gap.toFixed(2)} s`,
    `r ${color('r')}`,
    `g ${color('g')}`,
  ].join('\n')
}

/** Hand the average colors over time to the phone's share menu, or save them as a file. No pictures. */
async function share(report: string, samples: Sample[]) {
  const rows = samples.map(({ t, motion, regions }) =>
    [t.toFixed(4), motion.toFixed(4), ...regions!.flatMap((c) => [c.r, c.g, c.b].map((v) => v.toFixed(3)))].join(','),
  )
  const file = new File([`${report}\n\n${rows.join('\n')}\n`], 'camera-check.txt', { type: 'text/plain' })
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {})
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
}

function describeCamera(video: HTMLVideoElement) {
  const track = (video.srcObject as MediaStream).getVideoTracks()[0]
  const settings = track.getSettings() as MediaTrackSettings & { torch?: boolean }
  const abilities = track.getCapabilities?.() as { torch?: boolean } | undefined
  return `${track.label}\n${settings.width}x${settings.height} at ${settings.frameRate}, light on: ${settings.torch}, has light: ${abilities?.torch}`
}

export default function Check() {
  const video = useRef<HTMLVideoElement>(null)
  const camera = useRef<ReturnType<typeof createCamera>>(null)
  const recorded = useRef<Sample[]>([])
  const [left, setLeft] = useState<number | null>(null)
  const [text, setText] = useState('')
  const [pulse, setPulse] = useState<ArrayLike<number>>([])
  useEffect(() => () => camera.current?.stop(), [])

  function start() {
    camera.current?.stop()
    setText('')
    setPulse([])
    const samples: Sample[] = []
    recorded.current = samples
    let shown = 0
    camera.current = createCamera(
      'finger',
      (sample) => {
        samples.push(sample)
        const passed = sample.t - samples[0].t
        if (passed < SECONDS && sample.t - shown < 0.5) return
        shown = sample.t
        const recent = samples.filter((s) => s.t >= sample.t - ANALYZED)
        setLeft(Math.ceil(SECONDS - passed))
        setPulse(livePulse(recent, 'finger'))
        if (passed < SECONDS) return
        const report = [describeCamera(video.current!), describe(recent), grid(video.current!)].join('\n')
        setText(report)
        void navigator.mediaDevices.enumerateDevices().then((devices) => {
          const labels = devices.filter((d) => d.kind === 'videoinput').map((d) => d.label)
          setText(`${report}\ncameras: ${labels.join(' | ')}`)
        })
        setLeft(null)
        camera.current!.stop()
      },
      (error) => setText(`camera: ${error}`),
    )
    void camera.current.start(video.current!)
  }

  return (
    <Page className="items-center gap-3 py-3 text-center">
      <h1 className="text-[23px]">Camera check</h1>
      <p>Press Start and slide a fingertip over the back cameras until the picture is all red. Keep still until it stops.</p>
      <video ref={video} muted playsInline className="h-[120px] w-[160px] bg-line object-cover" />
      {left === null ? (
        <button className={primaryButton} onClick={start}>
          Start
        </button>
      ) : (
        <p>{left} seconds left</p>
      )}
      {text && recorded.current.length > 0 && (
        <button className={secondaryButton} onClick={() => void share(text, recorded.current)}>
          Send the numbers
        </button>
      )}
      <PulseLine values={pulse} />
      <pre className="max-w-full text-left text-[10px] leading-[1.4] whitespace-pre-wrap">{text}</pre>
    </Page>
  )
}
