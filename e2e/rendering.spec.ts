import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// Read every backing pixel independently of the application's order and renderer code.
async function pixels(page: Page, expectedWidth: number) {
  return page.locator('canvas').evaluate((canvas: HTMLCanvasElement, width) => {
    if (canvas.width !== width || canvas.height !== width / 2) throw Error('Incorrect bitmap size')
    const bytes = canvas.getContext('2d')!.getImageData(0, 0, width, width / 2).data
    const scale = width / 256
    const cells = new Int32Array(32768).fill(-1)
    for (let y = 0; y < width / 2; y++) {
      for (let x = 0; x < width; x++) {
        const p = (y * width + x) * 4
        const [r, g, b, a] = [bytes[p], bytes[p + 1], bytes[p + 2], bytes[p + 3]]
        if (a !== 255 || r % 8 || g % 8 || b % 8) throw Error('Invalid pixel')
        const cell = Math.floor(y / scale) * 256 + Math.floor(x / scale)
        const id = (r * 1024 + g * 32 + b) / 8
        if (cells[cell] !== -1 && cells[cell] !== id) throw Error('Non-uniform cell')
        cells[cell] = id
      }
    }
    if (new Set(cells).size !== 32768 || cells.includes(-1)) throw Error('Missing colours')
    return { ordered: cells.every((n, i) => n === i), pattern: cells.join(',') }
  }, expectedWidth)
}

test('initial rendering, shuffle, all bitmap sizes and methods, reset', async ({ page }) => {
  await page.goto('/')
  expect((await pixels(page, 512)).ordered).toBe(true)
  await page.getByRole('button', { name: 'Shuffle', exact: true }).click()
  const shuffled = await pixels(page, 512)
  expect(shuffled.ordered).toBe(false)
  for (const size of [256, 512, 1024]) {
    await page.getByText(String(size), { exact: true }).click()
    for (const method of ['fillRect', 'Worker', 'ImageData']) {
      await page.getByText(method, { exact: true }).first().click()
      await expect(page.getByRole('radio', { name: method })).toBeChecked()
      await expect(page.locator("canvas")).toHaveAttribute("aria-busy", "false")
      await expect(page.getByText(/Worker unavailable/)).toHaveCount(0)
      expect((await pixels(page, size)).pattern === shuffled.pattern).toBe(true)
    }
  }
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(page.getByRole('radio', { name: 'ImageData' })).toBeChecked()
  expect((await pixels(page, 1024)).ordered).toBe(true)
})

test('share and reload a seed, then decode the real PNG download', async ({ page, context }) => {
  await page.goto('/#/rendering?size=1024&method=image-data')
  const seed = page.getByLabel('Shuffle seed')
  await seed.fill('0')
  await seed.press('Enter')
  await expect(page).toHaveURL(/seed=0$/)
  const before = await pixels(page, 1024)
  expect(before.ordered).toBe(false)
  // Keep the system clipboard intact in the test.
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async (text: string) => { document.body.dataset.link = text } },
  }))
  await page.getByRole('button', { name: 'Share experiment' }).click()
  const link = await page.locator('body').getAttribute('data-link')
  expect(link).toBe(page.url())
  const other = await context.newPage()
  await other.goto(link!)
  expect((await pixels(other, 1024)).pattern === before.pattern).toBe(true)
  const pending = other.waitForEvent('download')
  await other.getByRole('button', { name: 'Export PNG' }).click()
  const file = await pending
  const encoded = (await readFile(await file.path())).toString('base64')
  expect(encoded.startsWith('iVBORw0KGgo')).toBe(true)
  const match = await other.locator('canvas').evaluate(async (canvas: HTMLCanvasElement, png) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + png
    await image.decode()
    if (image.width !== 1024 || image.height !== 512) return false
    const copy = document.createElement('canvas')
    copy.width = image.width
    copy.height = image.height
    const ctx = copy.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    const original = canvas.getContext('2d')!.getImageData(0, 0, 1024, 512).data
    return ctx.getImageData(0, 0, 1024, 512).data.every((v, i) => v === original[i])
  }, encoded)
  expect(match).toBe(true)
})

