# ADR 0006 — Install it from the home screen

Status: Accepted. The shell is built (steps 0.2 and 0.3, `lg-gj5.2` and `lg-gj5.3`). Publishing happens when `main` is pushed.

## What we decided

The game is a page Anakin adds to the iPad home screen. It fills the screen, stays landscape, and still opens after the network drops. It is hosted at https://jmitchell238.github.io/leafguard/, so the Vite base path is `/leafguard/`.

## Why

A five-year-old should tap an icon, not a bookmark in a browser bar. The address has to match the Arcade Hub and the GitHub Pages site, and the repo has to stay named `leafguard` or that address breaks.

## What this means

The manifest, the service worker, and the Apple touch tags are already in the project. Icons are green placeholder leaves until real art (`ADR 0014`). Pushing `main` runs the Pages workflow. Do not rename the repo.
