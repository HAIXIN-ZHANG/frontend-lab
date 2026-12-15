# Frontend Lab

Explore how a browser draws pixels, handles nested interactions and updates application state. Each experiment should let a visitor change one thing and see what happens.

## Migration plan

This repository contains the initial brief. Implementation and verification are pending.

The proposed stack is React, TypeScript, Vite and Canvas. Keep experiments independent and usable as a static site.

## Source map

Each link opens a file at the revision selected for review. Private repositories require access.

| Area | Source | What to review |
| --- | --- | --- |
| Canvas colour board | [image-engine-APP-React-Typescript-Jest-Cypress-demo](https://github.com/HAIXIN-ZHANG/image-engine-APP-React-Typescript-Jest-Cypress-demo/blob/106cbe8b99e8a5ee2df58b62309ec312a8e013f6/src/utils/pictureEngine.ts) | Start with the 32,768-colour RGB grid, shuffle, reset and canvas sizes. |
| Nested interactions | [boxs](https://github.com/HAIXIN-ZHANG/boxs/blob/bef990867fe0997afc32fe968fafc85f0069f64e/src/pages/box3.tsx) | Trace a pointer event from a nested element to its parent. Include keyboard interaction. |
| State updates | [mobx-State-Tree-test](https://github.com/HAIXIN-ZHANG/mobx-State-Tree-test/blob/0838bb835ce2cf9f2a885de87656fc5548d2144a/src/mst/index.ts) | Show how adding, editing and filtering sample employees changes the view and its snapshot. |
