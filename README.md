# Adorninho's Beach Soccer

Two-a-side beach soccer with Adorninho, on the console of [Adorninho's Escape](https://github.com/ruyadorno/fuga-de-adorninho), with a joystick in the place of its blue button.

A cup for sixteen clubs, in English, Portuguese and French. Pick a shirt and a teammate out of 31, win four matches of three periods of 1:20, and lift the cup in front of a stand that starts almost empty and ends full. Lose one and it is over. Around the cup there are a story, a practice, moving tips, an album of 20 stickers, pictures to share and a board of the best runs on the device.

![The story, the shirts, the teammates, a match, a penalty, the cup, a defeat and a tip](docs/design/full-game.png)

![Dribbling, turning and a meteor shot](docs/design/clip-poc.gif)

Both come from the game, the clip from a position set up for it. The other pictures in [`docs/design/`](docs/design/) are mockups from before the joystick.

## Playing it

```
npm ci
npm run dev        # then open the address it prints
npm run build      # a static page in dist/
```

| | With the ball | Without it |
| --- | --- | --- |
| Blue joystick | Run any way; to the rim to sprint | the same |
| Yellow | A short, soft pass; the longer it is held, the farther it goes | Slide tackle |
| Green | Shoot; hold it for power | Poke |
| Yellow twice | Lob over everybody; hold the second press to send it farther | |
| Green twice | Bicycle kick, or a volley when running at the goal | |

On a keyboard the arrows run in eight directions (twice, or with Shift, to sprint), **A** is yellow and **S** is green. A gamepad does the same with its stick, its bottom and right buttons, and a shoulder button to sprint. `P` or `Esc` pauses. The joystick aims a kick, and bends the ball for a moment after it. Standing still shields the ball.

Only a foot moves the ball. He touches it at every step, takes it round a corner with the inside of his foot, rolls it back under his sole to turn round, and puts his foot on it when he stops. A ball out of reach of his feet cannot be kicked or steered: he has to run to it first.

Whoever has the ball has a ring at his feet and an arrow over his head: yellow is Adorninho, white his teammate and red a rival. A loose ball has none.

A pass pressed while a teammate has the ball asks for it, and a shot tells them to have a go. A kick pressed just before a high ball arrives is struck in the air.

Things drop on the sand every 10 to 15 seconds, and whoever runs over one has it, rivals too. A banner says what it is and which stats it changes:

| | |
| --- | --- |
| Pão de queijo | Faster legs for whoever takes it |
| Golden coconut | The next shot is a meteor, and goes through whoever is in its way |
| Cold coconut | The next shot is ice, and freezes whoever stops it |
| Hibiscus | Better stats for the whole side |
| Crab | Pinches whoever steps on it: slower, and worse at stealing |
| Jellyfish | Slows whoever steps on it |

Everything Adorninho does puts something in the power bar under the score, and special moves put in the most: a bicycle fills nearly a third of it. Full, it adds 3 to all his stats for 12 seconds of play.

A goal of ours is shown again after the celebration. The joystick winds it back or plays it faster, yellow pauses it and green skips it.

### The cup

A match level after three periods goes on until a golden goal, and after that to penalties, three for each side. A foul close to the goal is a penalty too. Adorninho takes all of ours (aim with the joystick, hold green) and guards against all of theirs (move, and dive with green). Clubs are only shirts: what gets harder from round to round is how fast and how well the rivals think (`RIVALS.rounds` in `src/tuning.ts`).

A cup is kept between matches, and a match while it is played: leave in the middle, and RESUME goes on from a kick-off with the same score and clock. It lives in the browser with the album and the board; nothing is sent anywhere.

### Who plays how

Adorninho's teammate and the two rivals each get one of eight ways to play, drawn again at every match and never the same twice in one: treasure hunter, striker, wall, cannon, playmaker, ball hog, bulldog and acrobat. The tips say what each one does, and nothing in a match says who got which. A way to play changes what somebody chooses to do, not how good they are at it (`STYLES` in `src/tuning.ts`, `src/game/styles.ts`).

### On a phone

An iPhone closes a page that asks too much of it, and says nothing. So the sea is drawn by the graphics chip (`src/views/seaShader.ts`) and not painted and sent to it, and the game notes down every two seconds that it is alive (`src/game/diary.ts`). Add `?report` to the address to see how the last visits ended: one that is `CUT SHORT` was closed by the phone. The notes stay on the device.

Safari keeps the memory of every buffer it is sent and uses it again only for one of the same size, so corners and shapes go out in a few sizes (`src/game/room.ts`), and a sound effect is made once and is one buffer from then on (`src/audio/sfx.ts`). `?bench` tells what a phone cannot take: it does one thing at a time, many times more than a match does, over a match that plays by itself, and goes on when the phone closes it. Its first version cleared the drawing and the sound effects on the phone that closed the game.

What the fingers touch is moved and never animated: the ball of the joystick is a picture the phone makes once (`src/ui/stick.ts`). With a CSS transition on it, a thumb begins a new animation at every move.

### On the home screen

The game is a web app that can be installed and then plays with no network. The menu under the picture has an INSTALL button where the browser allows it, and says how it is done by hand on an iPhone. It needs an address of its own over https: inside another page the button is not there. `vite.config.ts` writes `dist/sw.js` with the list of everything in the build. The shared links and the page's own address are `GAME_URL` in `src/config.ts` and in `index.html`.

## Versions

The game has a version, the `version` of `package.json`, and the title shows it small in its bottom right corner (`VERSION` in `src/config.ts`). It follows semver as far as a game can, as its sister Adorninho's Escape does:

- **Patch** (1.0.1): a fix, a retouched picture or song, a number tuned.
- **Minor** (1.1.0): something new to play, see or collect that leaves what players have kept as it is.
- **Major** (2.0.0): a change that a cup kept in the browser, a board or an album does not survive, or a game that is no longer the same one.

The number changes in the same change that goes to `main`, in `package.json` and `package-lock.json` (`npm version <patch|minor|major> --no-git-tag-version` does both). The title shows it since v1.1.3. The ones before it were counted afterwards: v1.0.0 `ddf9837`, v1.0.1 `a8e7e5f`, v1.0.2 `87ab0ca`, v1.1.0 `8137d1c`, v1.1.1 `adebbe2`, v1.1.2 `a171112`.

## How it is built

Phaser 4, TypeScript and Vite, like the Escape game, whose console, sound engine and build this takes.

- `src/game/`: the rules, with no picture and no sound. `match.ts` is a whole match in fixed steps, `ball.ts` the ball and the sand, `brain.ts` how everybody but Adorninho decides, `powers.ts` what turns up on the sand, `replay.ts` the tape the picture is drawn from and the goals seen again. The same seed and the same orders always play the same match.
  `cup.ts` is the draw and the other matches, `penalty.ts` the spot, `pass.ts` how far a pass goes for how long it was held, `tally.ts` and `stickers.ts` what earns a sticker, `tips.ts` the scripted lessons, `share.ts` the texts and the dare link.
- `src/tuning.ts`: every speed, distance and timing.
- `src/input/`: the joystick (`thumb.ts`), the two buttons (`intents.ts`), and one controller that a thumb, a keyboard and a gamepad all go through (`keys.ts`, `controls.ts`).
- `src/scenes/` and `src/views/`: the pictures, a scene for each screen. `wardrobe.ts` loads only the people a screen needs and dyes their kit in the club's colours (`src/game/dye.ts`). `src/ui/`: the console. `src/audio/`: sound and music, made on the spot.
- `public/assets/` is painted by `python3 tools/art/export.py`.

`?debug` in the address hands the game to the console as `game`. With it, `&auto` lets the game play Adorninho, `&seconds=20` shortens the periods, `&seed=3` repeats a match and `&scene=Album` opens a screen. `?board=led` picks the board under the stand (`BOARDS` in `src/game/squads.ts`); otherwise each match has the next of the seven.

Before a commit: `npm run lint && npm run typecheck && npm test && npm run build`.

Every push runs those four. The game goes live at [ruyadorno.com/beach-soccer-adorninho](https://ruyadorno.com/beach-soccer-adorninho/), on GitHub Pages, from a push to `main`. A push to another branch changes nothing there.

## Drawing the mockups

The scripts need Python 3 with NumPy and Pillow, and a checkout of `fuga-de-adorninho` beside this one (or its path in `FUGA`), whose fonts and model they use.

```
python3 tools/art/screens.py OUT          # every screen and sheet, or name some
python3 tools/art/clips.py OUT            # the gameplay clips: move, goal, defend, edges
AD=sunset python3 tools/art/clips.py OUT  # the same with another design on the boards (ads.py lists them)
```

The clips and screens were staged on the first, longer pitch: put `PITCH=720` in front of either command to draw them again.

To put them in the console, run the Escape game's dev server (`npm ci && npx vite --port 5199` in its checkout) and then:

```
node tools/art/console_shots.cjs http://localhost:5199/ OUT name=score,period,goals,time
python3 tools/art/console_clip.py BEFORE AFTER OUT.gif
```

What the game itself loads is painted by `python3 tools/art/export.py`, or some of it: `export.py people`. The first time, all 32 people take over ten minutes. The app's icons come from `python3 tools/art/icons.py`. Its `things` also need a checkout of `jogo-do-coco-adorninho` beside this one, where the coconuts and the crab come from.

Adorninho is never drawn in the Roosters' kit: `cast.py` refuses to. Pictures that stand for the game use the Vultures.

## License

Copyright © 2026 Ruy Adorno. The license files have not been added yet; until they are, all rights are reserved. A build also carries Phaser and fonts from npm, with their notices in `public/THIRD-PARTY-NOTICES.txt`. After a change to what ships, write it again with `node tools/licenses/notices.mjs`.
