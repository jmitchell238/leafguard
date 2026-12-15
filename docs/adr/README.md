# Decisions

Each file is one decision that is already made. The build plan says how to carry it out. The bead id is the task that does the work.

| ADR | Decision | Built? |
|---|---|---|
| [0001](0001-an-original-game.md) | Our own names, pictures, and sounds | Yes, and it stays a rule |
| [0002](0002-a-game-for-a-five-year-old.md) | Free, on an iPad, no account and nothing scary | Yes, as a rule |
| [0003](0003-phaser-draws-the-sim-does-not.md) | Phaser draws. The simulation is plain TypeScript | Yes |
| [0004](0004-numbers-live-in-json.md) | Towers, gloops, rounds, and the map are data | Yes |
| [0005](0005-time-moves-in-fixed-steps.md) | 1/60 second steps, same result at every speed | Yes |
| [0006](0006-install-it-from-the-home-screen.md) | A fullscreen page at `/leafguard/` | The shell is built. Publishing follows a push |
| [0007](0007-the-path-is-a-baked-curve.md) | Gloops follow a curve looked up by distance | Yes |
| [0008](0008-gloops-are-layers.md) | A pop reveals what is inside, and some gloops are special | In the simulation. Not on screen yet |
| [0009](0009-friends-stand-beside-the-path.md) | Friends go on the grass, not on the path or each other | Not yet. Bead `lg-gj5.10` |
| [0010](0010-friends-throw-by-themselves.md) | The player does not aim. Four kinds of throw | Not yet. Beads `lg-gj5.11` to `lg-gj5.13` |
| [0011](0011-three-paths-of-upgrades.md) | Three upgrade paths, then sell for most of the seeds | Not yet. Bead `lg-gj5.14` |
| [0012](0012-easy-and-normal.md) | Easy is cheaper. Normal is a little faster | Data is in. The price formula is not. Bead `lg-gj5.15` |
| [0013](0013-win-lose-and-remember.md) | Clear 40 rounds to win. Remember the round on this iPad | Leaks can already end the game. Save and the screens are later |
| [0014](0014-pictures-buttons-and-sound.md) | Big buttons, gentle sound, real pictures when they are ready | Not yet. Beads `lg-gj5.18` to `lg-gj5.24` |
| [0015](0015-home-goes-to-the-arcade-hub.md) | The only way out is Home, back to the Arcade Hub | The address is decided. The button is not built |
| [0016](0016-one-step-then-push.md) | One build step, then push `main` | Yes |
