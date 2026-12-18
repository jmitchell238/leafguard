# ADR 0011 — Three paths of upgrades

Status: Accepted. Built in step 2.5 (`lg-gj5.14`). The panel is step 4.3.

## What we decided

Each friend has three upgrade paths, three steps each. Every path can be finished, so a friend can own all nine upgrades (changed in 0.2.008, bead lg-eak.1; it was one full path and one partial). Selling gives back 70 percent of the seeds paid, rounded down.

## Why

A small set of choices is enough for a child, and it is still a real choice. Recomputing from the base attack, every time, keeps a later upgrade from quietly erasing an earlier one.

## What this means

A 3-3-3 friend is allowed. You cannot buy step 2 before step 1. The sell value uses the seeds actually paid, including the difficulty price once that exists (`ADR 0012`).
