import { columns, hex, palette, type Method, type Width } from './grid'

export function surface(canvas: HTMLCanvasElement, width: Width) {
  canvas.width = width
  canvas.height = width / 2
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D is unavailable in this browser.')
  return context
}

export type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Algorithm = Exclude<Method, 'Worker'>

export function draw(ctx: Context, order: Uint16Array, method: Algorithm, gridWidth = columns) {
  const { width, height } = ctx.canvas
  const scale = width / gridWidth
  if (method === 'fillRect') {
    for (let i = 0; i < order.length; i++) {
      ctx.fillStyle = hex[order[i]]
      ctx.fillRect((i % gridWidth) * scale, Math.floor(i / gridWidth) * scale, scale, scale)
    }
    return
  }

  const image = ctx.createImageData(width, height)
  const pixels = image.data
  for (let i = 0; i < order.length; i++) {
    const colour = order[i] * 4
    const x = (i % gridWidth) * scale
    const y = Math.floor(i / gridWidth) * scale
    for (let row = y; row < y + scale; row++) {
      let p = (row * width + x) * 4
      for (let col = 0; col < scale; col++) {
        pixels[p++] = palette[colour]
        pixels[p++] = palette[colour + 1]
        pixels[p++] = palette[colour + 2]
        pixels[p++] = 255
      }
    }
  }
  ctx.putImageData(image, 0, 0)
}

// The same draw and clock boundaries run on both threads, only in the benchmark.
export function measureDraw(ctx: Context, order: Uint16Array, method: Algorithm) {
  const start = performance.now()
  draw(ctx, order, method)
  const submit = performance.now() - start
  ctx.getImageData(0, 0, 1, 1)
  return { submit, withFlush: performance.now() - start }
}

export function offscreen(width: number) {
  const context = new OffscreenCanvas(width, width / 2).getContext('2d')
  if (!context) throw new Error('OffscreenCanvas 2D is unavailable.')
  return context
}

export function readPixels(ctx: Context) {
  return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
