import { ArrowUpRight, BookOpen, ChevronDown } from 'lucide-react'

export function Notes() {
  return <section id="notes" tabIndex={-1} className="notes">
    <h2><BookOpen />Engineering notes</h2>
    <details>
      <summary>How do 32,768 colours fit on one board?<ChevronDown /></summary>
      <p>Take every eighth value of red, green and blue, from 0 to 248. The 32 choices per channel give 32³ distinct colours. In the ordered grid, blue changes every cell, green every 32 cells and red every four rows.</p>
      <p>Each row holds 256 colours. A 512 px canvas draws each cell as a 2 × 2 block. At 1024 px it becomes 4 × 4. Setting the actual bitmap dimensions keeps the grid intact even when the browser scales the preview to fit your screen.</p>
      <p>Move over the board to inspect a cell. Click to pin it or focus the board and use the arrow keys. Coordinates start at (0, 0) in the top left.</p>
    </details>
    <details>
      <summary>What changes when I shuffle?<ChevronDown /></summary>
      <p>The palette stays fixed. Fisher–Yates swaps indices, so every colour still appears exactly once. A seed determines the sequence of swaps. Enter a seed and press Enter to replay a shuffle, or use Shuffle to pick a new seed.</p>
      <p>Share copies the size, method, seed and workload. Opening the link reproduces the grid and leaves the stress test idle. Reset restores RGB order and keeps your other controls.</p>
    </details>
    <details>
      <summary>How does the benchmark work?<ChevronDown /></summary>
      <p>Each renderer gets the same colours and dimensions. <code>fillRect</code> draws one rectangle per cell. <code>ImageData</code> allocates and fills an RGBA buffer, then submits it with <code>putImageData</code>. Worker runs that same buffer code in a separate thread on an OffscreenCanvas.</p>
      <p>After five warm-ups each, the benchmark collects 30 samples per renderer, rotating the starting method. It measures synchronous calls with <code>performance.now()</code>. The median averages the middle two samples. P95 is the 29th fastest of 30. Small values can round to zero at the browser’s clock resolution.</p>
      <p>Submit covers the draw call. With flush starts at the same time and ends after reading one pixel from the same canvas. That read can force the browser to finish deferred drawing and takes time itself. Neither timing tells you when the screen updates.</p>
      <p>The worker measures both times locally. The round trip also includes sending the request and receiving the reply. Setup, shuffling, full bitmap transfer and verification happen outside the timers.</p>
    </details>
    <details>
      <summary>Can a slower draw keep the page responsive?<ChevronDown /></summary>
      <p>Choose Large in the stress test. Both threads draw the same 16 copies of your current grid, one pixel per cell. Try Test input while each thread is drawing. JavaScript on the main thread handles clicks and moves the dot, so a long drawing loop there can delay both.</p>
      <p>Both paths use OffscreenCanvas and fillRect. After one warm-up each, the test measures three main-thread draws, six worker draws and three more main-thread draws. The longest gap measures the time between main-thread animation callbacks during these samples. It includes the wait for the next frame and can vary with refresh rate. It is separate from the delay of an individual click.</p>
    </details>
    <a className="source" href="https://github.com/HAIXIN-ZHANG/image-engine-APP-React-Typescript-Jest-Cypress-demo/blob/106cbe8b99e8a5ee2df58b62309ec312a8e013f6/src/utils/pictureEngine.ts" target="_blank" rel="noreferrer">
      Original colour engine · 106cbe8 <ArrowUpRight />
    </a>
  </section>
}
