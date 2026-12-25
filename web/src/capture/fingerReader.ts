// Reads a fingertip pressed on the lens: average color of 12 patches in the middle of the frame. No model needed.
import type { Color, Sample } from '../signal/pulse'
import type { ReadFrame } from './camera'

type Image = Pick<ImageData, 'data' | 'width' | 'height'>

const EDGE = 0.2 // share of each side to ignore; the flash and the fingertip's edge distort it
const [COLUMNS, ROWS] = [12, 9] // small blocks, to see how smooth the picture is
const PATCH = 3 // blocks per side of a patch, which gives 4 x 3 patches
const CEILING = 250 // of 255; an average this high means red is at the camera's limit
// Light through a finger is red whatever the skin tone, with or without a flash. Skin seen from
// outside has red only about 1.3 times green.
const RED_OVER_OTHERS = 1.5
// A finger on the lens is far out of focus, so brightness changes gently. A lamp in a room does not.
const MAX_STEP = 0.3 // change of red between neighboring blocks, as a share of the mean

const mean = (colors: Color[]): Color => {
  const total = (c: keyof Color) => colors.reduce((sum, color) => sum + color[c], 0) / colors.length
  return { r: total('r'), g: total('g'), b: total('b') }
}

/** Average color of each block, row by row. Every pixel counts: that is what hides camera noise. */
function readBlocks({ data, width, height }: Image): Color[] {
  const x = Array.from({ length: COLUMNS + 1 }, (_, i) => Math.round(width * (EDGE + ((1 - 2 * EDGE) * i) / COLUMNS)))
  const y = Array.from({ length: ROWS + 1 }, (_, i) => Math.round(height * (EDGE + ((1 - 2 * EDGE) * i) / ROWS)))
  return Array.from({ length: COLUMNS * ROWS }, (_, block) => {
    const [column, row] = [block % COLUMNS, Math.floor(block / COLUMNS)]
    let [r, g, b] = [0, 0, 0]
    for (let v = y[row]; v < y[row + 1]; v++) {
      for (let u = x[column]; u < x[column + 1]; u++) {
        const i = 4 * (v * width + u)
        r += data[i]
        g += data[i + 1]
        b += data[i + 2]
      }
    }
    const count = (x[column + 1] - x[column]) * (y[row + 1] - y[row])
    return { r: r / count, g: g / count, b: b / count }
  })
}

/** Color of 4 x 3 patches, and whether a finger covers the lens. */
export function readFinger(image: Image): Omit<Sample, 't' | 'motion'> {
  const blocks = readBlocks(image)
  let step = 0 // the largest change between neighbors
  blocks.forEach(({ r }, i) => {
    if ((i + 1) % COLUMNS) step = Math.max(step, Math.abs(blocks[i + 1].r - r))
    if (i + COLUMNS < blocks.length) step = Math.max(step, Math.abs(blocks[i + COLUMNS].r - r))
  })

  const patches: Color[][] = Array.from({ length: (COLUMNS * ROWS) / PATCH ** 2 }, () => [])
  blocks.forEach((color, i) => {
    const [column, row] = [i % COLUMNS, Math.floor(i / COLUMNS)]
    patches[Math.floor(row / PATCH) * (COLUMNS / PATCH) + Math.floor(column / PATCH)].push(color)
  })

  const { r, g, b } = mean(blocks)
  // A strong flash can push green up to red's ceiling, so clipped red only has to beat blue.
  const red = r >= RED_OVER_OTHERS * b && (r >= RED_OVER_OTHERS * g || r >= CEILING)
  return { regions: patches.map(mean), finger: { covered: red && step <= MAX_STEP * r } }
}

/** The current video frame at full size. A browser shrinking it would skip pixels and keep the noise. */
function frameGrabber() {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  return (video: HTMLVideoElement): Image => {
    const { videoWidth: width, videoHeight: height } = video
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height })
    context.drawImage(video, 0, 0)
    return context.getImageData(0, 0, width, height)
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
