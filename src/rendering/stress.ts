import { columns, count, type Load } from './grid'
import { draw, offscreen, readPixels } from './draw'
import { createRenderer, reportMainCanvasFailure } from './renderer'
import { statistics } from './measure'

export const threads = ['Main', 'Worker'] as const
export type Thread = typeof threads[number]
export const rounds = 6

export function tileGrid(order: Uint16Array, load: Load) {
  const width = columns * Math.sqrt(load)
  const tiled = new Uint16Array(count * load)
  for (let offset = 0; offset < tiled.length; offset += columns) {
    const row = Math.floor(offset / width) * columns % count
    tiled.set(order.subarray(row, row + columns), offset)
  }
  return { width, order: tiled }
}

function frame() {
  return new Promise<number>(resolve => requestAnimationFrame(() => resolve(performance.now())))
}

// Observe the main event loop from just before dispatch to the first frame after completion.
// Include frames that happen while the worker is busy, not the idle wait between samples.
async function sample(work: () => number | Promise<number>, signal: AbortSignal) {
  let previous = await frame()
  signal.throwIfAborted()
  const gaps: number[] = []
  let done = false
  async function observe() {
    do {
      const now = await frame()
      gaps.push(now - previous)
      previous = now
    } while (!done && !signal.aborted)
  }
  const observed = observe()
  const start = performance.now()
  try {
    const drawMs = await work()
    const elapsedMs = performance.now() - start
    done = true
    await observed
    signal.throwIfAborted()
    return { drawMs, elapsedMs, gaps }
  } finally {
    done = true
  }
}

type Sample = Awaited<ReturnType<typeof sample>>

function summarise(samples: Sample[]) {
  const gaps = samples.flatMap(s => s.gaps)
  return {
    draw: statistics(samples.map(s => s.drawMs)),
    elapsed: statistics(samples.map(s => s.elapsedMs)),
    maxGap: Math.max(...gaps),
    samples,
  }
}

export async function stressTest(
  order: Uint16Array, load: Load, signal: AbortSignal,
  progress: (thread: Thread, completed: number) => void,
) {
  const grid = tileGrid(order, load)
  let main: OffscreenCanvasRenderingContext2D
  try {
    main = offscreen(grid.width)
  } catch (error) {
    reportMainCanvasFailure()
    throw error
  }
  const worker = await createRenderer({ ...grid, gridWidth: grid.width, algorithm: 'fillRect' }, signal)
  const run = {
    Main: () => {
      const start = performance.now()
      draw(main, grid.order, 'fillRect', grid.width)
      return performance.now() - start
    },
    Worker: worker.draw,
  }
  const times: Record<Thread, Sample[]> = { Main: [], Worker: [] }
  try {
    for (const thread of threads) {
      await frame()
      signal.throwIfAborted()
      progress(thread, 0)
      await run[thread]()
    }
    // Two equal blocks on each thread, reversing order for the second pair.
    let completed = 0
    for (const thread of ['Main', 'Worker', 'Worker', 'Main'] as const) {
      for (let n = 0; n < rounds / 2; n++) {
        progress(thread, completed)
        times[thread].push(await sample(run[thread], signal))
        completed++
      }
    }
    progress('Main', completed)
    const pixels = await worker.pixels()
    signal.throwIfAborted()
    const reference = readPixels(main)
    let match = reference.length === pixels.length
    for (let i = 0; match && i < reference.length; i++) match = reference[i] === pixels[i]
    return {
      width: grid.width, height: grid.width / 2, cells: grid.order.length, uniqueColours: count,
      load, method: 'fillRect', warmups: 1, rounds, match,
      Main: summarise(times.Main), Worker: summarise(times.Worker),
    }
  } finally {
    worker.close()
  }
}

export type StressResult = Awaited<ReturnType<typeof stressTest>>
