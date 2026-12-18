# Leafguard: Treehouse Defenders — Game Spec

This is the single source of truth for how the game plays. If code, data, and this file disagree, stop and ask James. If this file is silent about something, ask; do not guess.

All numbers marked **starting balance** are first guesses. They will be tuned after James and Anakin play it. Put every number in the JSON files in `data/`, never in code, so tuning never needs a code change.

Data files that match this spec: `data/towers.json`, `data/enemies.json`, `data/rounds.json`, `data/difficulties.json`, `data/maps/meadow.json`. The tables below were generated from those files and must match them.

---

## 1. The game in one minute

Friendly garden animals live in a treehouse. Wobbly jelly blobs called **gloops** bounce along a winding garden path toward the treehouse. The player places animal friends beside the path. The friends throw things at the gloops on their own. When a gloop is hit it pops into confetti, and a smaller gloop may come out of it. Every pop earns **seeds**. Seeds buy more friends and make them stronger. If a gloop reaches the treehouse, the player loses **hearts**. Survive all the rounds to win.

Nobody gets hurt. Friends toss acorns, quills, booms of confetti, snowballs, and honey. There are no weapons, no blood, and nothing scary.

### The core loop

1. The player looks at the board and spends seeds: place a friend, or upgrade one.
2. The player taps the big **Play** button. A round starts. Gloops walk the path.
3. Friends attack by themselves. The player can keep placing and upgrading during the round, and can tap **Fast** to speed time up.
4. Each pop pays seeds. Each leaked gloop costs hearts.
5. When every gloop of the round is gone (popped or leaked), the round ends. The player gets a round bonus of seeds, and the game waits for Play again (or starts the next round by itself if Auto Start is on).
6. Win by finishing the last round with hearts left. Lose when hearts reach 0.

---

## 2. Words and names

Use these names everywhere (code, data, UI, art files). Do not invent others. Do not use any names from other games (see AGENTS.md).

| Word | Meaning |
|---|---|
| Gloop | An enemy. |
| Layer | One level of a gloop. Popping a layer reveals the next one inside (its children). |
| Friend | A tower (an animal you place). |
| Seeds | Money. |
| Hearts | Lives. |
| Round | One wave of gloops. |
| Board | The map you play on. |
| Path | The track the gloops follow. |
| Treehouse | The exit at the end of the path. |
| Pop | To remove a layer. |
| Leak | A gloop reaching the treehouse. |
| Blimp | A big, slow gloop (the Jelly Blimp). |
| Sneaky | A gloop you cannot see unless a friend has special sight. |
| Quick, Heavy, Wonder, Helper | The four friend categories. The MVP has Quick, Heavy, and Helper friends. |

---

## 3. The board

- World size: **1600 x 1200 world units**. Origin top-left. x grows right, y grows down. This is a 4:3 board, the same shape as most iPads in landscape.
- The renderer scales the board to fit the screen (Phaser Scale FIT, centered). Gameplay code only ever uses world units.
- **Play area** (where friends may be placed): x 0..1360, y 100..1200. The top 100 units hold the seeds and hearts counters. The right 240 units (x 1360..1600) hold the shop strip. Nothing is placed there.
- The path is defined by control points in `data/maps/meadow.json`. It is a smooth curve (Catmull-Rom spline, tension 0.5) through those points. Gloops enter at the first point (off the left edge, top) and leave at the last point (off the left edge, bottom). The treehouse is drawn at (60, 1100).
- Path width: **68 units**. A friend cannot be placed if the distance from its center to the path centerline is less than 34 + the friend's footprint.
- Blockers (trees, rocks, a pond) are polygons. A friend cannot be placed if its footprint circle touches one.
- A friend cannot be placed if its footprint circle overlaps another friend's footprint circle, or goes outside the play area.
- Path length of the meadow map is about **5113 units** (measured from the control points with a Catmull-Rom curve). The code must compute the exact value when it bakes the path.

---

## 4. The screen (HUD)

Everything below is in world units on the 1600 x 1200 board. All touch targets are at least **110 x 110 units**, which stays above 64 points even on a small iPad.

### 4.1 Wireframe: normal play (no friend selected)

```text
 x=0                                                  x=1360  x=1600
 y=0  +-----------------------------------------------+--------------+
      | [seed] 650    [heart] 200                      | 3 / 10  [||] |  y 0..110
 y=100+                                               +--------------+
      |                                                | +----------+ |
      |      ~~~~ BOARD (map art) ~~~~                 | |Squirrel  | |  shop card 1
      |                                                | | 200      | |
      |   path: ===========>                           | +----------+ |
      |                   ||                           | |Porcupine | |  card 2
      |   <===============                             | | 260      | |
      |   ||                                           | +----------+ |
      |   ===============>                             | |Bear  375 | |  card 3
      |                  ||                            | +----------+ |
      |   <==============                              | |Penguin   | |  card 4
      |   [treehouse]                                  | | 400      | |
      |                                                | +----------+ |
      |                                                | |Bee  225  | |  card 5
      |                                                | +----------+ |
      |                                                | +----------+ |
      |                                                | |  PLAY /  | |  Play, then
 y=1200+-----------------------------------------------+ |  FAST    | |  Fast button
                                                         +----------+
```

### 4.2 Wireframe: a friend is selected

The upgrade panel replaces the shop cards in the right strip. A Back button at the top of the panel returns to the shop. Tapping empty ground does that too.

```text
      +--------------+
      | 3 / 10  [||] |   round counter + pause
      +--------------+
      | [Back] [Move] |   Back returns to the shop; Move lifts the friend (110 tall)
      | [face] Name  |   header: friend picture and name       (110 tall)
      | [ First  > ] |   targeting button, tap to cycle        (110 tall)
      | +----------+ |
      | | Path 1   | |   upgrade button: picture, name of the
      | | next: .. | |   NEXT upgrade, price, 3 dots for tier  (120 tall)
      | +----------+ |
      | | Path 2   | |
      | +----------+ |
      | | Path 3   | |
      | +----------+ |
      | [ Sell  70 ] |   sell button with refund amount        (110 tall)
      +--------------+
      |  PLAY / FAST |
      +--------------+
```

The friend's range circle is drawn on the board while it is selected.

### 4.3 Exact element boxes (x, y, width, height)

| Element | Box | Notes |
|---|---|---|
| Seeds counter | 20, 15, 290, 80 | seed icon + number |
| Hearts counter | 330, 15, 290, 80 | heart icon + number |
| Round counter | 1370, 10, 150, 90 | the round within the map, like "3 / 10" |
| Pause button | 1490, 0, 110, 110 | gear or double-bar icon |
| Shop card i (i = 0..4) | 1375, 130 + 162 * i, 210, 150 | picture and price. Greyed out if too expensive |
| Upgrade panel | 1365, 125, 230, 830 | replaces the shop cards |
| Back button | 1365, 125, 116, 110 | shown only while a friend is selected; a leaf arrow, no word |
| Move button | 1485, 125, 110, 110 | next to Back; four arrows pointing out |
| Panel header | 1365, 240, 230, 110 | |
| Targeting button | 1365, 355, 230, 110 | |
| Upgrade button j (j = 0..2) | 1365, 470 + 125 * j, 230, 120 | |
| Sell button | 1365, 845, 230, 110 | |
| Play / Fast button | 1380, 995, 200, 190 | |

### 4.4 Behavior of each control

