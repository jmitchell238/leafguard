# Decisions

Each file is one decision that is already made. The build plan says how to carry it out. The bead id is the task that does the work.

| ADR | Decision | Built? |
|---|---|---|
| [0001](0001-an-original-game.md) | Our own names, pictures, and sounds | Yes, and it stays a rule |
| [0002](0002-a-game-for-a-five-year-old.md) | Free, on an iPad, no account and nothing scary | Yes, as a rule |
| [0003](0003-phaser-draws-the-sim-does-not.md) | Phaser draws. The simulation is plain TypeScript | Yes |
| [0004](0004-numbers-live-in-json.md) | Towers, gloops, rounds, and the map are data | Yes |
| [0005](0005-time-moves-in-fixed-steps.md) | 1/60 second steps, same result at every speed | Yes |
| [0006](0006-install-it-from-the-home-screen.md) | A fullscreen page at `/leafguard/` | The shell is built. The Pages workflow is in the repo. Pages is not turned on |
| [0007](0007-the-path-is-a-baked-curve.md) | Gloops follow a curve looked up by distance | Yes |
| [0008](0008-gloops-are-layers.md) | A pop reveals what is inside, and some gloops are special | Yes, in the simulation and on screen |
| [0009](0009-friends-stand-beside-the-path.md) | Friends go on the grass, not on the path or each other | Yes. Step 2.1 |
| [0010](0010-friends-throw-by-themselves.md) | The player does not aim. Four kinds of throw | Yes. Steps 2.2 to 2.4 |
| [0011](0011-three-paths-of-upgrades.md) | Three upgrade paths, then sell for most of the seeds | Yes. Step 2.5, panel in 4.3 |
| [0012](0012-easy-and-normal.md) | Easy is cheaper. Normal is a little faster | Yes. Steps 3.1 and 3.2 |
| [0013](0013-win-lose-and-remember.md) | Clear 40 rounds to win. Remember the round on this iPad | Yes. Steps 3.3, 4.4, and 4.5 |
| [0014](0014-pictures-buttons-and-sound.md) | Big buttons, gentle sound, real pictures when they are ready | Friends, gloops, and the front menus are painted. Pause and the shop cards are still flat. No music loop. Step 4.7 is open |
| [0015](0015-home-goes-to-the-arcade-hub.md) | The only way out is Home, back to the Arcade Hub | Yes. Step 4.5 |
| [0016](0016-one-step-then-push.md) | One build step, then push `main` | Yes |
| [0019](0019-fill-the-screen-around-a-4-3-play-area.md) | The game fills any landscape screen around a fixed 4:3 play area | Yes. Bead lg-1dq |
| [0020](0020-levels-are-maps-of-ten-rounds.md) | Four maps of ten rounds, opened in order, each with its own starting seeds | Yes. Bead lg-nap.2 |
| [0021](0021-a-boss-ends-each-map.md) | Each map ends with its own friendly boss, after the wave | Yes. Bead lg-nap.3 |
| [0022](0022-ten-maps-and-boss-rounds.md) | Ten maps, rounds 41-100, boss rushes, three new boss moves | Yes. Bead lg-xvm |
