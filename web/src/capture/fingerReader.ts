// Reads a fingertip pressed on the lens: average color of the middle of the frame. No model needed.
import type { Color, Sample } from '../signal/pulse'
import type { ReadFrame } from './camera'

type Image = Pick<ImageData, 'data' | 'width' | 'height'>

const WIDTH = 80 // a finger has no detail to keep, so a tiny picture is enough
const HEIGHT = 60
const EDGE = 0.2 // share of each side to ignore; the flash and the fingertip's edge distort it
const CEILING = 254 // of 255; a pixel here may have lost its pulse
// Light through a finger is red whatever the skin tone, with or without a flash. Skin seen from
// outside has red only about 1.3 times green.
const RED_OVER_OTHERS = 1.5
// Spread of red across the frame, as a share of its mean. Loose, because on many phones the light
// sits to one side of the lens, so one side of the finger is far brighter.
const MAX_VARIATION = 0.7
// A finger on the lens is far out of focus, so brightness changes gently. A lamp in a room does not.
const BLOCK = 4 // pixels; averaging a block hides camera noise
const MAX_STEP = 0.3 // change of red between neighboring blocks, as a share of the mean

/** Largest change of red between neighboring blocks inside the given area. */
function largestStep({ data, width }: Image, left: number, top: number, right: number, bottom: number) {
  const block = (x0: number, y0: number) => {
    let sum = 0
    for (let y = y0; y < y0 + BLOCK; y++) for (let x = x0; x < x0 + BLOCK; x++) sum += data[4 * (y * width + x)]
    return sum / BLOCK ** 2
  }
  let largest = 0
  for (let y = top; y + BLOCK <= bottom; y += BLOCK) {
    for (let x = left; x + BLOCK <= right; x += BLOCK) {
      const here = block(x, y)
      if (x + 2 * BLOCK <= right) largest = Math.max(largest, Math.abs(block(x + BLOCK, y) - here))
      if (y + 2 * BLOCK <= bottom) largest = Math.max(largest, Math.abs(block(x, y + BLOCK) - here))
    }
  }
  return largest
}

/** Color of three side-by-side strips, whether a finger covers the lens, and how much is clipped. */
export function readFinger(image: Image): Omit<Sample, 't' | 'motion'> {
  const { data, width, height } = image
  const left = Math.round(width * EDGE)
  const right = width - left
  const top = Math.round(height * EDGE)
  const bottom = height - top
  const sums = [0, 1, 2].map(() => ({ r: 0, g: 0, b: 0, count: 0 }))
  let [squares, clippedRed, clippedGreen] = [0, 0, 0]

  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const i = 4 * (y * width + x)
      const strip = sums[Math.floor((3 * (x - left)) / (right - left))]
      strip.r += data[i]
      strip.g += data[i + 1]
      strip.b += data[i + 2]
      strip.count++
      squares += data[i] ** 2
      if (data[i] >= CEILING) clippedRed++
      if (data[i + 1] >= CEILING) clippedGreen++
    }
  }

  const regions = sums.map(({ r, g, b, count }): Color => ({ r: r / count, g: g / count, b: b / count }))
  const pixels = (right - left) * (bottom - top)
  const total = (c: keyof Color) => sums.reduce((sum, strip) => sum + strip[c], 0) / pixels
  const [r, g, b] = [total('r'), total('g'), total('b')]
  const variation = Math.sqrt(Math.max(0, squares / pixels - r ** 2)) / (r || 1)
  // A strong flash can push green up to red's ceiling, so clipped red only has to beat blue.
  const red = r >= RED_OVER_OTHERS * b && (r >= RED_OVER_OTHERS * g || r >= CEILING - 4)

  const smooth = variation <= MAX_VARIATION && largestStep(image, left, top, right, bottom) <= MAX_STEP * r

  return {
    regions: regions as [Color, Color, Color],
    finger: {
      covered: red && smooth,
      clipped: { r: clippedRed / pixels, g: clippedGreen / pixels },
    },
  }
}

/** Draw the current video frame small and return its pixels. */
function frameGrabber() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  return (video: HTMLVideoElement): Image => {
    context.drawImage(video, 0, 0, WIDTH, HEIGHT)
    return context.getImageData(0, 0, WIDTH, HEIGHT)
  }
}

/** Samples from a finger. Motion is a sudden change of brightness: a finger shifting or pressing. */
export function fingerFrames(grab: (video: HTMLVideoElement) => Image = frameGrabber()): ReadFrame {
  let previous: { t: number; level: number } | undefined
  return (video, t) => {
    const reading = readFinger(grab(video))
    const level = reading.regions!.reduce((sum, c) => sum + c.r + c.g + c.b, 0)
    const motion =
      previous && t > previous.t
        ? Math.abs(level - previous.level) / (previous.level || 1) / (t - previous.t)
        : 0
    previous = { t, level }
    return { ...reading, t, motion }
  }
}
