import { expect, test } from 'vitest'
import { experimentLink, hex, makeOrder, palette, readConfig } from './grid'
import { statistics } from './measure'

test('the palette matches the original nested RGB loops', () => {
  const expected = []
  for (let r = 0; r < 256; r += 8)
    for (let g = 0; g < 256; g += 8)
      for (let b = 0; b < 256; b += 8) expected.push(r, g, b, 255)
  expect(new Set(hex).size).toBe(32768)
  expect(hex[0]).toBe('#000000')
  expect(hex.at(-1)).toBe('#F8F8F8')
  expect([...palette]).toEqual(expected)
})

test('every shuffle is a permutation and leaves the original unchanged', () => {
  const original = makeOrder(null)
  for (const seed of [0, 1, 1234, 83742, 0xffffffff, ...Array.from({length: 64}, (_, i) => i * 5105101)]) {
    const shuffled = makeOrder(seed)
    expect(shuffled.some((value, i) => value !== i)).toBe(true)
    expect(shuffled.sort().every((value, i) => value === i)).toBe(true)
  }
  expect(original.length).toBe(32768)
  expect(original.every((value, i) => value === i)).toBe(true)
})

test('the seed and link reproduce the same experiment', () => {
  expect([...makeOrder(83742).slice(0, 8)]).toEqual([3439, 7862, 23818, 13919, 12649, 28370, 30772, 20635])
  for (const seed of [null, 0, 83742, 0xffffffff]) {
    const config = { width: 1024, method: 'ImageData', seed } as const
    expect(readConfig(experimentLink(config))).toEqual(config)
  }
})

test('invalid hash values cannot set arbitrary dimensions, methods or seeds', () => {
  for (const seed of ['-1', '', '4294967296', 'NaN', '10.5', '1e3']) {
    expect(readConfig('#/rendering?size=999999&method=unknown&seed=' + seed))
      .toEqual({ width: 512, method: 'fillRect', seed: null })
  }
})

test('median and nearest-rank P95 preserve raw sample order', () => {
  const times = Array.from({ length: 30 }, (_, i) => 30 - i)
  expect(statistics(times)).toEqual({ median: 15.5, p95: 29 })
  expect(times[0]).toBe(30)
})

test('worker links carry only valid workload factors, with old URLs still supported', () => {
  const config = { width: 256, method: 'Worker', seed: 0, load: 64 } as const
  expect(readConfig(experimentLink(config))).toEqual(config)
  expect(readConfig('#/rendering?load=100000000').load).toBeUndefined()
  expect(readConfig('#/rendering?method=image-data').method).toBe('ImageData')
})
