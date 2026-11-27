import createVerovioModule from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'
import { loadScore, ScoreLoadError, type RawScore, type ScoreInput, type Toolkit } from './engine'

export type WorkerRequest = { reqId: number; input: ScoreInput }
export type WorkerResponse =
  { reqId: number; ok: true; score: RawScore } | { reqId: number; ok: false; error: string }

const toolkitPromise = createVerovioModule().then(
  (m) => new VerovioToolkit(m) as unknown as Toolkit,
)

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const { reqId, input } = e.data
  let res: WorkerResponse
  try {
    res = { reqId, ok: true, score: loadScore(await toolkitPromise, input) }
  } catch (err) {
    const error = err instanceof ScoreLoadError ? err.message : 'Not a readable MusicXML score'
    res = { reqId, ok: false, error }
  }
  self.postMessage(res)
}
