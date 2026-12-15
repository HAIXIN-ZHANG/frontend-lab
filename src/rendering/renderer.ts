import type { Reply, Request, Setup } from './render.worker'

// Keep setup failures for this page only, across board, benchmark and stress remounts.
let workerIssue = typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function'
  ? 'This comparison requires Web Worker and OffscreenCanvas support.' : ''
let mainCanvasIssue = ''
const listeners = new Set<() => void>()

export function subscribeToSupport(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function stressIssue() {
  return workerIssue || mainCanvasIssue
}

export function reportMainCanvasFailure() {
  mainCanvasIssue = 'Could not initialise OffscreenCanvas 2D on the main thread.'
  listeners.forEach(notify => notify())
}

// One dedicated worker per board update or experiment. Requests are strictly sequential.
export async function createRenderer(input: Setup, signal: AbortSignal) {
  signal.throwIfAborted()
  if (workerIssue) throw new Error(workerIssue)
  let worker: Worker
  try {
    worker = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    workerIssue = 'Could not start the rendering worker.'
    listeners.forEach(notify => notify())
    throw new Error(workerIssue)
  }
  let rejectPending: ((error: Error) => void) | undefined
  function close() {
    worker.terminate()
    signal.removeEventListener('abort', close)
    rejectPending?.(new DOMException('Stopped', 'AbortError'))
  }
  signal.addEventListener('abort', close, { once: true })

  async function request(message: Request) {
    signal.throwIfAborted()
    if (rejectPending) throw new Error('Worker is busy.')
    let timeout: number | undefined
    try {
      return await new Promise<Reply>((resolve, reject) => {
        rejectPending = reject
        worker.onmessage = ({ data }: MessageEvent<Reply>) => {
          if (typeof data === 'object' && 'error' in data) reject(new Error(data.error))
          else resolve(data)
        }
        worker.onerror = worker.onmessageerror = () => reject(new Error('Could not load or communicate with the rendering worker.'))
        timeout = window.setTimeout(() => reject(new Error('Worker timed out.')), 15000)
        // Structured clone keeps the live board's order intact and only runs once per setup.
        worker.postMessage(message)
      })
    } finally {
      clearTimeout(timeout)
      rejectPending = undefined
    }
  }

  try {
    if (await request(input) !== 'ready') throw new Error('Worker setup returned an unexpected reply.')
  } catch (error) {
    close()
    signal.throwIfAborted()
    workerIssue = error instanceof Error ? error.message : 'Worker setup failed.'
    listeners.forEach(notify => notify())
    throw error
  }
  return {
    close,
    async sample() {
      const result = await request('sample')
      if (typeof result !== 'object' || !('withFlush' in result)) throw new Error('Missing benchmark sample.')
      return result
    },
    async draw() {
      const elapsed = await request('draw')
      if (typeof elapsed !== 'number') throw new Error('Missing draw duration.')
      return elapsed
    },
    async pixels() {
      const pixels = await request('pixels')
      if (!(pixels instanceof Uint8ClampedArray)) throw new Error('Missing worker pixels.')
      return pixels
    },
  }
}
