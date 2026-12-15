# ADR 0007 — The path is a baked curve

Status: Accepted. Built in step 1.2 (`lg-gj5.5`).

## What we decided

The meadow path is a smooth curve through the control points in `data/maps/meadow.json`. The simulation bakes it once into a table, one sample per world unit, and then asks "where is distance 500?"

## Why

Gloops must walk the same line every time, including at fast speed. Rebuilding a curve every frame would waste time and could drift.

## What this means

Tension is 0.5. The meadow is about 5113 units long, and the code uses the baked length, not a hardcoded 5113. The first point and the last point sit just off the left edge. Friends measure distance to this same centerline (`ADR 0009`).
