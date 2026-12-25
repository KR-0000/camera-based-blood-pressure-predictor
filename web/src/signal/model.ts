// Runs the exported networks in the browser. ONNX Runtime's .wasm file is bundled with our site.
import * as ort from 'onnxruntime-web/wasm'
import { preprocess, SAMPLES } from './preprocess'

export interface Pressure {
  sbp: number // mmHg
  dbp: number
}

// Threads need special server headers, and the model is small enough not to need them.
ort.env.wasm.numThreads = 1

/** Open the model on first use and return a function that runs it. Tests supply their own opener. */
export function createEstimator(openModel: () => Promise<ort.InferenceSession>) {
  let session: Promise<ort.InferenceSession> | undefined

  return async function estimate(raw: Float32Array): Promise<Pressure> {
    const input = new ort.Tensor('float32', preprocess(raw), [1, 3, SAMPLES])
    session ??= openModel().catch((error) => {
      session = undefined // so a failed download can be retried
      throw error
    })
    const { pressure } = await (await session).run({ waveforms: input })
    const [sbp, dbp] = pressure.data as Float32Array
    return { sbp, dbp }
  }
}

export const estimate = createEstimator(() =>
  ort.InferenceSession.create(`${import.meta.env.BASE_URL}model/bp.onnx`),
)
