# Verification record

Local production build of `8c29290` checked on 2026-12-15 (AWST) using macOS 27.2.1 (26B131, arm64), Node 24.14.1, pnpm 10.24.0, Vite 8.4.2, Vitest 4.1.12, Playwright 1.64.1 and headless Google Chrome 159.0.8154.59.

| Command | Exit code | Observed outcome |
| --- | ---: | --- |
| `pnpm test` | 0 | 10 tests passed across two files |
| `pnpm build` | 0 | TypeScript strict checks and Vite build passed. Worker emitted as a separate asset |
| `pnpm test:e2e` | 0 | 30 tests passed in 42.3 s, 15 per Chrome profile |

The desktop profile used 1440 × 900. The mobile profile used a 390 × 844 viewport with touch, mobile layout and device scale factor 2. Overflow checks covered 320, 360, 390, 768, 820, 1024 and 1440 CSS pixels.

Both profiles checked the initial order, shuffle, all three bitmap sizes and rendering methods, reset, linked seed 0, decoded PNG, seed validation, inspection, zoom, keyboard navigation, notes, Worker updates, fallback without Worker, probe interaction, cancellation, workload focus, invalidation on seed changes and JSON data. The share test intercepted the clipboard write and opened the captured link in another page. It did not overwrite the system clipboard or test OS permission prompts.

The stress suite completed all four workloads on desktop, and Original and Medium on the mobile profile. It compared every output byte, verified six timed samples per thread with callback gaps and checked that the board stayed unchanged.

## Rendering benchmark

The desktop benchmark used a 512 × 256 canvas and seed 83742. After five warm-ups, the test checked 30 paired samples per renderer, verified that each total was at least its submit time and recomputed the median including readback. All final bitmaps matched. The one-pixel read can trigger deferred drawing and has a cost of its own. All times are in milliseconds.

| Renderer | Submit median | Submit P95 | With flush median |
| --- | ---: | ---: | ---: |
| fillRect | 4.70 | 4.90 | 9.10 |
| ImageData | 0.40 | 0.50 | 0.40 |
| Worker using ImageData | 0.50 | 0.60 | 1.65 |

The [measurement notes](rendering.md#two-drawing-algorithms-and-a-worker) explain the two clock boundaries. The README screenshot shows a separate run with the default ordered grid.

## Thread stress test

The same desktop suite used seed 83742, identical fillRect loops and OffscreenCanvas on both threads. Measurements are milliseconds. Each pair shows main thread first, then Web Worker.

| Cells | Median draw | Median elapsed | Longest main-thread callback gap |
| ---: | ---: | ---: | ---: |
| 32,768 | 6.30 / 7.60 | 6.30 / 7.70 | 17.1 / 16.8 |
| 131,072 | 22.15 / 25.20 | 22.20 / 25.35 | 26.1 / 17.7 |
| 524,288 | 142.55 / 149.30 | 142.60 / 149.35 | 198.7 / 18.4 |
| 2,097,152 | 651.90 / 655.60 | 651.90 / 658.90 | 696.7 / 17.8 |

At the heaviest load, both draws took about 0.65 seconds. Main-thread animation callbacks continued during the worker draw. Stress draws exclude per-draw readback.

See the [measurement definitions](rendering.md#isolating-thread-placement). Callback gaps depend on scheduling and display cadence. They do not measure GPU completion or user input latency. Mobile emulation shares the host CPU. Physical phones, WebKit and Firefox remain unverified. No deployment or remote CI run was performed.

## Worker setup and fallback

The full browser suite covers worker construction, module loading and canvas setup failures in both profiles.

The first real setup attempt detects failures when the APIs exist. Constructor, module loading and worker-side OffscreenCanvas 2D failures disable stress testing for the current page. The board and benchmark retain their main-thread paths. Failure to create only the main-thread OffscreenCanvas disables the stress comparison while preserving the worker benchmark. Reloading retries setup. Cancelling a pending setup allows an immediate retry without reloading.
