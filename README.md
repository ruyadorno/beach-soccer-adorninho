# Adorninho's Beach Soccer

Two-a-side beach soccer with Adorninho, on the same three-button console as [Adorninho's Escape](https://github.com/ruyadorno/fuga-de-adorninho).

**Status: design.** There is no game code yet, only mockups and the scripts that draw them.

![A goal, inside the console](docs/design/clip-console.gif)

The rest of the pictures are in [`docs/design/`](docs/design/). The plays in the clips are scripted by hand; they show the intended feel, not a working simulation.

## Drawing the mockups

The scripts need Python 3 with NumPy and Pillow, and a checkout of `fuga-de-adorninho` beside this one (or its path in `FUGA`), whose fonts and model they use.

```
python3 tools/art/screens.py OUT          # every screen and sheet, or name some
python3 tools/art/clips.py OUT            # the gameplay clips: move, goal, defend, edges
AD=sunset python3 tools/art/clips.py OUT  # the same with another design on the boards (ads.py lists them)
```

To put them in the console, run the Escape game's dev server (`npm ci && npx vite --port 5199` in its checkout) and then:

```
node tools/art/console_shots.cjs http://localhost:5199/ OUT name=score,period,goals,time
python3 tools/art/console_clip.py BEFORE AFTER OUT.gif
```

Adorninho is never drawn in the Roosters' kit: `cast.py` refuses to. Pictures that stand for the game use the Vultures.

## License

Copyright © 2026 Ruy Adorno. The license files have not been added yet; until they are, all rights are reserved.
