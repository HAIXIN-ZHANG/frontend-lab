import { columns, type Method, type Width } from './grid'
import { measureDraw, readPixels, surface } from './draw'
import { createRenderer } from './renderer'

const warmups = 5
export const samples = 30

export function statistics(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return {
    median: (sorted[mid] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2,
    p95: sorted[Math.ceil(sorted.length * .95) - 1],
  }
}

export async function compare(width: Width, order: Uint16Array, signal: AbortSignal, progress: (n: number) => void) {
  const contexts = {
    fillRect: surface(document.createElement('canvas'), width),
    ImageData: surface(document.createElement('canvas'), width),
  }
  const times: Record<Method, number[]> = { fillRect: [], ImageData: [], Worker: [] }
  const withFlushTimes: Record<Method, number[]> = { fillRect: [], ImageData: [], Worker: [] }
  function summary(method: Method) {
    return { ...statistics(times[method]), withFlushMedian: statistics(withFlushTimes[method]).median }
  }
  const roundTrips: number[] = []
  const worker = await createRenderer({ width, order, gridWidth: columns, algorithm: 'ImageData' }, signal)
    .catch(() => { signal.throwIfAborted(); return null })
  const engines: Method[] = worker ? ['fillRect', 'ImageData', 'Worker'] : ['fillRect', 'ImageData']
  try {
    for (let i = -warmups; i < samples; i++) {
      await new Promise(requestAnimationFrame)
      signal.throwIfAborted()
      // Rotate the starting position for equal representation across the 30 rounds.
      for (const method of engines) {
        const start = performance.now()
        const sample = method === 'Worker'
          ? await worker!.sample()
          : measureDraw(contexts[method], order, method)
        if (i >= 0) {
          if (method === 'Worker') roundTrips.push(performance.now() - start)
          times[method].push(sample.submit)
          withFlushTimes[method].push(sample.withFlush)
        }
      }
      engines.push(engines.shift()!)
      if (i >= 0) progress(i + 1)
    }
    const a = readPixels(contexts.fillRect)
    const b = readPixels(contexts.ImageData)
    const c = await worker?.pixels()
    return {
      match: a.every((v, i) => v === b[i] && (!c || v === c[i])),
      warmups, samples, times, withFlushTimes, roundTrips,
      stats: {
        fillRect: summary('fillRect'), ImageData: summary('ImageData'),
        Worker: worker ? summary('Worker') : null,
      },
    }
  } finally {
    worker?.close()
  }
}
export type Comparison = Awaited<ReturnType<typeof compare>>