- **Shop card**: tap it to pick that friend. It is dimmed and shakes if the player cannot afford it (seeds < price). Prices shown are for the current difficulty.
- **Placing a friend**: dragging and tapping always both work together (there is no setting for it). Either press a shop card and drag onto the board, or tap a shop card and then tap the board. Either way, a see-through copy of the friend (the ghost) stays on the board with its range circle when the finger lifts; nothing is bought yet. More taps on the board move the ghost there, and dragging the ghost moves it. A big green check and a big red X (each 110 x 110) show whenever a ghost is out: the check places the friend, the X cancels. While a friend is picked, every spot where it may stand is marked with soft green dots. The ghost and circle are red if the spot is not allowed, and the check is disabled. When the finger lifts on a spot that is not allowed, the ghost slides to the nearest allowed spot within `snapRadius` (data/placement.json, 64 units, about two footprints), if there is one. Tapping a placed friend while a ghost is out just moves the ghost.
- **Select a friend**: tap a placed friend. Tap Back, or tap empty ground, to deselect. The shop cards come back.
- **Move button**: tap it to pick the selected friend up and put it somewhere else. It is free and works any time, including during a round. The panel closes and the friend lifts: a see-through copy with its range circle follows the finger (or the mouse pointer), green if the spot is allowed and red if not, while a faint mark stays where the friend was. Press the board and drag, then let go on an allowed spot to put it down (the friend's own old spot does not block it, so it can land right next to where it was). A check and X also appear: the check puts it down at the copy's current spot, the X cancels. Letting go on a spot that is not allowed, tapping the X, or tapping out in the shop strip cancels, and the friend springs back to where it was. The friend keeps everything: upgrades, targeting, pops and cooldowns. The move is a `moveFriend` command, and saves store the new spot.
- **Targeting button**: tap to cycle First, Last, Close, Strong, back to First. Each mode has an icon and a word.
- **Upgrade button**: shows the next upgrade on that path (picture, name, price, three dots with filled dots for tiers owned). One tap buys it at once: the game speaks the upgrade and flashes its big picture. Tapping an upgrade you cannot afford (or a MAX path) only speaks what it does and does not buy. Greyed if too expensive (Section 8.2). A finished path shows "MAX".
- **Sell button**: returns the difficulty's `sellRate` (Easy 100%, Normal 75%) of the seeds spent on that friend (Section 6). On Easy it sells at once. On Normal the player must hold it for 0.6 seconds.
- **Play / Fast button**: before a round it shows a green Play arrow. Tap to start the next round. While a round runs it shows a double arrow; tap to toggle between normal speed (x1) and fast (x3). It is the same button in the same place. If Auto Start is on, the next round starts 1.5 seconds after a round ends.
- **Pause button**: opens the pause overlay (Section 12) and stops the simulation.
- A popped gloop shows a small confetti burst and a floating "+1" (seeds) that drifts up toward the seeds counter.
- A leak shakes the hearts counter and shows "-N".

### 4.5 Sneaky gloops on screen

Sneaky gloops are drawn at about 40% opacity with a sparkle. Friends that cannot see them ignore them completely.

---

## 5. Level flow (states)

```text
Boot -> Title -> MapSelect -> DifficultySelect -> Playing
(Victory on a map that has a next map -> Playing the next map, same difficulty)
Playing has these sub-states:
  Idle        round not running; player builds; waits for Play
  Running     round running; spawner active; waiting for all gloops gone
  RoundEnd    1 second pause: bonus seeds shown, autosave written, then back to Idle
  Paused      overlay open; simulation stopped
  Victory     last round cleared with hearts > 0
  Defeat      hearts reached 0
```

1. Start: seeds = the map's `level.startSeeds` (see Section 6), hearts = difficulty `lives` (full hearts on every map), the round counter shows the next round to play within the map (1 of 10). The map's first real round is `level.firstRound`.
2. Player taps Play: round N starts. The spawner reads round N's groups (Section 7).
3. A round is **over** when the spawner has spawned every enemy in the round AND zero enemies are alive.
4. On round over: seeds += 100 + N. If N equals the map's `level.lastRound` -> Victory. Otherwise write an autosave (the state at the start of round N+1, before it is played) and go to Idle with the counter at N+1.
5. If hearts reach 0 at any time -> Defeat immediately. Stop spawning.
6. **Victory screen**: confetti, "You did it!", this win's stars (3 if no hearts were lost, 2 if at least half the starting hearts are left, otherwise 1; the best per map is saved and shown on the Map screen), buttons: Play Again, Home, and **Next** (a round wooden button with a forward arrow) when the map has a next map. Next starts the next map at the same difficulty with fresh hearts and that map's starting seeds. On the last map there is no Next button.
7. **Defeat screen**: a gentle message ("Oh no! Try again?"), buttons: Try Round Again (restores the autosave from the start of the round that was lost; free, any difficulty), Start Over, Home.
8. If the app is closed mid-round, the autosave from the start of that round is used when the player returns ("Continue" on the title screen).

---

## 6. Economy (all formulas)

| Thing | Formula |
|---|---|
| Starting seeds | the map's `level.startSeeds`: a number (both difficulties) or one number per difficulty (see the table below) |
| Friend price | `round5(baseCost * priceMult)` where `round5(x) = Math.round(x / 5) * 5` |
| Upgrade price | `max(5, round5(upgradeCost * upgradeMult))`. `upgradeMult` is its own number per difficulty (Easy 0.5, Normal 1). `priceMult` does not touch upgrades |
| Seeds per pop | the popped layer's EnemyDef `cash` (1 for most, 3 for clay, 20 for the jelly blimp). Paid once per layer popped, including layers popped by leftover damage |
| Round bonus | `100 + roundNumber` seeds when a round is over |
| Sell refund | `Math.floor(sellRate * totalSeedsPaidForThisFriend)`. `sellRate` is per difficulty (Easy 1, Normal 0.75). The total includes the friend's price and every upgrade price actually paid |
| Seeds are whole numbers | prices are multiples of 5; pops pay whole numbers |

Easy examples (priceMult 0.85): Acorn Squirrel 200 -> 170. Porcupine Pal 260 -> 220. Thunderclap Bear 375 -> 320. Snowball Penguin 400 -> 340. Honey Bee 225 -> 190.

### Levels: starting seeds per map

Each map is a level of ten rounds, played in order. Rounds are the real rows of `rounds.json`, so the round bonus is still `100 + the real round number`.

| Order | Map | Theme | Rounds | Starting seeds Easy | Starting seeds Normal |
|---|---|---|---|---|---|
| 1 | Sunny Meadow (`meadow`) | meadow | 1-10 | 650 | 650 |
| 2 | Autumn Woods (`autumn_woods`) | autumn | 11-20 | 2400 | 2400 |
| 3 | Lily Pond (`lily_pond`) | pond | 21-30 | 5300 | 6000 |
| 4 | Snowy Hill (`snowy_hill`) | snow | 31-40 | 9700 | 11000 |
| 5 | Twilight Garden (`twilight_garden`) | twilight | 41-50 | 17000 | 19500 |
| 6 | Sandy Shore (`sandy_shore`) | beach | 51-60 | 29000 | 33000 |
| 7 | Mushroom Hollow (`mushroom_hollow`) | mushroom | 61-70 | 41000 | 46000 |
| 8 | Berry Orchard (`berry_orchard`) | orchard | 71-80 | 54000 | 61000 |
| 9 | Rocky Canyon (`rocky_canyon`) | canyon | 81-90 | 69500 | 78500 |
| 10 | Cloud Castle (`cloud_castle`) | cloud | 91-100 | 86000 | 97000 |

Maps 5 to 10 each start with about 1.08 times (Easy) and 1.22 times (Normal) the seeds earned in all the rounds before them. They are starting values chosen with the test bot and are James's to change.

### The six later maps

| Map | How the road is built |
|---|---|
| Twilight Garden | One road spirals inward from the left edge. The treehouse is in the centre. Boss rush (Section 9.3). |
| Sandy Shore | The road enters from the RIGHT edge and the treehouse is on the left. The sea runs along the bottom: friends cannot stand in the water, and tide-pool blockers add more. |
| Mushroom Hollow | One road splits into three parallel lanes around two mushroom islands and they rejoin. Gloops take the lanes in turn. |
| Berry Orchard | Two entrances, LEFT edge and RIGHT edge. The roads merge and run down to the treehouse at the bottom centre. |
| Rocky Canyon | A narrow canyon: one long road from the top edge, mostly rock blockers, few places to build. The treehouse is bottom-right. |
| Cloud Castle | Three entrances (left, top, bottom) that merge in two stages into one road to the treehouse on the right. The hardest map. |

Hearts are full on every map (Easy 200, Normal 150). Seeds, hearts and friends do not carry over from one map to the next. The 40-round totals below describe the rounds table, not any one play.

### Economy checkpoints (upper bound if every gloop is popped)

Generated from `rounds.json` and `enemies.json`. "Seeds earned" = 650 start + pop seeds + round bonuses.

| Round | Cumulative RBE spawned | Cumulative seeds earned (start 650 + pops + round bonuses) |
|---|---|---|
| 5 | 205 | 1370 |
| 10 | 664 | 2369 |
| 15 | 1377 | 3647 |
| 20 | 2403 | 5263 |
| 25 | 3971 | 7418 |
| 30 | 5951 | 9681 |
| 35 | 9026 | 12707 |
| 40 | 13816 | 16192 |


Total RBE spawned over the 40 rounds: **13816**. Total seeds if every gloop is popped: **16192**. These are starting balance figures.

---

## 7. Rounds

- The full list is `data/rounds.json` (40 rounds). The table in 7.2 is generated from it.
- Each round has groups. A group spawns `count` enemies of one type. The first spawns `start` seconds after the round begins and the last spawns `end` seconds after; the rest are evenly spaced: `spacing = (end - start) / (count - 1)`. If `count` is 1, spawn at `start`. Time is simulation time, so Fast mode runs it faster.
- `mods` on a group apply to every enemy in it. A mod must be in that enemy's `allowedMods`, or the data is invalid.
- In the starter data the groups of a round come one after another with a 2 second gap. The spawner must also support groups that overlap in time.
- `hint` is a short plain sentence shown at the start of that round if Game Hints is on.
- A round may name a `boss` (an enemy id). The boss walks in after the round's last gloop has spawned, plus its `arrivalDelay`. The round ends only when every gloop and the boss are gone. Rounds 10, 20, 30 and 40 name one (Section 9.3). The no-tower check and the RBE totals in this section count the groups only.
- The game has rounds 1..100 (ten per map). A round may instead name `bosses`, a list of `{id, delay}`: each boss arrives `delay` seconds after the round's last gloop has spawned (this replaces that boss's own `arrivalDelay`). A round names `boss` or `bosses`, never both. The round ends only when every boss is gone. Rounds 41-100 grow the load by a growing factor over the last round of the map before (1.3 up to 6.0, a little more on map 10).
- The first MVP had rounds 1..40. Easy and Normal both play rounds 1..40 in the MVP. Normal grows to 60 rounds in a later phase.

