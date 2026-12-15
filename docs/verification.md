# Verification record

Local production build of `053d267` checked on 2026-12-15 (AWST) using macOS 27.2.1 (26B131, arm64), Node 24.14.1, pnpm 10.24.0, Vite 8.4.2, Vitest 4.1.12, Playwright 1.64.1 and headless Google Chrome 159.0.8154.59.

| Command | Exit code | Observed outcome |
| --- | ---: | --- |
| `pnpm test` | 0 | 10 tests passed across two files |
| `pnpm build` | 0 | TypeScript strict checks and Vite build passed. Worker emitted as a separate asset |
| `pnpm test:e2e` | 0 | 30 tests passed in 42.3 s, 15 per Chrome profile |

The desktop profile used 1440 × 900. The mobile profile used a 390 × 844 viewport with touch, mobile layout and device scale factor 2. Overflow checks covered 320, 360, 390, 768, 820, 1024 and 1440 CSS pixels.

Both profiles checked the initial order, shuffle, all three bitmap sizes and rendering methods, reset, linked seed 0, decoded PNG, seed validation, inspection, zoom, keyboard navigation, notes, Worker updates, fallback without Worker, probe interaction, cancellation, workload focus, invalidation on seed changes and JSON data. The share test intercepted the clipboard write and opened the captured link in another page. It did not overwrite the system clipboard or test OS permission prompts.

The stress suite completed all four workloads on desktop, and Original and Medium on the mobile profile. It compared every output byte, verified six timed samples per thread with callback gaps and checked that the board stayed unchanged.

## Rendering benchmark

Before the fix I called the original draw function on detached 512 × 256 canvases with seed 83742. Across 30 rounds after five warm-ups, an immediate one-pixel read took a further 3.75 ms at the median for fillRect and 0.00 ms for ImageData at the clock’s resolution. The old timer stopped before that read. Readback includes its own cost, so the difference cannot be attributed entirely to deferred drawing.

The updated desktop test used the same size, seed, warm-ups and sample count. All final bitmaps matched. The browser test checked 30 paired durations per renderer, verified each total was at least its submit duration, and independently recomputed the median including readback. All values below are milliseconds.

| Renderer | Submit median | Submit P95 | With flush median |
| --- | ---: | ---: | ---: |
| fillRect | 4.90 | 5.10 | 8.80 |
| ImageData | 0.40 | 0.60 | 0.45 |
| Worker using ImageData | 0.50 | 0.60 | 1.60 |

The [measurement notes](rendering.md#two-drawing-algorithms-and-a-worker) explain the two clock boundaries. The README screenshot shows a separate run with the default ordered grid.

## Thread stress test

The same desktop suite used seed 83742, identical fillRect loops and OffscreenCanvas on both threads. Measurements are milliseconds. Each pair shows main thread first, then Web Worker.

| Cells | Median draw | Median elapsed | Longest main-thread callback gap |
| ---: | ---: | ---: | ---: |
| 32,768 | 5.65 / 7.05 | 5.65 / 7.20 | 17.7 / 17.6 |
| 131,072 | 23.15 / 26.35 | 23.15 / 26.45 | 27.2 / 16.8 |
| 524,288 | 169.60 / 142.85 | 169.60 / 147.65 | 184.1 / 17.6 |
| 2,097,152 | 689.60 / 695.65 | 689.60 / 702.95 | 713.7 / 17.6 |

At the heaviest load both draws took about 0.69 seconds. Main-thread animation callbacks continued during the worker draw. Stress draws use the original timing boundaries with no per-draw readback.

See the [measurement definitions](rendering.md#isolating-thread-placement). Callback gaps depend on scheduling and display cadence. They do not measure GPU completion or user input latency. Mobile emulation shares the host CPU. Physical phones, WebKit and Firefox remain unverified. No deployment or remote CI run was performed.

## Worker setup regression check

On 2026-12-15, a Playwright test kept both APIs present and made the Worker constructor throw. Before the fix the board recovered, but Run stress test remained enabled after five seconds.

After the fix, `pnpm build` and `pnpm test` passed (10 unit tests). The following targeted run passed 18 cases across desktop and touch-emulated Chrome. The subsequent full run in the table above includes these cases.

```sh
pnpm exec playwright test -g "construction failure|module load failure|setup failure|cancelling during|missing worker APIs|rapid worker|probe and cancellation|workload selection"
```

The first real setup attempt detects failures when the APIs exist. Constructor, module loading and worker-side OffscreenCanvas 2D failures disable stress testing for the current page. The board and benchmark retain their main-thread paths. Failure to create only the main-thread OffscreenCanvas disables the stress comparison while preserving the worker benchmark. Reloading retries setup. Cancelling a pending setup allows an immediate retry without reloading.
