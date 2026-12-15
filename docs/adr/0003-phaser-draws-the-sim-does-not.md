# ADR 0003 — Phaser draws. The simulation does not

Status: Accepted. Built in steps 0.1 and 1.3.

## What we decided

Phaser 4 draws the game and takes touches. The rules live in `src/sim` as plain TypeScript. The picture reads the simulation. A touch becomes a command. The simulation never imports Phaser, the page, or the clock.

The stack stays Phaser 4, TypeScript (strict), Vite, and Vitest. Zod, idb-keyval, and vite-plugin-pwa are the only added libraries.

## Why

The rules have to be testable in Node, with the same result every time. A drawing library in the rules would make that impossible. A second engine would be a different game.

## What this means

`src/sim` is tested with Vitest and checked by `tests/sim/purity.test.ts`. Phaser stays in `src/render` and `src/main.ts`. Ask before adding any other library.
