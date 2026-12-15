# Verification record

Local production build checked on 2026-12-15 with Node 24.14.1, pnpm 10.24.0, Playwright 1.64.1 and headless Google Chrome 159.0.8154.59.

| Command | Observed outcome |
| --- | --- |
| `pnpm test` | 10 tests passed, including all four workload geometries, frequencies and permutation checks |
| `pnpm build` | TypeScript strict checks and Vite build passed. Worker emitted as a separate asset |
| `pnpm test:e2e` | 30 tests passed after the Worker setup fix, 15 per Chrome profile |

The desktop profile used 1440 × 900. The mobile profile used a 390 × 844 viewport with touch, mobile layout and device scale factor 2. Overflow checks covered 320, 360, 390, 768, 820, 1024 and 1440 CSS pixels.

Both profiles checked the initial order, shuffle, all three bitmap sizes and rendering methods, reset, linked seed 0, decoded PNG, seed validation, inspection, zoom, keyboard navigation, notes, Worker updates, fallback without Worker, probe interaction, cancellation, workload focus, invalidation on seed changes and JSON data. The share test intercepted the clipboard write and opened the captured link in another page. It did not overwrite the system clipboard or test OS permission prompts.

The stress suite completed all four workloads on desktop, and Original and Medium on the mobile profile. It compared every output byte, verified six timed samples per thread with callback gaps and checked that the board stayed unchanged.

## Rendering benchmark

One desktop run, 512 × 256 bitmap, seed 83742, 5 warm-ups and 30 samples per renderer. All final bitmaps matched. Durations are synchronous draw calls in milliseconds.

| Renderer | Median | P95 |
| --- | ---: | ---: |
| fillRect | 4.80 | 5.10 |
| ImageData | 0.40 | 0.60 |
| Worker using ImageData | 0.50 | 0.70 |

## Thread stress test

The same desktop run used seed 83742, identical fillRect loops and OffscreenCanvas on both threads. Measurements are milliseconds. Each pair shows main thread first, then Web Worker.

| Cells | Median draw | Median elapsed | Longest main-thread callback gap |
| ---: | ---: | ---: | ---: |
| 32,768 | 6.70 / 7.45 | 6.70 / 7.55 | 17.3 / 17.6 |
| 131,072 | 22.30 / 24.95 | 22.30 / 25.00 | 26.2 / 17.3 |
| 524,288 | 148.85 / 136.85 | 148.85 / 145.55 | 173.0 / 17.7 |
| 2,097,152 | 681.90 / 659.00 | 681.90 / 659.05 | 695.3 / 18.0 |

At the heaviest load the draw took roughly two thirds of a second in both cases. Main-thread animation callbacks continued during the worker draw. An earlier local run reversed the draw-time ranking at this load (650.60 / 668.15 ms) while showing a similar difference in callback gaps (677.6 / 17.7 ms).

See the [measurement definitions](rendering.md#isolating-thread-placement). Callback gaps depend on scheduling and display cadence. They do not measure GPU completion or user input latency. Mobile emulation shares the host CPU. Physical phones, WebKit and Firefox remain unverified. No deployment or remote CI run was performed.

## Worker setup regression check

On 2026-12-15, a Playwright test kept both APIs present and made the Worker constructor throw. Before the fix the board recovered, but Run stress test remained enabled after five seconds.

After the fix, `pnpm build` and `pnpm test` passed (10 unit tests). The following targeted run passed 18 cases across desktop and touch-emulated Chrome. The subsequent full run in the table above includes these cases.

```sh
pnpm exec playwright test -g "construction failure|module load failure|setup failure|cancelling during|missing worker APIs|rapid worker|probe and cancellation|workload selection"
```

The first real setup attempt detects failures when the APIs exist. Constructor, module loading and worker-side OffscreenCanvas 2D failures disable stress testing for the current page. The board and benchmark retain their main-thread paths. Failure to create only the main-thread OffscreenCanvas disables the stress comparison while preserving the worker benchmark. Reloading retries setup. Cancelling a pending setup allows an immediate retry without reloading.
