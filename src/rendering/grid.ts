// RGB order and cell geometry adapted from pictureEngine.ts at 106cbe8. See docs/migration.md.
export const columns = 256
export const rows = 128
export const count = columns * rows
export const sizes = [256, 512, 1024] as const
export const methods = ['fillRect', 'ImageData', 'Worker'] as const
export const loads = [1, 4, 16, 64] as const
export type Load = typeof loads[number]
export type Width = typeof sizes[number]
export type Method = typeof methods[number]
export type Config = { width: Width; method: Method; seed: number | null; load?: Load }

export const palette = new Uint8ClampedArray(count * 4)
export const hex = Array.from({ length: count }, (_, i) => {
  const r = (i >> 10) * 8
  const g = ((i >> 5) & 31) * 8
  const b = (i & 31) * 8
  palette.set([r, g, b, 255], i * 4)
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0').toUpperCase()
})

export function makeOrder(seed: number | null) {
  const order = Uint16Array.from({ length: count }, (_, i) => i)
  if (seed === null) return order

  // Mulberry32, followed by Fisher–Yates. Changing either breaks shared experiments.
  let state = seed
  for (let i = count - 1; i > 0; i--) {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    const fraction = ((t ^ (t >>> 14)) >>> 0) / 4294967296
    const j = Math.floor(fraction * (i + 1))
    const tmp = order[i]
    order[i] = order[j]
    order[j] = tmp
  }
  return order
}

export function parseSeed(value: string | null) {
  return value && /^\d{1,10}$/.test(value) && Number(value) <= 0xffffffff ? Number(value) : null
}

export function readConfig(hash: string): Config {
  const query = new URLSearchParams(hash.split('?')[1])
  const load = loads.find(n => String(n) === query.get('load'))
  return {
    width: sizes.find(n => String(n) === query.get('size')) ?? 512,
    method: query.get('method') === 'worker' ? 'Worker' : query.get('method') === 'image-data' ? 'ImageData' : 'fillRect',
    seed: parseSeed(query.get('seed')),
    ...(load && { load }),
  }
}

export function experimentLink({ width, method, seed, load }: Config) {
  const query = new URLSearchParams({
    size: String(width), method: method === 'Worker' ? 'worker' : method === 'fillRect' ? 'fill-rect' : 'image-data',
  })
  if (seed !== null) query.set('seed', String(seed))
  if (load) query.set('load', String(load))
  return '#/rendering?' + query
}
