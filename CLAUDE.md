# Adorninho's Beach Soccer

Two-a-side beach soccer built with Phaser 4, TypeScript and Vite. See README.md for commands and layout.

- This is Phaser **4**, not 3. The guides are in `.claude/skills/` of `fuga-de-adorninho`, the game this one follows.
- Logic goes in `src/game/` with no Phaser import and gets a test in `tests/`. A match has to stay the same for the same seed: chance comes from `match.rng`, never `Math.random`.
- Every speed, distance and timing lives in `src/tuning.ts`. The pitch's numbers are also in `tools/art/pitch.py`, which paints it.
- Interface text lives in `src/strings/`, a file for each language with the same keys. A new text goes into all three, and `tests/words.test.ts` measures it.
- Only a foot moves the ball. In a dribble a toe meets it at every step (`TOE` in `src/game/moves.ts` is the frame), a turn takes it round with the inside of the foot or under the sole, and out of `CARRY.reach` he can only run after it. Never move the ball without a touch, and draw a move for every new kind of touch.
- Adorninho never appears in the Roosters' kit, in any picture. Pictures that stand for the game use the Vultures.
- The controls are a joystick and two buttons. One press acts and a second one makes it special; nothing waits to see whether a second press is coming. Yellow is held for distance, on the second press of a lob too, and a tap is always the short, soft pass: whoever the game plays asks `passPower` how long to hold.
- The match is drawn from `Tape` (`src/game/replay.ts`), live or not, never from the `Match` itself: whatever the picture needs goes into an `Instant`, or it is missing from the replays.
- The mark on whoever has the ball (`src/views/holder.ts`) is yellow for Adorninho alone, so that yellow always means the player has it. Nobody without the ball is marked.
- Everybody but Adorninho plays in one of eight ways (`STYLES` in `src/tuning.ts`), drawn by the scene and given to the `Match`: without `styles` nobody has one, as in the tips and most tests. It changes choices, never stats.
- Clubs are decoration: they have no strength. No sticker shows a crest. A crest uses the colours of the club's shirt and no other, flat (`tools/art/crests.py`).
- The repository is public. The real clubs that inspired these are not named in it.
- People are painted once, in a kit of flat regions, and dyed when loaded (`src/game/dye.ts`, `tools/art/code_kit.py`). A change to a move means painting everybody again: `export.py people`.
- A scene gets its people from `wardrobe.ts`, never a file by name, and waits for them. Every scene answers to green (go) and yellow (back) through `readPick`. A press is taken once, so only one thing may read the buttons at a time; check a screen with a finger and not only with keys.
- An iPhone closes a page that takes too much memory, and a match is several minutes long. A song plays from a buffer written once (`src/audio/music.ts`), a sound effect is written into a buffer once (`src/audio/sfx.ts`), a sound is taken apart when it ends (`letGo`), Phaser's buffers go out in a few sizes (`src/game/room.ts`), a sheet in a kit is packed (`src/game/pack.ts`), and a match lets go of every picture it does not draw (`tidy`), so a scene asks for its people again in `preload`. Nothing may grow with the time played, and no picture is sent to the graphics chip while a match is on: what moves is a frame of a sheet or a shader (`src/views/seaShader.ts`). The joystick and the buttons have no CSS transitions: a thumb would begin one at every move (`src/ui/stick.ts`).
- A cup match is written down every second (`Match.saved`) and goes on from there after a reload. What a match must remember goes into `Saved` or `Tally.saved`.
- The game plays with no network: everything it needs is in the build, and nothing is fetched from elsewhere.
- Every match has the next of the seven boards (`boardFor`).
- The title shows the `version` of `package.json` in its bottom right corner (`VERSION` in `src/config.ts`), and so do `?report` and `?bench`. Every change that goes to `main` and that players can notice raises it in the same change, in `package.json` and `package-lock.json` (README, Versions). The repository has no tags.
- Before a commit: `npm run lint && npm run typecheck && npm test && npm run build`.
