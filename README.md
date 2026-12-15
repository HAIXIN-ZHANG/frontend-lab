# Frontend Lab

I drew 32,768 RGB colours on a canvas and checked that three rendering methods produced identical pixels.<br>
The benchmark shows how much time passes before a draw call returns and before the browser can read a pixel back.<br>
The stress test shows how moving the same drawing loop to a Web Worker affects page responsiveness.

![The RGB colour board and benchmark comparing fillRect, ImageData and a Web Worker](docs/board-benchmark.png)

**Live demo** — [URL to be added]

Adapted from an earlier exercise of mine.

## Run locally

The experiment runs in the browser with React, TypeScript, Vite, Canvas 2D and a Web Worker.

With Node 24 and pnpm 10.24 installed, run the following from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address printed by Vite. Choose **Shuffle**, switch between **fillRect**, **ImageData** and **Worker**, then change the width. The order stays fixed. Choose **Run benchmark** to compare submission times with timings that include a one-pixel read. Check that the outputs match, then **Export PNG** to save the current bitmap. **Reset** restores the source order at the selected resolution.

Choose **Stress test** in the navigation and select **Large**. Run the test and try **Test input** while each thread draws. Compare draw time, elapsed time and the longest gap between main-thread animation callbacks. Both experiments can export their raw samples as JSON.

The stress grid repeats the current permutation at one pixel per cell. Board size and PNG dimensions stay unchanged. The largest workload can briefly stall the page during each main-thread draw. Stop applies between draws. Switching away from the tab cancels a run.

To replay an experiment, append `#/rendering?size=512&method=worker&seed=83742&load=16` to the site URL. The load is a multiplier of 1, 4, 16 or 64, defaulting to 4. Share links carry configuration only and never start a test automatically. If worker setup fails, the board falls back to main-thread ImageData, the ordinary benchmark reports main-thread results only and the stress comparison is unavailable. A loopback link works on the machine serving the app.

## Verification

```sh
pnpm test
pnpm build
pnpm test:e2e
```

The production build writes relative assets to `dist/`. The browser suite starts a local preview on port 4198 and uses an installed Google Chrome through Playwright. Build before each browser run.

- [Rendering 32,768 colours](docs/rendering.md) covers implementation choices and how to interpret the benchmark.
- [Migration and attribution](docs/migration.md) maps original behaviours and tests to the new code.
- [Verification record](docs/verification.md) lists commands, observed results and limitations.
