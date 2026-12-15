# Colour board migration

The reference is HAIXIN-ZHANG’s [Image Engine at 106cbe8](https://github.com/HAIXIN-ZHANG/image-engine-APP-React-Typescript-Jest-Cypress-demo/tree/106cbe8b99e8a5ee2df58b62309ec312a8e013f6). Its source files were read at that revision. The implementation here reuses the RGB iteration order, dimensions, grid geometry, shuffle and reset behaviours. Access to the original repository may be required.

| Original file | Port and deliberate changes | Coverage |
| --- | --- | --- |
| `src/utils/pictureEngine.ts` | [grid.ts](../src/rendering/grid.ts) keeps 32 levels per channel in blue-fastest order. Fisher–Yates over indices replaces random sorting. [draw.ts](../src/rendering/draw.ts) preserves the rectangle geometry and adds an RGBA writer. | [Palette, permutation and seed tests](../src/rendering/grid.test.ts), plus per-pixel browser checks |
| `src/pages/WelcomePage.tsx` and `WelcomePage.test.tsx` | [Controls](../src/rendering/Controls.tsx) keeps 256, 512 and 1024 in the workspace. Default width is 512. | Radio selection and direct links in the [browser suite](../e2e/rendering.spec.ts) |
| `src/pages/ColourBoard.tsx` and `ColourBoard.test.tsx` | [Board](../src/rendering/Board.tsx) sets both bitmap dimensions before the first draw. Native controls replace the old button-count contract. PNG export and inspection are new. | Initial draw, shuffle, reset, zoom, keyboard, touch and decoded PNG |
| `cypress/integration/my-test/{welcomePage,colourBoard}.ts` | Playwright checks the user flow, underlying pixels and preserved configuration. The legacy route, simulated API delay, success toast and error simulation are outside this experiment. | Both desktop and mobile profiles run against a static production build |

The seed mixer follows Tommy Ettinger’s Mulberry32 algorithm. Its output sequence is part of the share-link contract. Random seeds come from the browser. No server receives the grid, seed or timing data.

## Source map

The original source is pinned to the revision used for migration.

| Area | Source | What to review |
| --- | --- | --- |
| Canvas colour board | [image-engine-APP-React-Typescript-Jest-Cypress-demo](https://github.com/HAIXIN-ZHANG/image-engine-APP-React-Typescript-Jest-Cypress-demo/blob/106cbe8b99e8a5ee2df58b62309ec312a8e013f6/src/utils/pictureEngine.ts) | Start with the 32,768-colour RGB grid, shuffle, reset and canvas sizes. |