test('benchmark does not mutate the board, verifies pixels and exports all samples', async ({ page }) => {
  await page.goto('/#/rendering?seed=83742')
  const before = await pixels(page, 512)
  await page.getByRole('button', { name: 'Run benchmark' }).click()
  await expect(page.getByText('Pixel match')).toBeVisible({ timeout: 15000 })
  expect((await pixels(page, 512)).pattern === before.pattern).toBe(true)
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export JSON' }).click()
  const report = JSON.parse(await readFile(await (await pending).path(), 'utf8'))
  expect(report.seed).toBe(83742)
  expect(report.roundTrips).toHaveLength(30)
  expect(report.match).toBe(true)
  await expect(page.getByText('With flush median', { exact: true })).toBeVisible()
  for (const name of ['fillRect', 'Worker', 'ImageData']) {
    expect(report.times[name]).toHaveLength(30)
    expect(report.stats[name].median).toBeGreaterThanOrEqual(0)
    const totals: number[] = report.withFlushTimes[name]
    expect(totals).toHaveLength(30)
    expect(totals.every((ms, i) => ms >= report.times[name][i])).toBe(true)
    const sorted = [...totals].sort((a, b) => a - b)
    expect(report.stats[name].withFlushMedian).toBe((sorted[14] + sorted[15]) / 2)
  }
  console.log('Measured sample (ms)', report.stats)
  await page.getByText('256', { exact: true }).click()
  await expect(page.getByText('Pixel match')).toHaveCount(0)
})

