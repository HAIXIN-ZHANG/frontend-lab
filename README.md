# Frontend Lab

Explore how a browser draws pixels, handles nested interactions and updates application state. Each experiment should let a visitor change one thing and see what happens.

## Run locally

The first experiment, **32,768 Colours**, runs entirely in the browser. It uses React, TypeScript, Vite, Canvas 2D and a dedicated Web Worker. The nested interaction and state experiments remain future work.

With Node 24 and pnpm 10.24 installed, run the following from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address printed by Vite. Choose **Shuffle**, switch between **fillRect**, **ImageData** and **Worker**, then change the width. The order stays fixed. Choose **Run benchmark** to compare their synchronous draw times and check the pixels, then **Export PNG** to save the current bitmap. **Reset** restores the source order at the selected resolution.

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

## Source map

Each link opens a file at the revision selected for review. Private repositories require access.

| Area | Source | What to review |
| --- | --- | --- |
| Canvas colour board | [image-engine-APP-React-Typescript-Jest-Cypress-demo](https://github.com/HAIXIN-ZHANG/image-engine-APP-React-Typescript-Jest-Cypress-demo/blob/106cbe8b99e8a5ee2df58b62309ec312a8e013f6/src/utils/pictureEngine.ts) | Start with the 32,768-colour RGB grid, shuffle, reset and canvas sizes. |
| Nested interactions | [boxs](https://github.com/HAIXIN-ZHANG/boxs/blob/bef990867fe0997afc32fe968fafc85f0069f64e/src/pages/box3.tsx) | Trace a pointer event from a nested element to its parent. Include keyboard interaction. |
| State updates | [mobx-State-Tree-test](https://github.com/HAIXIN-ZHANG/mobx-State-Tree-test/blob/0838bb835ce2cf9f2a885de87656fc5548d2144a/src/mst/index.ts) | Show how adding, editing and filtering sample employees changes the view and its snapshot. |
