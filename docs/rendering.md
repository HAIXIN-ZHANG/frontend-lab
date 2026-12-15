# Rendering 32,768 colours

A larger board can contain the exact same colours yet take longer to draw. What changed? At 256 × 128, every cell occupies a pixel. At 1024 × 512, each cell covers sixteen. The rectangle renderer still makes 32,768 draw calls, while the pixel writer has sixteen times as many pixels to fill.

## Separating the grid from its display

The original board set the visible size with CSS and drew at a default width before reading the route. CSS can stretch a canvas whose backing bitmap was too small to hold the grid. The new board sets the bitmap width and height first. A responsive preview can still shrink to fit a phone without changing the PNG.

The logical board always has 256 columns and 128 rows. Moving across the first row changes blue every cell and green every 32 cells. Red advances every four rows. This yields 32³ colours from (0, 0, 0) through (248, 248, 248).

The palette contains precomputed hex strings and RGBA bytes. Each cell points to a colour through a 16-bit index. Generating this order separately makes the renderer interchangeable. For a shuffle, the seed drives one sequence of Fisher–Yates swaps. Starting with ascending indices each time makes a shared seed independent of earlier clicks. Reset regenerates that ascending order.

## Two drawing algorithms and a worker

- **fillRect** sets a cached colour string and submits a rectangle per cell. It avoids the explicit RGBA output allocation, but makes many calls across the Canvas API boundary.
- **ImageData** allocates a fresh pixel buffer, writes every channel of each output pixel and submits the buffer once. At 1024 × 512 that allocation is 2 MiB per draw. Buffer reuse would be a separate experiment.

The Worker option runs the same ImageData implementation on an OffscreenCanvas. For the visible board, it transfers the RGBA buffer back for a single putImageData call. Export is disabled while the new board is pending. Changing the input terminates the obsolete worker.

The benchmark uses two detached HTML canvases and a worker-owned OffscreenCanvas of the same resolution. The worker receives a structured clone of the permutation once at setup. All three methods use the same colours. Each round starts on an animation frame, with the first method rotating after each round. After five warm-ups per renderer, the benchmark records 30 rounds. The median averages the two middle durations. The nearest-rank P95 selects item 29 of 30 in ascending order.

Each draw has two timing boundaries. Both use the same start timestamp and canvas, including during warm-up.

- **Submit** ends when the draw function returns. It covers the JavaScript loop, style changes, buffer allocation and filling where applicable, and synchronous Canvas calls. The chart and P95 show submit times.
- **With flush** ends after an immediate `getImageData(0, 0, 1, 1)`. The table shows the median of these paired totals. In the JSON export, `times` and `withFlushTimes` hold the two durations for each sample in the same order.

I kept both because a browser can queue rectangle commands and do more work when pixels are requested. The second duration includes the read itself and any pending work needed to return that pixel. It cannot isolate rasterisation or establish when the entire canvas is displayed. Repeated readbacks can also change the browser’s rendering strategy. Compare methods within a run and avoid treating the results as a prediction for a write-only canvas.

The worker measures both durations on its own clock. The main thread separately times the request through the reply, including the one-pixel read and messaging. No timestamps are subtracted across threads. All three timings exclude startup, permutation setup, frame waits, full bitmap transfer, verification and PNG export. The visible board and the separate thread stress test keep their original drawing paths without per-draw readbacks.

## Isolating thread placement

The stress test uses the same fillRect code and a dedicated OffscreenCanvas on each thread. This holds the drawing API and surface type constant. Every output cell is one pixel. Selecting a larger workload tiles the active permutation in both dimensions, with 32,768 distinct colours at every level.

| Workload | Grid | Copies | Cells |
| --- | --- | ---: | ---: |
| Original | 256 × 128 | 1 | 32,768 |
| Medium | 512 × 256 | 4 | 131,072 |
| Large | 1024 × 512 | 16 | 524,288 |
| Stress | 2048 × 1024 | 64 | 2,097,152 |

One warm-up per thread precedes four blocks of three samples each, in main, worker, worker, main order. Draw duration measures the synchronous loop. Elapsed duration includes dispatch and acknowledgement. The main thread records callback intervals from the start of each timed sample through the next animation callback after completion. The maximum is sensitive to refresh rate, other tasks and outliers. It is neither CPU utilisation nor an exact measure of time blocked.

The moving probe follows requestAnimationFrame on the main thread. Reduced motion leaves it stationary. Test input shows the delay between the click event timestamp and its React handler. It excludes time from handler to paint. Use a separate run for interaction if you want clean timing samples.

Preparation, startup, final pixel comparison and presentation are outside measured draws. Even the worker path does some main-thread work during setup and verification. A synchronous main-thread draw must finish before Stop can run. Tests are mutually exclusive. Hiding the tab cancels sampling to avoid background throttling.

## Checking the result

After timing, the benchmark reads each final bitmap once and compares all RGBA bytes. Multiple methods can agree and still share a mistake. The browser tests therefore also derive the expected colour ID from each pixel, check that every cell is uniform, and count all 32,768 IDs. The downloaded PNG is decoded into a separate canvas and compared with the original.

See the [local measurements](verification.md) for an example. To explore the effect of resolution, apply seed 83742, run at each width and export the JSON files. Keep the method inputs fixed when interpreting the change.
