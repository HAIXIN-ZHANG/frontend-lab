# Frontend Lab

A browser experiment that compares three ways to draw on a canvas, and shows what a Web Worker does for page responsiveness.

**[Run the live benchmark](https://haixin-zhang.github.io/frontend-lab/)**

![The RGB colour board and benchmark comparing fillRect, ImageData and a Web Worker](docs/board-benchmark.png)

## What it measures

- **Drawing methods.** The board draws 32,768 RGB colours with `fillRect`, `ImageData` and a Web Worker, and checks that every pixel matches. Each draw is timed when the call returns, and again after a one-pixel read that can trigger deferred work.
- **Responsiveness.** The stress test runs the same drawing loop on the main thread and in a worker. It reports the draw time and the longest gap between animation callbacks on the main thread.

[Rendering 32,768 colours](docs/rendering.md) explains the implementation and how to read the numbers.

## Use it

Choose **Shuffle**, a drawing method and a width, then **Run benchmark**. Open **Stress test** from the navigation, select **Large** and type in **Test input** while each thread draws. The largest workload can briefly stall the page. Both tests export their raw samples as JSON, and the board can be saved as a PNG.

A link can carry the settings, for example [a shuffled board drawn by the worker](https://haixin-zhang.github.io/frontend-lab/#/rendering?size=512&method=worker&seed=83742&load=16). `load` is 1, 4, 16 or 64. Opening a link never starts a test.

If the browser cannot start the worker, the board and benchmark use the main thread and the stress test is unavailable.

## Run locally

The lab uses React, TypeScript and Vite. You need Node.js 24 and pnpm 10.24.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the address printed by Vite.

## Check a change

```sh
pnpm test
pnpm build
pnpm test:e2e
```

The browser tests use an installed Google Chrome and the latest build, so run `pnpm build` first. The [verification record](docs/verification.md) lists results and limitations.

Every push to `main` that passes the unit tests and the build is published to GitHub Pages. The lab grew out of an earlier exercise, and the [migration notes](docs/migration.md) list what changed.
