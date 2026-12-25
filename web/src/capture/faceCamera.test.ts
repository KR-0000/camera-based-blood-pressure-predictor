import { describe, expect, it, vi } from 'vitest'
import { cameraError, createFaceCamera, type Browser } from './faceCamera'
import { meanColor, type ReadFace } from './faceReader'

function setup(overrides: Partial<Browser> = {}) {
  const track = { stop: vi.fn(), addEventListener: vi.fn() }
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream
  const video = {
    srcObject: null as MediaStream | null,
    play: async () => {},
    requestVideoFrameCallback: vi.fn(() => 7),
    cancelVideoFrameCallback: vi.fn(),
  }
  const page = new EventTarget()
  const onError = vi.fn()
  const camera = createFaceCamera(vi.fn(), onError, {
    openStream: async () => stream,
    loadReader: async () => (() => null) as ReadFace,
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
    let loaded!: (reader: ReadFace) => void
    const { camera, start, track, video } = setup({
      loadReader: () => new Promise((resolve) => (loaded = resolve)),
    })
    const starting = start()
    await Promise.resolve()
    await Promise.resolve()
    camera.stop()
    loaded(() => null)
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
