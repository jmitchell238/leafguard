# ADR 0018 — Painted art may be generated

Status: Accepted. James decided this on 15 December 2026.

## What we decided

Painted art made with an AI image generator may ship, as long as it is original and in the game's storybook style. The map kit (lawn, footpath, trees, bushes, flowers, props) was generated this way. So were the friends and the title art.

## Why

The hand-cut kit made the meadow look flat and repeated. Generated painted sheets give many varied pieces that match the friends, and they let new maps be dressed quickly (ADR 0017).

## What this means

- Prompts describe the original theme in plain words. They never name another game, its characters, or an artist.
- The raw sheets stay in `art/gen/`. A script in `tools/` cuts them into sprites. The cuts and packed atlases are what ship.
- Each generated set gets a row in `CREDITS.md`.
- Nothing is traced or copied from another game (AGENTS.md rule 3 still holds).

## Update 18 December 2026 (lg-eak.2)

The three corner buttons were regenerated so a 5-year-old can tell them apart: Settings is a sunflower whose petals are gear teeth, Back is a leaf bent into a left-pointing arrow, and Home (back to the Arcade Hub) is a treehouse door with an arrow going out and the word EXIT. Sources are `art/gen/btn_settings.png`, `btn_back.png` and `btn_home.png`; `tools/cut-btn-art.py` cuts them to the shipped `public/assets/ui/btn_*.png`.