### 7.1 No-tower check (used by tests)

With no friends placed, both Easy (200 hearts) and Normal (150 hearts) reach 0 hearts **during round 5**. The total RBE of rounds 1-4 is 145, and round 5 brings the total to 205, which is more than 150 and more than 200. This assumes each round starts only after the previous one is over.

### 7.2 All 40 rounds

RBE = hearts lost if everything leaks. "Seeds from pops" = seeds if everything is popped (not counting the round bonus).

| Round | Groups (count, mods, enemy, spawn window) | Total RBE | Seeds from pops* | Hint |
|---|---|---|---|---|
| 1 | 20 berry (0-11.4s) | 20 | 20 | Berry gloops! Put an Acorn Squirrel near the path. |
| 2 | 30 berry (0-17.4s) | 30 | 30 |  |
| 3 | 25 berry (0-14.4s); 5 blueberry (16.4-18.8s) | 35 | 35 |  |
| 4 | 30 berry (0-17.4s); 15 blueberry (19.4-27.8s) | 60 | 60 | Blueberry gloops pop into a berry. |
| 5 | 10 berry (0-5.4s); 25 blueberry (7.4-21.8s) | 60 | 60 |  |
| 6 | 15 berry (0-8.4s); 15 blueberry (10.4-18.8s); 5 lime (20.8-23s) | 60 | 60 | Lime gloops are a little faster. |
| 7 | 20 blueberry (0-11.4s); 12 lime (13.4-19.45s) | 76 | 76 |  |
| 8 | 10 berry (0-5.4s); 15 blueberry (7.4-15.8s); 12 lime (17.8-23.85s); 4 lemon (25.85-27.35s) | 92 | 92 | Lemon gloops are fast! |
| 9 | 25 lime (0-13.2s); 6 lemon (15.2-17.7s) | 99 | 99 |  |
| 10 | 20 blueberry (0-11.4s); 20 lime (13.4-23.85s); 8 lemon (25.85-29.35s) | 132 | 132 |  |
| 11 | 20 lime (0-10.45s); 12 lemon (12.45-17.95s) | 108 | 108 |  |
| 12 | 20 lime (0-10.45s); 15 lemon (12.45-19.45s); 3 bubblegum (21.45-22.45s) | 135 | 135 | Bubblegum gloops are the fastest. |
| 13 | 20 lemon (0-9.5s); 6 bubblegum (11.5-14s) | 110 | 110 |  |
| 14 | 30 blueberry (0-17.4s); 25 lime (19.4-32.6s); 15 lemon (34.6-41.6s); 5 bubblegum (43.6-45.6s) | 220 | 220 |  |
| 15 | 20 lemon (0-9.5s); 12 bubblegum (11.5-17s) | 140 | 140 |  |
| 16 | 40 lime (0-21.45s); 10 bubblegum (23.45-27.95s) | 170 | 170 |  |
| 17 | 25 lemon (0-12s); 20 bubblegum (14-23.5s) | 200 | 200 |  |
| 18 | 15 bubblegum (0-7s); 6 shadow (9-13s) | 141 | 141 | Shadow gloops ignore booms. Use other friends! |
| 19 | 30 lemon (0-14.5s); 10 bubblegum (16.5-21s); 8 shadow (23-28.6s) | 258 | 258 |  |
| 20 | 25 bubblegum (0-12s); 12 shadow (14-22.8s) | 257 | 257 |  |
| 21 | 50 lime (0-26.95s); 20 lemon (28.95-38.45s); 10 shadow (40.45-47.65s) | 340 | 340 |  |
| 22 | 30 bubblegum (0-14.5s); 12 shadow (16.5-25.3s); 4 sneaky berry (27.3-29.1s) | 286 | 286 | Some gloops are sneaky! Keen Eyes or Bright Ring can see them. |
| 23 | 40 lemon (0-19.5s); 20 shadow (21.5-36.7s) | 380 | 380 |  |
| 24 | 40 bubblegum (0-19.5s); 10 shadow (21.5-28.7s); 10 sneaky lemon (30.7-35.2s) | 350 | 350 |  |
| 25 | 12 shadow (0-8.8s); 4 clay (10.8-13.8s) | 212 | 184 | Clay gloops are tough. Each one takes many hits. |
| 26 | 30 bubblegum (0-14.5s); 6 clay (16.5-21.5s) | 270 | 228 |  |
| 27 | 15 shadow (0-11.2s); 10 sneaky lemon (13.2-17.7s); 8 clay (19.7-26.7s) | 365 | 309 |  |
| 28 | 30 bubblegum (0-14.5s); 20 bouncy lime (16.5-26.95s); 10 clay (28.95-37.95s) | 410 | 340 |  |
| 29 | 20 shadow (0-15.2s); 12 clay (17.2-28.2s) | 460 | 376 |  |
| 30 | 20 bubblegum (0-9.5s); 15 sneaky bubblegum (11.5-18.5s); 15 clay (20.5-34.5s) | 475 | 370 |  |
| 31 | 20 shadow (0-15.2s); 18 clay (17.2-34.2s) | 580 | 454 |  |
| 32 | 40 bubblegum (0-19.5s); 20 bouncy lemon (21.5-31s); 12 clay (33-44s) | 520 | 436 |  |
| 33 | 10 sneaky shadow (0-7.2s); 20 clay (9.2-28.2s) | 510 | 370 |  |
| 34 | 30 bubblegum (0-14.5s); 24 clay (16.5-39.5s) | 630 | 462 |  |
| 35 | 25 shadow (0-19.2s); 28 clay (21.2-48.2s) | 835 | 639 |  |
| 36 | 30 clay (0-29s); 6 helmet clay (31-36s) | 780 | 468 | Helmets! Helmet gloops have double toughness. |
| 37 | 20 clay (0-19s); 10 helmet clay (21-30s); 20 bouncy bubblegum (32-41.5s) | 800 | 490 |  |
| 38 | 20 helmet clay (0-19s); 10 sneaky clay (21-30s) | 800 | 390 |  |
| 39 | 30 shadow (0-23.2s); 25 helmet clay (25.2-49.2s) | 1080 | 655 |  |
| 40 | 40 bubblegum (0-19.5s); 30 clay (21.5-50.5s); 10 helmet clay (52.5-61.5s); 1 jelly_blimp (63.5-63.5s) | 1330 | 792 | A Jelly Blimp! It is big and slow. Honey and Blimp Buster help. |


