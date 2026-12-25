import { describe, expect, it, vi } from 'vitest'
import type { Source } from '../signal/pulse'
import { cameraError, createCamera, type Browser, type ReadFrame } from './camera'
import { meanColor } from './faceReader'
import { fingerFrames, readFinger } from './fingerReader'

const noFace: ReadFrame = (_, t) => ({ t, regions: null, motion: 0 })

function setup(overrides: Partial<Browser> = {}, source: Source = 'face') {
  const track = { stop: vi.fn(), addEventListener: vi.fn(), applyConstraints: vi.fn(async () => {}) }
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream
  const video = {
    srcObject: null as MediaStream | null,
    play: async () => {},
    requestVideoFrameCallback: vi.fn(() => 7),
    cancelVideoFrameCallback: vi.fn(),
  }
  const page = new EventTarget()
  const onError = vi.fn()
  const camera = createCamera(source, vi.fn(), onError, {
    openStream: async () => stream,
    loadReader: async () => noFace,
    page,
    ...overrides,
  })
  const start = () => camera.start(video as unknown as HTMLVideoElement)
  return { camera, start, stream, track, video, page, onError }
}

describe('camera cleanup', () => {
  it('releases everything on stop', async () => {
    const { camera, start, track, video } = setup()
    await start()
    expect(video.srcObject).not.toBeNull()
    camera.stop()
    expect(track.stop).toHaveBeenCalled()
    expect(video.cancelVideoFrameCallback).toHaveBeenCalledWith(7)
    expect(video.srcObject).toBeNull()
  })

  it('stops a camera that arrives after stop (unmount while asking permission)', async () => {
    let grant!: (stream: MediaStream) => void
    const { camera, start, stream, track, video } = setup({
      openStream: () => new Promise((resolve) => (grant = resolve)),
    })
    const starting = start()
    camera.stop()
    grant(stream)
    await starting
    expect(track.stop).toHaveBeenCalled()
    expect(video.srcObject).toBeNull()
    expect(video.requestVideoFrameCallback).not.toHaveBeenCalled()
  })

  it('stops while the face model is still loading', async () => {
    let loaded!: (reader: ReadFrame) => void
    const { camera, start, track, video } = setup({
      loadReader: () => new Promise((resolve) => (loaded = resolve)),
    })
    const starting = start()
    await Promise.resolve()
    await Promise.resolve()
    camera.stop()
    loaded(noFace)
    await starting
    expect(track.stop).toHaveBeenCalled()
    expect(video.requestVideoFrameCallback).not.toHaveBeenCalled()
  })

  it('stops when the page is hidden', async () => {
    const { start, track, page } = setup()
    await start()
    page.dispatchEvent(new Event('pagehide'))
    expect(track.stop).toHaveBeenCalled()
  })

  it('stops and reports when the face model fails to load', async () => {
    const { start, track, onError } = setup({ loadReader: () => Promise.reject(new Error('404')) })
    await start()
    expect(track.stop).toHaveBeenCalled()
    expect(onError).toHaveBeenCalledWith('failed')
  })

  it('stops the old camera when started again', async () => {
    const { start, track } = setup()
    await start()
    await start()
    expect(track.stop).toHaveBeenCalledTimes(1)
  })

  it('names camera errors', async () => {
    const denied = new DOMException('no', 'NotAllowedError')
    const { start, onError } = setup({ openStream: () => Promise.reject(denied) })
    await start()
    expect(onError).toHaveBeenCalledWith('denied')
    expect(cameraError(new DOMException('', 'NotFoundError'))).toBe('no-camera')
    expect(cameraError(new DOMException('', 'NotReadableError'))).toBe('in-use')
    expect(cameraError(new Error('odd'))).toBe('failed')
  })
})

describe('torch', () => {
  const on = { advanced: [{ torch: true }] }
  const off = { advanced: [{ torch: false }] }

  /** The torch was switched off, then the camera stopped. */
  function expectDark(track: ReturnType<typeof setup>['track']) {
    expect(track.applyConstraints).toHaveBeenLastCalledWith(off)
    const lastOff = Math.max(...track.applyConstraints.mock.invocationCallOrder)
    expect(track.stop.mock.invocationCallOrder[0]).toBeGreaterThan(lastOff)
  }

  it('lights up for a finger only', async () => {
    const finger = setup({}, 'finger')
    await finger.start()
    expect(finger.track.applyConstraints).toHaveBeenCalledWith(on)
    const face = setup()
    await face.start()
    face.camera.stop()
    expect(face.track.applyConstraints).not.toHaveBeenCalled()
  })

  it('goes off on stop', async () => {
    const { camera, start, track } = setup({}, 'finger')
    await start()
    camera.stop()
    expectDark(track)
  })

  it('goes off on error', async () => {
    const { start, track, onError } = setup({ loadReader: () => Promise.reject(new Error('odd')) }, 'finger')
    await start()
    expect(onError).toHaveBeenCalledWith('failed')
    expectDark(track)
  })

  it('goes off when the page is hidden', async () => {
    const { start, track, page } = setup({}, 'finger')
    await start()
    page.dispatchEvent(new Event('pagehide'))
    expectDark(track)
  })

  it('never lights if cancelled while asking permission', async () => {
    let grant!: (stream: MediaStream) => void
    const openStream = () => new Promise<MediaStream>((resolve) => (grant = resolve))
    const { camera, start, stream, track } = setup({ openStream }, 'finger')
    const starting = start()
    camera.stop()
    grant(stream)
    await starting
    expect(track.stop).toHaveBeenCalled()
    expect(track.applyConstraints).not.toHaveBeenCalled()
  })

  it('still runs when the camera refuses the torch', async () => {
    const { start, track, video, onError } = setup({}, 'finger')
    track.applyConstraints.mockRejectedValue(new Error('unsupported'))
    await start()
    expect(video.requestVideoFrameCallback).toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
  })
})

