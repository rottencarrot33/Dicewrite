# Dicewright

A no-code maker for dice-driven, turn-based 2D games. Generate a whole game, change anything through menus, simulate thousands of runs to balance it, and export it as a Windows program.

| Folder | What is in it |
|---|---|
| `core/` | All the rules: randomness, content format, generators, maps, combat, runs, simulator. No drawing, so it also runs in Node. |
| `player/` | The game that players see. |
| `editor/` | The no-code editor. |
| `desktop/` | The Windows program and the exporter. |
| `examples/` | An example add-on. |
| `test/` | `npm test` |

```
npm install
npm start
npm test
```

To build the Windows folder, unpack the `win32-x64` zip of the Electron version named in `package.json`, then run `npm run build -- <that folder> <output folder>`.

No licence has been chosen yet, so all rights are reserved by the owner. Choose one before you publish the code or accept contributions.
Fonts: Archivo and Jersey 10, SIL Open Font License, see `assets/FONT-LICENSES.txt`. Runtime: Electron, MIT. Icon writer: resedit, MIT.
