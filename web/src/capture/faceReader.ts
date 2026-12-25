// Finds the face in a video frame and reads the average skin color of the forehead and cheeks.
import { FaceLandmarker } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import type { Color, Sample } from '../signal/pulse'
import type { ReadFrame } from './camera'

export interface FaceReading {
  regions: NonNullable<Sample['regions']>
  center: { x: number; y: number } // video pixels
  width: number // video pixels, cheek to cheek
}

export type ReadFace = (video: HTMLVideoElement, ms: number) => FaceReading | null

type Point = { x: number; y: number }

// Outlines as landmark numbers in MediaPipe's face mesh: forehead above the brows, then each cheek.
const REGIONS = [
  [103, 67, 109, 10, 338, 297, 332, 333, 299, 337, 151, 108, 69, 104],
  [116, 117, 118, 101, 36, 205, 187, 123],
  [345, 346, 347, 330, 266, 425, 411, 352],
]
const SIDES = [234, 454]
const TOP_AND_CHIN = [10, 152]
const CANVAS_WIDTH = 320 // enough skin pixels to average, cheap enough for every frame

/** Even-odd rule: a point is inside if a ray to its right crosses the outline an odd number of times. */
function inside(x: number, y: number, outline: Point[]): boolean {
  let odd = false
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]
    if (a.y > y !== b.y > y && x < a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y)) odd = !odd
  })
  return odd
}

/** Average color of the pixels inside an outline; null if it covers none (face out of frame). */
export function meanColor(image: Pick<ImageData, 'data' | 'width' | 'height'>, outline: Point[]): Color | null {
  const xs = outline.map((p) => p.x)
  const ys = outline.map((p) => p.y)
  let [r, g, b, count] = [0, 0, 0, 0]
  for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(image.height, Math.max(...ys)); y++) {
    for (let x = Math.max(0, Math.floor(Math.min(...xs))); x < Math.min(image.width, Math.max(...xs)); x++) {
      if (!inside(x + 0.5, y + 0.5, outline)) continue
      const i = 4 * (y * image.width + x)
      r += image.data[i]
      g += image.data[i + 1]
      b += image.data[i + 2]
      count++
    }
  }
  return count ? { r: r / count, g: g / count, b: b / count } : null
}

/** Turn face readings into samples. Motion is how fast the face center moves. */
export function faceFrames(readFace: ReadFace): ReadFrame {
  let previous: (FaceReading & { t: number }) | null = null
  return (video, t) => {
    const face = readFace(video, performance.now())
    const motion =
      face && previous && t > previous.t
        ? Math.hypot(face.center.x - previous.center.x, face.center.y - previous.center.y) /
          face.width /
          (t - previous.t)
        : 0
    previous = face && { ...face, t }
    return { t, regions: face?.regions ?? null, motion }
  }
}

/** Load the face model (from our own site) and return a function that reads one frame. */
export async function loadFaceReader(): Promise<ReadFace> {
  const landmarker = await FaceLandmarker.createFromOptions(
    { wasmLoaderPath, wasmBinaryPath },
    {
      baseOptions: { modelAssetPath: `${import.meta.env.BASE_URL}model/face_landmarker.task` },
      runningMode: 'VIDEO',
      numFaces: 1,
    },
  )
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })!

  return (video, ms) => {
    const face = landmarker.detectForVideo(video, ms).faceLandmarks[0]
    if (!face) return null

    const height = Math.round((CANVAS_WIDTH * video.videoHeight) / video.videoWidth)
    if (canvas.width !== CANVAS_WIDTH || canvas.height !== height) {
      canvas.width = CANVAS_WIDTH
      canvas.height = height
    }
    context.drawImage(video, 0, 0, CANVAS_WIDTH, height)
    const image = context.getImageData(0, 0, CANVAS_WIDTH, height)

    const [forehead, left, right] = REGIONS.map((outline) =>
      meanColor(image, outline.map((i) => ({ x: face[i].x * CANVAS_WIDTH, y: face[i].y * height }))),
    )
    if (!forehead || !left || !right) return null

    const point = (i: number) => ({ x: face[i].x * video.videoWidth, y: face[i].y * video.videoHeight })
    const middle = [...SIDES, ...TOP_AND_CHIN].map(point)
    const [a, b] = SIDES.map(point)
    return {
      regions: [forehead, left, right],
      center: {
        x: middle.reduce((sum, p) => sum + p.x, 0) / middle.length,
        y: middle.reduce((sum, p) => sum + p.y, 0) / middle.length,
      },
      width: Math.hypot(a.x - b.x, a.y - b.y),
    }
  }
}
