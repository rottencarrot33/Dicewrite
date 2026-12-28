# Contributing

There are three ways to add to Dicewright, from easiest to hardest.

**1. Content packs. No code.** In the editor: Ask an AI > Save a content pack. Packs are data only and are checked on the way in, so they are safe to share. The Copy request button works with any AI.

**2. Add-ons.** One `.js` file that adds new effects or word styles without changing the engine. Start from `examples/coin-toss.js`. Add-ons are real code: read them before you install them. Exported games include the add-ons that were installed.

**3. The engine itself.** Read `AGENTS.md` for the rules of the code; they are the same for people and for AIs. Before you send a change:

- run `npm test`, and add a test for what you changed
- play a run with it
- explain in plain words what it does and why
- only send work you have the right to share, and say if an AI wrote it
