// Finds the face in a video frame and reads the average skin color of the forehead and cheeks.
import { FaceLandmarker } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import type { Color, Sample } from '../signal/pulse'
import type { ReadFrame } from './camera'

/** Forehead, left cheek, right cheek, nose, chin; and where the face is. */
export type FaceReading = Required<Pick<Sample, 'face'>> & { regions: Color[] }

export type ReadFace = (video: HTMLVideoElement, ms: number) => FaceReading | null

type Point = { x: number; y: number }

// Outlines as landmark numbers in MediaPipe's face mesh: forehead above the brows, each cheek, nose, chin.
const REGIONS = [
  [103, 67, 109, 10, 338, 297, 332, 333, 299, 337, 151, 108, 69, 104],
  [116, 117, 118, 101, 36, 205, 187, 123],
  [345, 346, 347, 330, 266, 425, 411, 352],
  [6, 197, 195, 5, 4, 45, 220, 115, 131, 198, 236, 174, 351, 419, 456, 420, 360, 344, 440, 275],
  [18, 83, 182, 106, 204, 211, 208, 199, 428, 431, 424, 335, 406, 313],
]
const SIDES = [234, 454]
const TOP_AND_CHIN = [10, 152]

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
  let previous: { face: FaceReading['face']; t: number } | null = null
  return (video, t) => {
    const reading = readFace(video, performance.now())
    if (!reading) {
      previous = null
      return { t, regions: null, motion: 0 }
    }
    const { face } = reading
    const motion =
      previous && t > previous.t
        ? Math.hypot(face.x - previous.face.x, face.y - previous.face.y) / face.width / (t - previous.t)
        : 0
    previous = { face, t }
    return { ...reading, t, motion }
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

    // Full resolution: averaging more pixels is what lifts a change of under 1% above camera noise.
    const { videoWidth: width, videoHeight: height } = video
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height })
    context.drawImage(video, 0, 0)
    const image = context.getImageData(0, 0, width, height)
    const point = (i: number) => ({ x: face[i].x * width, y: face[i].y * height })

    const regions = REGIONS.map((outline) => meanColor(image, outline.map(point)))
    if (!regions.every((color) => color !== null)) return null

    const [left, right, top, chin] = [...SIDES, ...TOP_AND_CHIN].map(point)
    return {
      regions,
      face: {
        x: ((left.x + right.x + top.x + chin.x) / 4 - width / 2) / height,
        y: (left.y + right.y + top.y + chin.y) / 4 / height - 0.5,
        width: Math.hypot(left.x - right.x, left.y - right.y) / height,
      },
    }
  }
}