/** An image whose every pixel comes from `color`. */
function image(color: (x: number, y: number) => number[], width = 80, height = 60) {
  const data = new Uint8ClampedArray(4 * width * height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set([...color(x, y), 255], 4 * (y * width + x))
  return { data, width, height }
}

describe('finger frames', () => {
  it.each([
    ['light skin, flash', [250, 90, 60]],
    ['dark skin, flash', [150, 25, 15]],
    ['light skin, room light', [130, 45, 35]],
    ['dark skin, room light', [65, 12, 10]],
    ['flash clipping red and green', [255, 255, 110]],
  ])('sees a finger: %s', (_, color) => {
    expect(readFinger(image(() => color)).finger!.covered).toBe(true)
  })

  it.each([
    ['a white wall', () => [220, 220, 215]],
    ['a blown-out window', () => [255, 255, 255]],
    ['a face', () => [200, 150, 125]],
    ['a red pattern', (x: number) => (x % 20 < 10 ? [220, 40, 30] : [60, 10, 10])],
  ])('sees no finger: %s', (_, color) => {
    expect(readFinger(image(color)).finger!.covered).toBe(false)
  })

  it('measures color in three strips of the center, and the clipped share', () => {
    // The border is blue and must not count; red is clipped in the left half.
    const border = (x: number, y: number) => x < 16 || x >= 64 || y < 12 || y >= 48
    const reading = readFinger(
      image((x, y) => (border(x, y) ? [0, 0, 255] : [x < 40 ? 255 : 201, 60, 20])),
    )
    expect(reading.regions!.map((c) => c.r)).toEqual([255, 228, 201])
    expect(reading.finger!.clipped).toEqual({ r: 0.5, g: 0 })
  })

  it('calls a sudden brightness jump motion', () => {
    let red = 200
    const read = fingerFrames(() => image(() => [red, 60, 20]))
    const video = {} as HTMLVideoElement
    expect(read(video, 0).motion).toBe(0)
    expect(read(video, 1 / 30).motion).toBe(0)
    red = 150
    expect(read(video, 2 / 30).motion).toBeGreaterThan(1.5)
  })
})

describe('meanColor', () => {
  it('averages only the pixels inside the outline', () => {
    // 4 x 4: the left half is red 10, the right half red 200.
    const data = new Uint8ClampedArray(64).map((_, i) => (i % 4 ? 0 : (i / 4) % 4 < 2 ? 10 : 200))
    const image = { data, width: 4, height: 4 }
    const left = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 4 }, { x: 0, y: 4 }]
    expect(meanColor(image, left)).toEqual({ r: 10, g: 0, b: 0 })
    expect(meanColor(image, left.map((p) => ({ x: p.x + 10, y: p.y })))).toBeNull()
  })
})

describe('exposure lock', () => {
  it('is immediate for a finger on a webcam, which would slow down in the dark', async () => {
    const { start, track } = setup({}, 'finger')
    Object.assign(track, { getCapabilities: () => ({ exposureMode: ['manual'] }), getSettings: () => ({}) })
    await start()
    expect(JSON.stringify(track.applyConstraints.mock.calls)).toContain('exposureMode')
  })

  it('waits until the finger has been in place for a moment', async () => {
    const covers = (t: number) => t >= 5 // the finger arrives late
    const color = { r: 200, g: 40, b: 30 }
    const { start, track, video } = setup(
      {
        loadReader: async () => (_, t) => ({
          t,
          regions: [color, color, color],
          motion: 0,
          finger: { covered: covers(t), clipped: { r: 0, g: 0 } },
        }),
      },
      'finger',
    )
    Object.assign(track, { getCapabilities: () => ({ exposureMode: ['manual'] }), getSettings: () => ({ exposureTime: 1000, facingMode: 'environment' }) })
    await start()
    const frameAt = (seconds: number) => {
      const [next] = video.requestVideoFrameCallback.mock.lastCall as unknown as [
        (now: number, frame: object) => void,
      ]
      next(seconds * 1000, {})
    }
    const locked = () => JSON.stringify(track.applyConstraints.mock.calls).includes('exposureMode')

    for (const t of [0, 4, 5, 6.4]) frameAt(t)
    expect(locked()).toBe(false)
    frameAt(6.6)
    expect(locked()).toBe(true)
    // Capped, or a dark lens would hold the camera at 10 frames a second.
    expect(JSON.stringify(track.applyConstraints.mock.calls)).toContain('"exposureTime":330')
  })
})
