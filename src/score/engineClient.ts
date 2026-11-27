import type { RawScore, ScoreInput } from './engine'
import type { WorkerRequest, WorkerResponse } from './verovio.worker'

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, { resolve: (s: RawScore) => void; reject: (e: Error) => void }>()

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./verovio.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const res = e.data
      const p = pending.get(res.reqId)
      if (!p) return
      pending.delete(res.reqId)
      if (res.ok) p.resolve(res.score)
      else p.reject(new Error(res.error))
    }
  }
  return worker
}

/** Engrave a score with Verovio in a Web Worker. Rejects with a readable message for invalid files. */
export function engraveScore(input: ScoreInput): Promise<RawScore> {
  const reqId = nextId++
  return new Promise((resolve, reject) => {
    pending.set(reqId, { resolve, reject })
    const msg: WorkerRequest = { reqId, input }
    getWorker().postMessage(msg)
  })
}

/** Start loading the Verovio WASM early so the first score opens faster. */
export function warmUpEngine(): void {
  getWorker()
}