---

## 8. Friends (towers)

The MVP has 5 friends. Every friend has 3 upgrade paths with 3 tiers each. All numbers are **starting balance**. Prices are Normal prices; Easy friend prices are x0.85 rounded to the nearest 5. Easy upgrade prices are x0.5 rounded to the nearest 5 (Section 6). The "N / E" upgrade columns below show the older x0.85 Easy numbers; the game uses `upgradeMult`.

Four categories exist: Quick, Heavy, Wonder, Helper. The MVP uses Quick, Heavy, and Helper. Wonder is for later.

### 8.1 Shared rules

- Every friend starts with `baseAttack` from its TowerDef. Buying an upgrade applies that upgrade's `effects` in order to a copy of `baseAttack`. Effects: `add` (add the value), `mul` (multiply), `set` (replace). Recompute from the base each time; never edit in place.
- A friend is placed with targeting mode **first**.
- A friend attacks when its cooldown is 0 and it has a valid target in range. After attacking, add `rate` seconds to the cooldown. The cooldown counts down only while the simulation runs.
- All friends are placed on land. No water in the MVP.
- Friends never move, never die, and cannot be damaged.

### 8.2 Upgrade rules (crosspath)

- Upgrades on a path must be bought in order: tier 1, then 2, then 3.
- **Every path may reach tier 3**, in any order and in any mix. A friend can finish all nine upgrades (3-3-3).
- Legal examples (tiers of paths 1/2/3): 3-2-0, 3-0-1, 1-1-1, 3-3-3. Illegal: skipping a tier, or a fourth tier on a path.
- The UI greys out an upgrade only when it is too expensive. A finished path shows "MAX". The pure function `canBuyUpgrade(tower, path)` enforces the rule, and has unit tests.

### 8.3 Look of a friend

The picture of a friend depends on its highest-tier path. If no upgrade is bought it uses the base picture. If two paths are tied for highest, the lower-numbered path wins. Art keys: `base`, `p1t1` through `p3t3`. Placeholder art ignores this and just shows the base shape with small tier dots.

### 8.4 Friend data

### Acorn Squirrel  (`acorn_squirrel`)

Tosses acorns at gloops. Cheap and friendly.

| Field | Value |
|---|---|
| Category | Quick |
| Price (Normal / Easy) | 200 / 170 seeds |
| Footprint (placement radius) | 28 |
| Attack kind | `straight` (projectile `acorn`) |
| Damage type | `poke` |
| Damage | 1 |
| Pierce | 2 |
| Rate (seconds between attacks) | 0.95 |
| Range | 190 |
| Projectile speed | 700 |
| Count / spread | 1 / 0 deg |
| Splash radius | 0 |
| Slow (factor, seconds) | 1, 0 |
| Blimp bonus | 0 |
| Sees sneaky | false |
| Placeholder color | #8D6E63 |

| Path | Tier | Upgrade | Price N / E | Effects (applied in order) | Kid text |
|---|---|---|---|---|---|
| 1: Sharp Acorns | 1 | Sharp Acorns | 140 / 120 | pierce +2 | Acorns pop 2 more gloops. |
| 1: Sharp Acorns | 2 | Razor Acorns | 220 / 185 | pierce +3 | Acorns pop 3 more gloops. |
| 1: Sharp Acorns | 3 | Spiky Acorns | 500 / 425 | damage +1; pierce +2 | Acorns hit twice as hard. |
| 2: Fast Paws | 1 | Quick Paws | 100 / 85 | rate x0.85 | Throws a bit faster. |
| 2: Fast Paws | 2 | Quicker Paws | 190 / 160 | rate x0.8 | Throws even faster. |
| 2: Fast Paws | 3 | Triple Toss | 450 / 385 | count = 3; spreadDeg = 14 | Throws 3 acorns at once. |
| 3: Far Sight | 1 | Far Sight | 90 / 75 | range +30 | Sees farther. |
| 3: Far Sight | 2 | Keen Eyes | 200 / 170 | range +20; seesSneaky = true | Can see sneaky gloops. |
| 3: Far Sight | 3 | Hawk Eye | 575 / 490 | range +60; damage +2; pierce +2; rate x1.1 | Very long range, hits hard. |

### Porcupine Pal  (`porcupine_pal`)

Shoots quills in every direction. Great at corners.

| Field | Value |
|---|---|
| Category | Quick |
| Price (Normal / Easy) | 260 / 220 seeds |
| Footprint (placement radius) | 28 |
| Attack kind | `ring` (projectile `quill`) |
| Damage type | `poke` |
| Damage | 1 |
| Pierce | 1 |
| Rate (seconds between attacks) | 1.4 |
| Range | 110 |
| Projectile speed | 500 |
| Count / spread | 8 / 0 deg |
| Splash radius | 0 |
| Slow (factor, seconds) | 1, 0 |
| Blimp bonus | 0 |
| Sees sneaky | false |
| Placeholder color | #A1887F |

| Path | Tier | Upgrade | Price N / E | Effects (applied in order) | Kid text |
|---|---|---|---|---|---|
| 1: Fast Quills | 1 | Faster Quills | 150 / 130 | rate x0.8 | Shoots faster. |
| 1: Fast Quills | 2 | Even Faster Quills | 220 / 185 | rate x0.8 | Shoots even faster. |
| 1: Fast Quills | 3 | Quill Storm | 600 / 510 | rate x0.55 | Shoots very fast. |
| 2: Long Quills | 1 | Long Quills | 100 / 85 | range +25 | Quills fly farther. |
| 2: Long Quills | 2 | Longer Quills | 225 / 190 | range +30; pierce +1 | Quills fly farther and pop 1 more. |
| 2: Long Quills | 3 | Razor Quills | 550 / 470 | damage +1; pierce +2 | Quills hit harder and pop more. |
| 3: More Quills | 1 | More Quills | 150 / 130 | count = 10 | 10 quills each shot. |
| 3: More Quills | 2 | Even More Quills | 150 / 130 | count = 12 | 12 quills each shot. |
| 3: More Quills | 3 | Quill Fountain | 450 / 385 | count = 16; rate x0.9 | 16 quills each shot. |

### Thunderclap Bear  (`thunderclap_bear`)

Throws a big boom that pops a whole crowd. Shadow gloops ignore it.

| Field | Value |
|---|---|
| Category | Heavy |
| Price (Normal / Easy) | 375 / 320 seeds |
| Footprint (placement radius) | 32 |
| Attack kind | `arc` (projectile `clap`) |
| Damage type | `boom` |
| Damage | 1 |
| Pierce | 12 |
| Rate (seconds between attacks) | 1.5 |
| Range | 210 |
| Projectile speed | 450 |
| Count / spread | 1 / 0 deg |
| Splash radius | 70 |
| Slow (factor, seconds) | 1, 0 |
| Blimp bonus | 0 |
| Sees sneaky | false |
| Placeholder color | #795548 |

