# ADR 0012 — Easy and Normal

Status: Accepted. The two difficulties are in the data. The price and speed formulas in code are step 3.1 (`lg-gj5.15`). A printed check of all 40 rounds is step 3.2 (`lg-gj5.16`).

## What we decided

Easy starts with more hearts, costs less, and leaves blimps a bit weaker. Normal costs the listed price and moves gloops a little faster. Both play rounds 1 through 40 on the meadow. Prices round to the nearest 5.

## Why

Anakin can start on Easy. James can try Normal without a different game. One formula, applied everywhere, keeps a sale and a purchase from disagreeing.

## What this means

Friend price is `round5(base cost times the difficulty multiplier)`. The round bonus is `100 + the round number`. A report command must match the tables in the spec, including 13816 and the seed total 16192 when everything is popped.
