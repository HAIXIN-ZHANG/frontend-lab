import { draw, measureDraw, offscreen, readPixels, type Algorithm } from './draw'

export type Setup = { width: number; gridWidth: number; order: Uint16Array; algorithm: Algorithm }
export type Request = Setup | 'draw' | 'sample' | 'pixels'
export type Reply = 'ready' | number | ReturnType<typeof measureDraw> | Uint8ClampedArray<ArrayBuffer> | { error: string }

let ctx: OffscreenCanvasRenderingContext2D
let input: Setup

self.onmessage = ({ data }: MessageEvent<Request>) => {
  try {
    if (data === 'draw') {
      const start = performance.now()
      draw(ctx, input.order, input.algorithm, input.gridWidth)
      self.postMessage(performance.now() - start)
    } else if (data === 'sample') {
      self.postMessage(measureDraw(ctx, input.order, input.algorithm))
    } else if (data === 'pixels') {
      const pixels = readPixels(ctx)
      self.postMessage(pixels, { transfer: [pixels.buffer] })
    } else {
      input = data
      ctx = offscreen(input.width)
      self.postMessage('ready')
    }
  } catch {
    self.postMessage({ error: typeof data === 'object'
      ? 'Could not initialise OffscreenCanvas 2D in the worker.'
      : 'The worker could not draw with OffscreenCanvas.' })
  }
}
