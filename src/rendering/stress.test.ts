import { expect, test } from 'vitest'
import { count, loads, makeOrder } from './grid'
import { tileGrid } from './stress'

test.each(loads)('tiles the current permutation without stretching it at %i×', load => {
  const input = makeOrder(83742)
  const { order, width } = tileGrid(input, load)
  expect(order.length).toBe(count * load)
  expect(width * width / 2).toBe(order.length)
  expect(order.every((id, i) => id === input[Math.floor(i / width) % 128 * 256 + i % 256])).toBe(true)
  const frequencies = new Uint16Array(count)
  for (const colour of order) frequencies[colour]++
  expect(frequencies.every(n => n === load)).toBe(true)
  expect(input.every((n, i) => n === makeOrderReference[i])).toBe(true)
})

const makeOrderReference = makeOrder(83742)
