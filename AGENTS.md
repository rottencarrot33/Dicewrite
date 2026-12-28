# Guide for AIs and people changing the code

Plain JavaScript, no build step, no framework. Files are ordinary scripts that add to one global, `DW`. `core/files.json` gives the load order for tests; the script tags in `editor/index.html` and `player/index.html` must match it.

## Rules that keep it working

1. **Never use `Math.random()` for anything that affects a game.** Use the `rng` you are given. `DW.run.dice(run, rng => ...)` rolls with the run's own dice. A seed must always replay the same run.
2. **`core/` never touches the screen.** `core/draw.js` is the only exception.
3. **`core/schema.js` is the single description of content.** Add a field there and the form, the file checker and the AI request all pick it up. Give every field a `def`, so old projects still load.
4. **Everything from a file or an AI goes through `DW.cleanGame`, `DW.cleanItem` or `DW.requests.read`.** They must never throw on bad content, only on something that is not a project at all.
5. **Text goes on the page through `DW.h`,** which never treats it as HTML. Do not use `innerHTML`.
6. **Do not rename saved keys or ids.** If the format must change, raise `format` and convert old files in `DW.cleanGame`.
7. **Windows and disk access live only in `desktop/`.** Check every value that comes from the editor window.

## Common jobs

- **New battle or story effect:** `DW.effects.register(type, {label, fields, describe, apply, score})`. `score` tells computer players how good a move is. See `core/effects.js`.
- **New word style:** copy a block in `core/themes.js`.
- **New creature shape:** add a function to `beasts` in `core/sprites.js`. It draws in a 24-unit square.
- **New room type:** add it to `DW.ROOMS`, a picture to `props` in `core/sprites.js`, a screen in `enter()` in `player/player.js`, and what bots do in `room()` in `core/sim.js`.

Battles report what happened as a list of events (`hit`, `miss`, `heal`, `status`, `shield`, `die`, `summon`, `text`, `turn`, `act`, `end`). `player/player.js` animates them; the simulator ignores them.

Run `npm test` after every change.
