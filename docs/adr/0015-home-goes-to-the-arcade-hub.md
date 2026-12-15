# ADR 0015 — Home goes to the Arcade Hub

Status: Accepted. The address is fixed. The button is step 4.5 (`lg-gj5.22`).

## What we decided

Leafguard is one game inside James's Arcade Hub. Home is the only control that leaves, and it opens https://jmitchell238.github.io/arcade-hub/. Nothing else is a link.

## Why

The iPad has a set of small games. Leafguard should feel like one of them, and a child should not be able to wander onto some other site.

## What this means

The Pages project, the manifest scope, and the hub entry all use the name `leafguard`. Storage keys start with `leafguard`. Details of the hub checklist are in `docs/ARCADE_HUB.md`.