| Path | Tier | Upgrade | Price N / E | Effects (applied in order) | Kid text |
|---|---|---|---|---|---|
| 1: Bigger Clap | 1 | Bigger Clap | 250 / 215 | splashRadius +20 | The boom is wider. |
| 1: Bigger Clap | 2 | Heavy Clap | 650 / 555 | damage +1 | The boom hits harder. |
| 1: Bigger Clap | 3 | Giant Clap | 1100 / 935 | splashRadius +30; pierce +8; damage +1 | A huge boom that pops many. |
| 2: Quick Stomp | 1 | Quick Stomp | 250 / 215 | rate x0.8 | Reloads faster. |
| 2: Quick Stomp | 2 | Rapid Stomp | 400 / 340 | rate x0.75 | Reloads much faster. |
| 2: Quick Stomp | 3 | Blimp Buster | 1000 / 850 | blimpBonus +10; damage +1 | Does extra to big jelly blimps. |
| 3: Long Throw | 1 | Long Throw | 200 / 170 | range +40 | Throws farther. |
| 3: Long Throw | 2 | Far Clap | 300 / 255 | range +40; splashRadius +10 | Throws farther, wider boom. |
| 3: Long Throw | 3 | Triple Clap | 700 / 595 | count = 3 | Throws 3 booms at once. |

### Snowball Penguin  (`snowball_penguin`)

Sends out a chilly ring that slows every gloop nearby.

| Field | Value |
|---|---|
| Category | Quick |
| Price (Normal / Easy) | 400 / 340 seeds |
| Footprint (placement radius) | 28 |
| Attack kind | `pulse` (projectile `chill_ring`) |
| Damage type | `chill` |
| Damage | 1 |
| Pierce | 40 |
| Rate (seconds between attacks) | 2 |
| Range | 90 |
| Projectile speed | 0 |
| Count / spread | 1 / 0 deg |
| Splash radius | 0 |
| Slow (factor, seconds) | 0.4, 1.5 |
| Blimp bonus | 0 |
| Sees sneaky | false |
| Placeholder color | #4FC3F7 |

| Path | Tier | Upgrade | Price N / E | Effects (applied in order) | Kid text |
|---|---|---|---|---|---|
| 1: Deep Chill | 1 | Longer Chill | 150 / 130 | slowDuration +0.7 | Gloops stay slow longer. |
| 1: Deep Chill | 2 | Deep Chill | 300 / 255 | slowFactor = 0.25 | Gloops get even slower. |
| 1: Deep Chill | 3 | Frost Storm | 900 / 765 | rate x0.6; damage +1 | Pulses faster and pops 1 more layer. |
| 2: Bigger Ring | 1 | Bigger Ring | 150 / 130 | range +25 | The ring reaches farther. |
| 2: Bigger Ring | 2 | Bright Ring | 200 / 170 | range +25; seesSneaky = true | Reaches farther and can see sneaky gloops. |
| 2: Bigger Ring | 3 | Blizzard | 1200 / 1020 | range +50; damage +1 | A giant ring that pops 1 more layer. |
| 3: Quick Pulse | 1 | Quick Pulse | 200 / 170 | rate x0.8 | Pulses faster. |
| 3: Quick Pulse | 2 | Snow Flurry | 350 / 300 | rate x0.7 | Pulses much faster. |
| 3: Quick Pulse | 3 | Snowball Rain | 900 / 765 | rate x0.7; damage +1 | Pulses very fast and hits harder. |

### Honey Bee  (`honey_bee`)

Drops sticky honey that slows gloops down. Does not pop them at first.

| Field | Value |
|---|---|
| Category | Helper |
| Price (Normal / Easy) | 225 / 190 seeds |
| Footprint (placement radius) | 26 |
| Attack kind | `straight` (projectile `honey`) |
| Damage type | `sticky` |
| Damage | 0 |
| Pierce | 1 |
| Rate (seconds between attacks) | 1 |
| Range | 170 |
| Projectile speed | 600 |
| Count / spread | 1 / 0 deg |
| Splash radius | 0 |
| Slow (factor, seconds) | 0.5, 4 |
| Blimp bonus | 0 |
| Sees sneaky | false |
| Placeholder color | #FFC107 |

| Path | Tier | Upgrade | Price N / E | Effects (applied in order) | Kid text |
|---|---|---|---|---|---|
| 1: Thick Honey | 1 | Thick Honey | 200 / 170 | slowDuration +3 | Honey lasts longer. |
| 1: Thick Honey | 2 | Extra Sticky | 300 / 255 | slowFactor = 0.35 | Honey slows more. |
| 1: Thick Honey | 3 | Honey Pop | 800 / 680 | slowFactor = 0.3; damage +1 | Honey slows a lot and pops 1 layer. |
| 2: Honey Splash | 1 | Bigger Drops | 100 / 85 | splashRadius = 35; pierce = 10 | Honey splashes a little and sticks to up to 10 gloops. |
| 2: Honey Splash | 2 | Honey Splatter | 650 / 555 | splashRadius = 70; pierce = 20 | Honey splashes wide and sticks to up to 20 gloops. |
| 2: Honey Splash | 3 | Honey Hose | 1200 / 1020 | rate x0.3 | Sprays honey very fast. |
| 3: Sweet Strength | 1 | Stickier | 280 / 240 | slowDuration +2 | Honey lasts a bit longer. |
| 3: Sweet Strength | 2 | Stronger Glue | 400 / 340 | slowFactor = 0.4 | Honey slows more. |
| 3: Sweet Strength | 3 | Giant Honey | 1000 / 850 | slowsBlimps = true; range +30 | Honey even slows big jelly blimps. |



---

## 9. Gloops (enemies)

### 9.1 The 8 MVP types

| Id | Name | Layer HP | Speed (Easy) | Radius | Seeds per pop | Children | Immune to | Allowed mods | RBE | Color |
|---|---|---|---|---|---|---|---|---|---|---|
| `berry` | Berry Gloop | 1 | 120 | 18 | 1 | none | none | sneaky, bouncy | 1 | #E53935 |
| `blueberry` | Blueberry Gloop | 1 | 156 | 18 | 1 | 1 x berry | none | sneaky, bouncy | 2 | #1E88E5 |
| `lime` | Lime Gloop | 1 | 192 | 18 | 1 | 1 x blueberry | none | sneaky, bouncy | 3 | #43A047 |
| `lemon` | Lemon Gloop | 1 | 264 | 18 | 1 | 1 x lime | none | sneaky, bouncy | 4 | #FDD835 |
| `bubblegum` | Bubblegum Gloop | 1 | 300 | 18 | 1 | 1 x lemon | none | sneaky, bouncy | 5 | #F48FB1 |
| `shadow` | Shadow Gloop | 1 | 192 | 20 | 1 | 2 x bubblegum | boom | sneaky | 11 | #424242 |
| `clay` | Clay Gloop | 10 | 240 | 26 | 3 | 2 x bubblegum | none | sneaky, helmet | 20 | #C8896B |
| `jelly_blimp` | Jelly Blimp | 150 | 84 | 60 | 20 | 4 x clay | none | helmet | 230 | #AB47BC |


How to read the table:

- **Layer HP**: how many hits that layer takes before it pops. Most layers take 1 hit. Clay takes 10. The jelly blimp takes 150 (Normal; Easy multiplies it by 0.7 and rounds, giving 105).
- **Speed**: world units per second on Easy. The difficulty `speedMult` multiplies it (Normal = 1.1).
- **Children**: what appears when this layer pops, at the same place on the path.
- **RBE**: total hits to clear the gloop and everything inside it. If it leaks, the player loses that many hearts (using what is left of it: Section 10.2).
- Berry, Blueberry, Lime, Lemon, Bubblegum form a chain: each pops into the one before it (Bubblegum -> Lemon -> Lime -> Blueberry -> Berry). Higher layers are faster.
- **Shadow** gloops ignore boom damage. Boom attacks pass through them.
- **Clay** gloops are tough single layers that pop into two Bubblegum.
- The **Jelly Blimp** is the MVP's big gloop: slow, huge, and it pops into 4 Clay gloops. It is a "blimp": slows from honey and chill do not work on it unless a friend has `slowsBlimps`.