test('inspect a cell, expand and exit, reject bad seeds and fit narrow windows', async ({ page, isMobile }) => {
  await page.goto('/')
  const canvas = page.locator('canvas')
  if (isMobile) await canvas.tap({ position: { x: 12, y: 12 } })
  else await canvas.click({ position: { x: 12, y: 12 } })
  await expect(page.getByRole('button', { name: 'Pin pixel' })).toHaveAttribute('aria-pressed', 'true')
  const copy = page.getByRole('button', { name: /^Copy #/ })
  const value = await copy.innerText()
  await canvas.press('ArrowRight')
  expect(await copy.innerText()).not.toBe(value)
  await page.getByRole('button', { name: 'Expand board' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect((await pixels(page, 512)).ordered).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByLabel('Shuffle seed').fill('-1')
  await expect(page.getByRole('alert')).toBeVisible()
  for (const width of [320, 360, 390, 768, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('navigation, notes, keyboard controls and stopping a run', async ({ page, isMobile }) => {
  await page.goto('/')
  async function go(label: string) {
    if (isMobile) await page.getByRole('button', { name: 'Navigation' }).click()
    await page.getByRole('navigation').getByRole('button', { name: label }).click()
  }
  await go('Engineering notes')
  await expect(page.locator('#notes')).toBeFocused()
  await page.getByText('How does the benchmark work?').click()
  await expect(page.getByText(/After five warm-ups/)).toBeVisible()
  await go('Playground')
  const shuffle = page.getByRole('button', { name: 'Shuffle', exact: true })
  await expect(shuffle).toBeInViewport()
  await shuffle.focus()
  await page.keyboard.press('Enter')
  await expect(shuffle).toBeFocused()
  const input = page.getByLabel('Shuffle seed')
  await input.fill('83742')
  await page.getByRole('button', { name: 'Apply seed' }).click()
  await expect(page).toHaveURL(/seed=83742$/)
  await go('Benchmark')
  await expect(page.locator('#benchmark')).toBeFocused()
  await page.getByRole('button', { name: 'Run benchmark' }).click()
  await page.getByRole('button', { name: /Stop/ }).click()
  await expect(page.getByRole('button', { name: 'Run benchmark' })).toBeEnabled()
  await expect(page.getByText('Pixel match')).toHaveCount(0)
})

test('rapid worker switches preserve the latest seed and output', async ({ page }) => {
  await page.goto('/#/rendering?size=1024&method=worker&seed=83742')
  const canvas = page.locator('canvas')
  await expect(canvas).toHaveAttribute('aria-busy', 'false')
  const original = await pixels(page, 1024)
  await page.getByRole('button', { name: 'Shuffle', exact: true }).click()
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(canvas).toHaveAttribute('aria-busy', 'false')
  expect((await pixels(page, 1024)).ordered).toBe(true)
  await page.getByLabel('Shuffle seed').fill('83742')
  await page.getByRole('button', { name: 'Apply seed' }).click()
  await expect(page.getByRole('button', { name: 'Export PNG' })).toBeEnabled()
  expect((await pixels(page, 1024)).pattern === original.pattern).toBe(true)
  await expect(page.getByText(/Worker unavailable/)).toHaveCount(0)
})

test('stress test measures both threads, validates pixels and preserves the board', async ({ page, isMobile }) => {
  test.setTimeout(90000)
  await page.goto('/#/rendering?size=512&seed=83742&load=1')
  const panel = page.locator('#stress')
  const before = await pixels(page, 512)
  for (const load of isMobile ? [1, 4] : [1, 4, 16, 64]) {
    await panel.locator('input[value="' + load + '"]').check()
    await expect(page).toHaveURL(new RegExp('load=' + load + '$'))
    await panel.getByRole('button', { name: 'Run stress test' }).click()
    await expect(page.getByRole('button', { name: 'Run benchmark' })).toBeDisabled()
    await expect(panel.getByText('Pixel match')).toBeVisible({ timeout: 35000 })
    await expect(page.getByRole('button', { name: 'Run benchmark' })).toBeEnabled()
    const pending = page.waitForEvent('download')
    await panel.getByRole('button', { name: 'Export JSON' }).click()
    const report = JSON.parse(await readFile(await (await pending).path(), 'utf8'))
    expect(report.match).toBe(true)
    expect(report.seed).toBe(83742)
    expect(report.cells).toBe(32768 * load)
    expect(report.uniqueColours).toBe(32768)
    expect(report.width * report.height).toBe(report.cells)
    for (const thread of ['Main', 'Worker']) {
      const row = report[thread]
      expect(row.samples).toHaveLength(6)
      expect(row.maxGap).toBeGreaterThan(0)
      for (const sample of row.samples) {
        expect(sample.gaps.length).toBeGreaterThan(0)
        expect(sample.drawMs).toBeGreaterThanOrEqual(0)
        expect(sample.elapsedMs).toBeGreaterThanOrEqual(0)
      }
      console.log(load, thread, 'median draw, elapsed, max frame gap (ms)', row.draw.median, row.elapsed.median, row.maxGap)
    }
    expect((await pixels(page, 512)).pattern === before.pattern).toBe(true)
  }
})

test('probe and cancellation stay available, and a stopped run never publishes results', async ({ page }) => {
  await page.goto('/#/rendering?load=16')
  const panel = page.locator('#stress')
  await panel.getByRole('button', { name: 'Run stress test' }).click()
  await panel.getByRole('button', { name: 'Test input' }).click()
  await expect(panel.locator('output')).toHaveText(/\d+\.\d ms/)
  await panel.getByRole('button', { name: 'Stop stress test' }).click()
  await expect(page.getByRole('button', { name: 'Run benchmark' })).toBeEnabled()
  await panel.locator('input[value="1"]').check()
  await panel.getByRole('button', { name: 'Run stress test' }).click()
  await expect(panel.getByText('Pixel match')).toBeVisible()
  await panel.locator('input[value="4"]').check()
  await expect(panel.getByText('Pixel match')).toHaveCount(0)
})

test('missing worker APIs leave the board and main-thread benchmark usable', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'Worker', { value: undefined }))
  await page.goto('/#/rendering?method=worker')
  await expect(page.locator('.board').getByText(/Worker unavailable/)).toBeVisible()
  expect((await pixels(page, 512)).ordered).toBe(true)
  await expect(page.getByRole('button', { name: 'Run stress test' })).toBeDisabled()
  await page.getByRole('button', { name: 'Run benchmark' }).click()
  await expect(page.locator('#benchmark').getByText(/Only the two main-thread/)).toBeVisible()
})

test('workload selection keeps keyboard focus, and changing the seed cancels a run', async ({ page }) => {
  await page.goto('/#/rendering?load=4')
  const panel = page.locator('#stress')
  await panel.locator('input[value="4"]').press('ArrowRight')
  await expect(panel.locator('input[value="16"]')).toBeFocused()
  await panel.getByRole('button', { name: 'Run stress test' }).click()
  await page.getByRole('button', { name: 'Shuffle', exact: true }).click()
  await expect(panel.getByRole('button', { name: 'Run stress test' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Run benchmark' })).toBeEnabled()
  await expect(panel.getByText('Pixel match')).toHaveCount(0)
  await expect(panel.locator('input[value="16"]')).toBeChecked()
})

test('worker construction failure on the board disables stress without breaking main-thread rendering', async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = new Proxy(window.Worker, {
      construct() { throw new DOMException('Blocked by test', 'SecurityError') },
    })
  })
  await page.goto('/#/rendering?method=worker')
  await expect(page.locator('.board').getByText(/Worker unavailable/)).toBeVisible()
  expect((await pixels(page, 512)).ordered).toBe(true)
  await expect(page.getByRole('button', { name: 'Run stress test' })).toBeDisabled()
  await expect(page.locator('#stress')).toContainText(/could not start/i)
  await page.getByRole('button', { name: 'Run benchmark' }).click()
  await expect(page.locator('#benchmark').getByText(/Only the two main-thread/)).toBeVisible()
  await page.getByRole('button', { name: 'Shuffle', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Run stress test' })).toBeDisabled()
})

test('worker module load failure in the benchmark disables stress and keeps main-thread results', async ({ page }) => {
  await page.route('**/render.worker-*.js', route => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Run benchmark' }).click()
  await expect(page.locator('#benchmark').getByText(/Only the two main-thread/)).toBeVisible()
  await expect(page.locator('#stress')).toContainText(/could not load/i)
  await expect(page.getByRole('button', { name: 'Run stress test' })).toBeDisabled()
})

for (const side of ['worker', 'main thread']) {
  test('stress setup failure in OffscreenCanvas 2D on the ' + side + ' clears busy state', async ({ page }) => {
    if (side === 'worker') {
      await page.route('**/render.worker-*.js', async route => {
        const response = await route.fetch()
        await route.fulfill({ response, body: 'OffscreenCanvas.prototype.getContext = () => null;\n' + await response.text() })
      })
    } else {
      await page.addInitScript(() => Object.defineProperty(OffscreenCanvas.prototype, 'getContext', { value: () => null }))
    }
    await page.goto('/')
    const panel = page.locator('#stress')
    await panel.getByRole('button', { name: 'Run stress test' }).click()
    await expect(panel.getByRole('button', { name: 'Run stress test' })).toBeDisabled()
    await expect(panel).toContainText('Could not initialise OffscreenCanvas 2D')
    await expect(panel.getByRole('alert')).toHaveCount(0)
    await expect(panel.locator('input[value="1"]')).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Run benchmark' })).toBeEnabled()
    await panel.locator('input[value="1"]').check()
    await expect(panel.getByRole('button', { name: 'Run stress test' })).toBeDisabled()
    await page.getByRole('button', { name: 'Run benchmark' }).click()
    const expected = side === 'worker' ? /Only the two main-thread/ : /Worker round trip/
    await expect(page.locator('#benchmark').getByText(expected)).toBeVisible()
  })
}

test('cancelling during worker setup allows a fresh stress run', async ({ page }) => {
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function () {
      // Hold only the first setup request until the user stops the worker.
      Worker.prototype.postMessage = post
      document.body.dataset.setupPending = 'true'
    }
  })
  await page.goto('/#/rendering?load=1')
  const panel = page.locator('#stress')
  const run = panel.getByRole('button', { name: 'Run stress test' })
  await run.click()
  await expect(page.locator('body')).toHaveAttribute('data-setup-pending', 'true')
  await panel.getByRole('button', { name: 'Stop stress test' }).click()
  await expect(run).toBeEnabled()
  await expect(panel.getByText(/unavailable/i)).toHaveCount(0)
  await run.click()
  await expect(panel.getByText('Pixel match')).toBeVisible()
})
