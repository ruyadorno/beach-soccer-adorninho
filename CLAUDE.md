# Adorninho's Beach Soccer

Two-a-side beach soccer built with Phaser 4, TypeScript and Vite. See README.md for commands and layout.

- This is Phaser **4**, not 3. The guides are in `.claude/skills/` of `fuga-de-adorninho`, the game this one follows.
- Logic goes in `src/game/` with no Phaser import and gets a test in `tests/`. A match has to stay the same for the same seed: chance comes from `match.rng`, never `Math.random`.
- Every speed, distance and timing lives in `src/tuning.ts`. The pitch's numbers are also in `tools/art/pitch.py`, which paints it.
- Interface text lives in `src/strings/`, a file for each language with the same keys. A new text goes into all three, and `tests/words.test.ts` measures it.
- The ball is never pulled back to a player's feet. It is touched on, the sand slows it, and he catches it up.
- Adorninho never appears in the Roosters' kit, in any picture. Pictures that stand for the game use the Vultures.
- The controls are a joystick and two buttons. One press acts and a second one makes it special; nothing waits to see whether a second press is coming.
- The match is drawn from `Tape` (`src/game/replay.ts`), live or not, never from the `Match` itself: whatever the picture needs goes into an `Instant`, or it is missing from the replays.
- Clubs are decoration: they have no strength.
- The repository is public. The real clubs that inspired these are not named in it.
- Every match has the next of the seven boards (`boardFor`).
- Before a commit: `npm run lint && npm run typecheck && npm test && npm run build`.
