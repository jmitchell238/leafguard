# ADR 0014 — Pictures, buttons, and sound

Status: Accepted. Steps 4.1 through 4.6 are built (`lg-gj5.18` through `lg-gj5.23`). Painted signs are on the title, map, and difficulty screens. Pause, victory, and the shop cards are still flat plates. There is no music loop. Release polish is still `lg-gj5.24`.

## What we decided

The first pictures are drawn by the game itself, with the same names the real pictures will use. Then the screen gets the real buttons: seeds, hearts, a shop, one Play button that also means Fast, and an upgrade panel. Sound is quiet until the first tap. Real painted art replaces the stand-ins only when James has the pictures ready, and it does not change the rules.

## Why

Anakin needs to see animals, not circles, but the rules should not wait on paintings. Generated pictures let us play. Painted ones drop in later because the names already match.

## What this means

Every button is at least 110 by 110. The debug Play button from step 1.6 goes away when the real one exists. Selling on Normal takes a short hold so a stray tap does not sell a friend. The first download stays under 15 MB, and the map pictures under 4 MB. Version 0.1.0 is the one Anakin can play all the way through.