### 9.2 Modifiers

A modifier is a property on one gloop. It is shown in the picture. A gloop can have several.

| Mod | Look | Effect | Allowed on |
|---|---|---|---|
| sneaky | see-through, sparkle | Cannot be targeted or hit by friends without `seesSneaky`. Projectiles pass through it. Pulses and splashes skip it. | every type except the jelly blimp |
| bouncy | small spring on top | After it first takes damage, every 3.0 seconds it regains one layer, up to the layer it began as (Section 10.4). | berry, blueberry, lime, lemon, bubblegum |
| helmet | metal band | The layer has double hit points (clay becomes 20). | clay, jelly blimp |

- A gloop's children inherit its mods if the child's `allowedMods` include them. Example: a sneaky shadow pops into sneaky bubblegums. A helmet jelly blimp pops into helmet clays. A helmet clay pops into plain bubblegums.
- The first sneaky gloops appear in round 22. Helmets first appear in round 36. Bouncy first appears in round 28.

### 9.3 Bosses

Each map ends with its own boss, a friendly giant fruit jelly. It arrives at the end of the map's last round (10, 20, 30, 40) after the normal wave has finished spawning (`arrivalDelay` 2 seconds). Beating the boss and everything else in the round wins the map. In `data/enemies.json` a boss is an ordinary enemy (one layer, no children, `isBlimp: true`, so Easy scales its health by 0.7, slows do not work on it, and Blimp Buster bonuses do) with a `boss` block; `data/rounds.json` names it in the round's `boss` field. Pops pay seeds like any gloop. If a boss reaches the treehouse it costs its fixed `leakHearts`, however hurt it is. That is always below Easy's 200 and Normal's 150 hearts, so one leak is never an instant loss. A boss never has the sneaky or bouncy mods.

| Id | Map (round) | Health | Speed | Radius | Leak | Move |
|---|---|---|---|---|---|---|
| `big_berry` | Sunny Meadow (10) | 80 | 44 | 70 | 40 hearts | Every 4 s it sheds 2 or 3 berry gloops onto the road at its place. |
| `pumpkin_pudding` | Autumn Woods (20) | 180 | 44 | 76 | 60 hearts | Every 6 s it hides under a leaf pile for 2 s: untargetable, takes no damage (shots pass through), and keeps walking at half speed. Then it pops out. |
| `grape_gulper` | Lily Pond (30) | 210 | 42 | 82 | 80 hearts | Every 5 s it hops 240 units further along the road, instantly (drawn as an arc jump with a squash). |
| `king_jelly` | Snowy Hill (40) | 100 (x 2 in phase one, x 1 in phase two) | 40 | 96 | 100 hearts | Phase one wears a snowy helmet (the helmet mod: double health). When it is gone the helmet breaks, one Jelly Blimp appears at its place, and the King carries on at normal health. It pops for real only in phase two. |

