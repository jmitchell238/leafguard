# ADR 0005 — Time moves in fixed steps

Status: Accepted. Built in step 1.3 (`lg-gj5.6`).

## What we decided

The simulation moves in steps of 1/60 second. Fast speed runs more steps per frame. It does not change the size of a step. A long pause drops the backlog after 12 steps. Random numbers come from a seeded generator.

## Why

Anakin will tap Fast. The round has to come out the same whether he does or not, and a hidden tab must not fast-forward the whole game in one jump.

## What this means

`world.tick` always receives 1/60. Nothing in `src/sim` reads `Date.now`, `performance.now`, or `Math.random`. Two runs with the same commands end the same.
