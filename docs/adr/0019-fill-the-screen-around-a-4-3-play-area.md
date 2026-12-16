# ADR 0019 — Fill the screen around a 4:3 play area

Status: Accepted. James decided this on 15 December 2026.

## What we decided

The game fills the whole window on any landscape screen. The play is still a fixed 1600 x 1200 world (4:3): the path, the places a friend can stand, and the balance do not change. The screen grows around it. A wide screen shows extra meadow and forest left and right. A narrow one shows extra above and below. An iPad shows almost exactly what it showed before.

## Why

Fit mode left flat green bars on a desktop, a 16:10 laptop, and a phone in landscape. Filling the screen looks better and costs nothing in the rules, because everything that matters stays inside the 4:3 area.

## What this means

- Scale mode is EXPAND with a 1600 x 1200 base. The widest view shown is 2800 x 1200 (21:9). Wider windows get plain green bars.
- Every scene keeps its camera centered on (800, 600). World coordinates mean what they always meant. `src/render/view/viewport.ts` gives the visible rect and is redrawn on every resize or turn.
- The meadow is baked once, at 1.4 pixels per unit, over 2800 x 1600 units (3920 x 2240 pixels, under the 4096 limit). The dresser fills the margins with forest and lets the road run on past both ends into the trees. Gloops fade in and out at the left edge, where the path starts and ends.
- Backgrounds and dims cover the whole visible rect. Panels stay in the middle. The shop strip and Play hug the right edge. The counters hug the left.
- Small screens get a bigger HUD so a 110-unit button stays about 44 CSS pixels. Above a UI scale of 1 the shop becomes two columns. The UI scale is 1 on an iPad, a desktop, and any window at least 480 pixels tall.
- Held upright (taller than wide), the game shows a "turn me sideways" card and pauses the scenes under it. Nothing is lost.
- The sim does not change. Taps outside the sim's play area cannot place a friend.