Health is Normal; Easy multiplies it by 0.7 and rounds. These numbers are starting values chosen with the test bot (`tests/sim/bot.ts`); they are James's to change. The boss health bar sits top-center on the HUD: a wooden plank with the boss's picture and a fill bar (King Jelly's bar covers both phases and has a notch where the helmet ends). It slides in when the boss arrives and shows only while a boss is alive. When a boss pops, a big burst of confetti plays (scaled by Effects).

Maps 5 to 10 add more bosses (ADR 0022). Hit points are Normal; Easy multiplies by 0.7. All arrive 2 seconds after the wave (`arrivalDelay`).

| Id | Map (round) | Health | Speed | Radius | Leak | Move |
|---|---|---|---|---|---|---|
| `shell_shock` | Sandy Shore (60) | 800 | 44 | 84 | 110 | Every 7 s it pulls into its shell for 3 s: immune (shots do nothing) but still visible and targetable. |
| `spore_splat` | Mushroom Hollow (70) | 950 | 44 | 86 | 115 | Sheds 3 or 4 lime gloops every 4 s (the `shed` move with its own numbers). |
| `petal_puff` | Berry Orchard (80) | 800 | 42 | 88 | 120 | Every 4 s it heals 4 percent of its health, with a sparkle. |
| `rocky_roll` | Rocky Canyon (90) | 1300 | 44 | 92 | 125 | Every 6 s it rolls at 3 times its speed for 2 s, with dust. |
| `storm_squish` | Cloud Castle (100) | 350 (x 2 in phase one) | 40 | 100 | 130 | The `phases` move: when phase one breaks it splits and summons 2 Jelly Blimps. |

Twilight Garden (rounds 41-50) is a boss rush: the earlier four bosses come back, one at a time in rounds 42, 44, 46 and 47, two at a time in rounds 48 and 49, and all four one after another on round 50 (delays 0, 8, 16 and 24 seconds).

### 9.4 Damage types and immunity

Damage types: `poke`, `boom`, `chill`, `sticky`, and `zap` (reserved for later). An enemy with a damage type in `immune` is not hit by an attack of that type: the projectile passes through, uses no pierce, and does nothing.

---

## 10. Combat rules (exact)

### 10.1 Targeting modes

A friend only considers enemies that are inside its range (distance from friend center to enemy center minus enemy radius is at most the range), alive, and visible to it (not sneaky, or the friend `seesSneaky`), and not immune to the attack's damage type.

| Mode | Picks |
|---|---|
| first | the enemy furthest along the path (largest path distance) |
| last | the enemy least far along the path |
| close | the enemy closest to the friend |
| strong | the enemy with the most RBE left; ties go to first |

Pulse friends (Snowball Penguin) ignore targeting mode, since they hit everything in range, but the button still shows.

### 10.2 Leaks and hearts

When an enemy reaches the end of the path it is removed and hearts -= its **current RBE** (a boss costs its fixed `leakHearts` instead, Section 9.3). Current RBE = (hit points left on its current layer) + (the RBE of each child, with the same mods). Hearts never go below 0.

### 10.3 Attack kinds

- **straight** (Acorn Squirrel, Honey Bee): spawn `count` projectiles aimed at the target's predicted position (lead the target using its path speed). With `count` > 1, projectiles are spread evenly across `spreadDeg` degrees between neighbors, centered on the aim line. A projectile has radius 12 and flies in a straight line at `projectileSpeed`. It disappears after traveling `range` + 100 units. When it overlaps an enemy it can hit (enemy radius + 12), it hits it. Each projectile can hit each enemy only once. After `pierce` different enemies are hit, it disappears. If `splashRadius` > 0 the projectile instead explodes on its first hit (see splash).
- **arc** (Thunderclap Bear): lobbed. Spawn `count` shells. Shell 0 aims at the target's predicted landing position. With `count` >= 2, shells land on a circle of radius 50 around the aim point at angles 90 degrees + k * 360 / count. A shell flies at `projectileSpeed` in a straight line over the board and explodes when it arrives (it cannot hit anything on the way).
- **ring** (Porcupine Pal): spawn `count` quills at equal angles around the friend. The first volley starts at angle 0; the next volley starts at half a step (180 / count degrees) and they alternate. Each quill has radius 8, flies `range` units and disappears, and hits up to `pierce` different enemies. The friend only fires when a valid target is in range.
- **pulse** (Snowball Penguin): instant. Hits every valid enemy within `range` of the friend, nearest first, up to `pierce` enemies. No projectile; the renderer draws an expanding ring. The friend only fires when at least one valid target is in range.

### 10.4 Splash

When a projectile with `splashRadius` > 0 explodes (on its first hit, or on arrival for arc shells), it hits every valid enemy within `splashRadius` of the explosion center (enemy radius counts: distance - radius <= splashRadius), nearest to the center first, up to `pierce` enemies. A hit from splash is the same as any other hit.

### 10.5 What a hit does

For a hit with damage type T from an attack:

1. If the enemy is immune to T, nothing happens.
2. `dmg = attack.damage`, plus `attack.blimpBonus` if the enemy is a blimp.
3. If `attack.slowDuration` > 0 and (the enemy is not a blimp, or `slowsBlimps`): set the enemy's slow to the stronger of its current slow and the new one (lowest `slowFactor`, longest remaining time). Slowed enemies move at speed x slowFactor. A hit with `dmg` = 0 still applies the slow.
4. If `dmg` > 0, subtract it from the enemy's current layer hit points.
5. While the current layer's hit points are 0 or below, **pop** it:
   - pay the layer's `cash` in seeds;
   - the layer is replaced by its children: each child is spawned at the same path distance (child number k is placed k * 12 units further back, and not below 0) with the inherited mods;
   - if damage is left over (the negative hit points, as a positive number), apply that leftover damage to **each child** right away, with the same damage type and the same rules (immunity and sneaky still checked; leftover is not applied to children that are immune);
   - the children are added to the hit list of the projectile that popped it, so one projectile never hits the same family twice.
6. If the enemy had the bouncy mod and took any damage, start its regrow timer if not already running.

### 10.6 Regrow (bouncy)

A bouncy enemy has a regrow timer. When it first takes damage the timer starts at 3.0 seconds. Every time it reaches 0 and the enemy is below its starting type, the enemy becomes the type in its `regrowInto` (full hit points for that layer) and the timer restarts at 3.0 seconds. Stop when it is back at its starting type. The starting type is remembered as `regrowCap`. A child spawned from a bouncy parent keeps the parent's `regrowCap`.

### 10.7 Slows and speed

Enemy speed per second = `def.speed * difficulty.speedMult * slowFactor` (slowFactor = 1 when not slowed). Path distance += speed * dt.

---

## 11. Difficulty

From `data/difficulties.json`:

| Id | Name | Hearts | Start seeds | Price x | Speed x | Blimp HP x | Rounds |
|---|---|---|---|---|---|---|---|
| easy | Easy | 200 | 650 | 0.85 | 1.0 | 0.7 | 1-40 |
| normal | Normal | 150 | 650 | 1.0 | 1.1 | 1.0 | 1-40 |

The `Start seeds` and `Rounds` columns are no longer used to start a game: the map's `level` decides both (Section 6). Hearts, prices, speed and blimp hit points still come from here.

Blimp hit points are `Math.round(def.hp * blimpHpMult)`, doubled by helmet.

Later phases add Hard and more modes. They are not part of the MVP.

---

## 12. Menus and screens (every item)

All buttons are at least 110 x 110 units. Words are short and always paired with a picture, because the main player is five.

### 12.1 Boot / loading
- Leafguard logo, a progress bar made of seeds. No text beyond "Loading".

### 12.2 Title screen
- Big **Play** button (center).
- **Continue** button (only if an autosave exists).
- **Settings** gear (bottom right).
- **Home** button (bottom left): goes back to the Arcade Hub URL (https://jmitchell238.github.io/arcade-hub/).
- **Parent corner**: an invisible 110 x 110 area at the top right. Press and hold 2 seconds to open the Parent screen.
- Animated treehouse scene with a friend waving.

### 12.3 Map select
- Ten cards in two rows of five (the grid picks the biggest cards that fit one to three rows; a card is never under 110 units): Sunny Meadow, Autumn Woods, Lily Pond, Snowy Hill, Twilight Garden, Sandy Shore, Mushroom Hollow, Berry Orchard, Rocky Canyon, Cloud Castle.
- Each card is a painted wood frame with the map picture (`ui/map_<id>`), the map name on a plank, and two painted stars (Easy, Normal; filled when won). A locked card shows the padlock and dimmed stars.
- Maps open in order. A map is open when it is the first one, or when the map before it has any star (won on Easy or Normal). A locked map shows a greyed picture with a padlock; tapping it only shakes the card.
- Tapping an open card goes to Difficulty with that map.
- Back button.

### 12.4 Difficulty select
- Two big buttons with pictures: Easy (a happy face, 200 hearts shown) and Normal (a determined face, 150 hearts shown), and stars earned on each.
- Back button.

### 12.5 In-game
- The HUD in Section 4.

### 12.5a Power-ups backpack
- A backpack picture button sits bottom-left of the screen (110 units, scaled with the HUD). Tapping it opens a row of five big pictures, each with a count badge; a picture is greyed at 0. Tapping a picture uses it, speaks its name and plays a chime. Tapping the backpack again closes the row.
- The numbers live in `data/powerups.json`: cap 5 of each, start with 1 of each (new saves and older saves with no backpack).
- **Snail Shell**: every gloop, blimps and bosses included, walks at 0.5 speed for 10 seconds of game time. Only while a round is running.
- **Golden Acorn**: asks the player to tap a friend (every friend glows gold; tapping the backpack again cancels). That friend is instantly at tiers 3, 3, 3. It is a gift: the friend's `paid` is unchanged, so selling refunds only what was really spent. Refused for a friend already fully upgraded.
- **Seed Rain**: +300 seeds.
- **Heart Berry**: +5 hearts, never above the difficulty's full hearts. Refused (and kept) when hearts are full.
- **Leaf Storm**: pops every gloop on the board except bosses, each paying the seeds of all its layers. Only while a round is running, and only when there is something to pop.
- A refused power-up is not used up and the game says "Not now". Power-ups are allowed in boss rounds and do not change stars (stars are still hearts kept).
- Using one saves the new counts to the device (`powerups` in the save). Runs with debug switches on that change play do not save the counts. The debug menu has a Fill backpack button that sets all to 5.
- In the sim it is the command `usePowerup { powerupId, towerUid? }`; the World holds `backpack` counts and emits `powerupUsed`.

### 12.5b Daily gift
- Once per calendar day (the device's local date, read in the render layer only and handed to pure code in `src/save/dailyGift.ts`) a painted present box bounces above the PLAY sign on the title screen. When today's gift is already taken there is no box.
- Tap it: it pops open with confetti, a happy sound and the spoken words "A present!". The power-ups won are shown big, then fly into a backpack picture, and a row of 7 small boxes shows the streak (past days ticked, today's gold). Tap anywhere to close. Nothing to read.
- Days and rewards are in `data/dailyGift.json`: day 1 Seed Rain, day 2 Heart Berry, day 3 Snail Shell and Seed Rain, day 4 Leaf Storm, day 5 Snail Shell, day 6 Heart Berry, day 7 Golden Acorn and Leaf Storm. Rewards go into the backpack, each capped at 5 (extra is lost).
- Rules: ready when never claimed or when today is later than the last claim date. A claim the day after the last one advances the streak (after day 7 it wraps to day 1); a missed day, or a first claim, starts at day 1. One claim per date. A clock set back to a date before the last claim gives nothing until the date passes it, so changing the clock cannot farm gifts.
- Saved as `gift { lastClaimDate, streakDay }` in the save; older saves load as not yet claimed (ready). The debug menu has "Gift ready now": it forgets today's claim but keeps the streak, so pressing it walks through the seven days.

### 12.5c Title screen life
- The squirrel bobs and breathes; tapping it makes it hop, wiggle, chitter (the `chatter` sound) and say "Hi!". Leaves drift down and butterflies flutter behind the buttons (6 to 8 leaves, 2 to 3 butterflies; fewer at low Sparkles, none at 0).
- A backpack button sits above EXIT (bottom-left). Tapping it shows the five power-up pictures with count badges (read only); tapping a picture says its name, tapping anywhere else closes it.
- A star badge under DEBUG (top-left) shows the total of best stars over all maps (`src/save/starTotal.ts`). PLAY stays the biggest thing.

### 12.6 Pause overlay (from the pause button)
- **Resume** (big)
- **Restart** (asks "Start over?" with a big check and X)
- **Settings** (opens the settings screen on top)
- **Home** (asks first, then goes to the title; the autosave stays)
- The simulation is stopped while this is open.

### 12.7 Victory screen
- "You did it!", confetti, 1 or 2 stars appear one by one, **Play Again**, **Home**.

### 12.8 Defeat screen
- "Oh no! Try again?", **Try Round Again**, **Start Over**, **Home**.

### 12.9 Settings screen (from the title and the pause overlay)
See Section 13.

### 12.9a About screen (from a small round "i" on the Settings screen)
- Opens over Settings; the Back arrow returns to Settings. Scrollable (drag or wheel) panel of readable text with these sections: **About** (free to play, made for Arcade Hub by 238 Apps, version), **Copyright & License** (all rights reserved by 238 Apps; third-party parts keep their own licenses: Phaser MIT, Kenney UI icons CC0, and each runtime library), **Terms of Use** (as-is, for fun, no warranty), **Privacy** (no accounts, ads, purchases or tracking; progress saved only on this device), **Credits** (AI-generated painted art, Kenney icons, music and sounds generated in code, libraries with licenses).
- The words and the library list live in `src/about/credits.ts`; a test checks the list against `package.json`. The same text is in the `LICENSE` file.

### 12.10 Parent screen (press and hold on the title screen)
- **Reset progress** (hold for 3 seconds). Clears stars and autosave. Keeps settings.
- **About**: version, credits (art, sound, and font licenses), "no ads, no purchases".
- Back.

---

## 13. Settings

Saved in the save file (Section 17). Defaults in brackets.

| Setting | Type | Default | Notes |
|---|---|---|---|
| Music volume | slider 0-100 | 70 | |
| Effects volume | slider 0-100 | 80 | |
| Effects scale | slider 0-100% | 100 | Scales particles and flashes. 0 shows no particles and no screen flashes. Gameplay is identical |
| Auto Start | on or off | off | Starts the next round 1.5 s after a round ends |
| Game hints | on or off | on | Shows round hints |
| Color-blind range circle | on or off | off | Range circles use cyan (valid) and orange (invalid) instead of blue and red |
| Big buttons | on or off | on | Scales HUD buttons by 1.25 |

Not in the MVP: voice volume, language, hotkeys, account settings. Never add accounts or sign-in.

---

## 14. Saves

- Stored on the device only. No server, no accounts. Format and keys are in docs/ARCHITECTURE.md.
- Which maps are open is worked out from the stars; there is no separate save field.
- Saved: settings, stars per map and difficulty, and one autosave (the state at the start of the current round: map, difficulty, round number, seeds, hearts, each friend with its position, upgrade tiers, targeting, and total seeds paid).
- An autosave whose map is unknown, or whose round is outside that map's rounds (for example an old 40-round meadow save past round 10), is dropped when the game loads. Stars are kept.
- A won map clears the autosave.
- The save also holds the power-up backpack (`powerups`, a count per power-up id, 0 to 5). An older save without it loads with 1 of each. The save also holds the daily gift (`gift`); an older save without it has no gift claimed yet.
- Autosave is written when a round starts being waited on (the moment a round ends and the counter moves to N+1), and when the player changes settings.
- The save has a `version` number. Loading an older version must run a migration or, if there is none, ignore the save safely. It must never crash on a bad save.

---

## 15. Kid UX rules (hard rules)

1. Every touch target is at least 110 x 110 world units.
2. A person must be able to play with zero reading: every action has a picture, prices are numbers next to a seed icon, and round hints are optional extras.
3. No text on a timer, no countdown pressure, no losing progress by accident. Restart and Home always ask first.
4. Easy is truly forgiving: 200 hearts, cheaper friends, slower gloops, free "Try Round Again".
5. No ads, no in-app purchases, no accounts, no chat, no external links except the Home button back to the Arcade Hub.
6. No violence, blood, weapons, or scary bosses. Pops are confetti. Friends are cheerful.
7. No loot boxes, random paid rewards, daily streaks, or fake urgency. Rewards are only stars.
8. Flashing: no flash faster than 3 times per second. The Effects scale setting must work.
9. Sounds are gentle and never louder than the music by default.
10. First-time help: on round 1 a bouncing hand points at the first shop card, then at a good spot near the path, then at Play. It disappears for good after the first win or when the player taps "skip" (a big X).

---

## 16. Not in the MVP

Heroes (called Captains in later phases), abilities, powers, water friends, more maps, Wonder friends, bosses, Hard difficulty and other modes, co-op, events, daily anything, a store, and the art-heavy menus. Do not build any of these before James asks.

---

## 17. Concept reference (why the pieces are shaped this way)

This section is for you, the coding agent, so you understand the genre. It is the only place other games are named. **Never copy these names, art, sounds, or text into code, data, UI, comments, filenames, or commit messages.** Game rules and ideas are fine to reuse; names and art are not.

Leafguard is a *tower defense* game in the style of Bloons TD 6, a popular tablet game. Here is how each part maps in plain words:

| Leafguard piece | The idea it follows |
|---|---|
| Path with a spline | Enemies walk one fixed track. Their position is just "distance along the track". |
| Friends placed beside the path | Towers are placed on open ground, never on the track, and never on top of each other. |
| Auto-attack | Towers pick targets and shoot on their own. The player only decides what to buy and where. |
| Layers and children | A strong enemy is a stack of weaker enemies. Popping the outer layer reveals the next, so damage cascades. RBE ("red bloon equivalent") is the total hits to clear everything inside. The chain here is Bubblegum -> Lemon -> Lime -> Blueberry -> Berry. |
| Pierce | One projectile can hit several enemies before it vanishes. |
| Splash | A blast hits everything near the impact. |
| Damage types and immunity | Some enemies ignore some kinds of damage, which forces variety (Shadow ignores boom). |
| Sneaky | Like "camo" enemies: invisible to towers that lack detection. |
| Bouncy | Like "regrow" enemies: they heal one layer every few seconds. |
| Helmet | Like "fortified": double hit points. |
| Blimp | Like the big flying enemies: very high hit points, slow, and they release many smaller enemies when popped. |
| Three upgrade paths, three tiers | Each tower has three upgrade tracks. Every track can be fully upgraded to tier 3, so a friend can own all nine upgrades. Ours uses 3 tiers for now. |
| Targeting First / Last / Close / Strong | The same four choices players expect. |
| Seeds, round bonus, 70% sell | Pops pay 1 per layer, each round pays a flat bonus (100 + round number), and selling returns the difficulty's share (Easy 100%, Normal 75%). |
| Hearts | Lives. Leaking an enemy costs as many lives as the enemy's RBE. |
| Fast-forward | A button to run time at 3x. The simulation just takes more steps per frame. |
| Easy / Normal | Easy has cheaper prices, slower enemies, and more lives. |

If a rule is not in this spec, do **not** go looking up how the original game does it and copy it. Ask James.

---

## 18. Questions the agent must ask instead of guessing

Ask James before deciding any of these (the spec does not say):

- Final art style details (colors, character designs beyond the names here).
- Sound and music choices.
- The exact look of menus beyond the wireframes.
- Anything about Wonder friends, heroes, or later maps.
- Whether a rule should change because it feels wrong in play. (Report it; do not change data on your own. Balance changes are made by James.)

---

## 19. Animated friends (v0.2.020, looks only)

Placed friends are animated sprites (idle loop, throw up/side/down, special), flipped to face their target. The shot leaves from the friend's paw. A friend with any tier-3 upgrade plays its special pose on every 4th shot (the shot itself is the normal one). Animations run on game speed and freeze when paused. The simulation is unchanged: no numbers, timing or rules moved.
