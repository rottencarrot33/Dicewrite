/* Makes a finished Windows game: a copy of the program Dicewright itself runs on, with only the player and this game inside. */
let fs; try { fs = require('original-fs'); } catch { fs = require('fs'); } const path = require('path');
const tidy = s => String(s).replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/[. ]+$/, '').trim().slice(0, 50), fileName = t => { const s = tidy(t); return !s || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s) ? 'My game' : s; };
exports.exportGame = async ({ runtime, exe, root, to, game, icon, addons = [] }) => {
  const name = fileName(game.title), out = path.join(to, name), app = path.join(out, 'resources', 'app'), P = fs.promises;
  if (path.resolve(out) === path.resolve(runtime) || path.resolve(out).startsWith(path.resolve(runtime) + path.sep)) throw Error('Choose a folder outside the Dicewright program.');
  if (fs.existsSync(out) && !fs.existsSync(path.join(app, 'game-data.js')) && (await P.readdir(out)).length) throw Error(`There is already a folder called "${name}" there with other things in it. Pick another place.`);
  try {
    await P.rm(app, { recursive: true, force: true }); await P.mkdir(app, { recursive: true });
    const skip = new Set([path.join(runtime, 'resources'), path.join(runtime, exe), path.join(runtime, 'START HERE.txt')]);
    for (const f of await P.readdir(runtime)) { const p = path.join(runtime, f); if (!skip.has(p)) await P.cp(p, path.join(out, f), { recursive: true }); }
    for (const f of await P.readdir(out)) if (/\.exe$/i.test(f)) await P.rm(path.join(out, f));
    for (const d of ['core', 'player', 'assets']) await P.cp(path.join(root, d), path.join(app, d), { recursive: true });
    await P.copyFile(path.join(root, 'desktop', 'game-main.js'), path.join(app, 'main.js')); await P.mkdir(path.join(app, 'addons'));
    for (const a of addons) await P.copyFile(a, path.join(app, 'addons', path.basename(a)));
    await P.writeFile(path.join(app, 'addons', 'index.js'), `window.DW_ADDONS = ${JSON.stringify(addons.map(a => encodeURIComponent(path.basename(a))))};`);
    await P.writeFile(path.join(app, 'game-data.js'), 'window.DW_GAME = ' + JSON.stringify(game).replace(/</g, '\\u003c') + ';');
    await P.writeFile(path.join(app, 'package.json'), JSON.stringify({ name: 'dicewright-game', productName: game.title, version: '1.0.0', author: game.author, main: 'main.js', gameId: String(game.id).replace(/[^\w-]/g, '') }));
    const file = name + (exe.endsWith('.exe') ? '.exe' : ''), target = path.join(out, file); let data = await P.readFile(path.join(runtime, exe)), warning = '';
    if (exe.endsWith('.exe')) try { data = require('./stamp')(data, { png: icon ? Buffer.from(icon, 'base64') : null, name: game.title, file, author: game.author }); } catch (e) { warning = 'The game works, but its icon could not be changed.'; }
    await P.writeFile(target, data, { mode: 0o755 }); return { dir: out, path: target, exe: file, warning };
  } catch (e) { if (['EBUSY', 'EPERM', 'EACCES'].includes(e.code)) throw Error('Windows would not let some files be replaced. Close the exported game if it is running, then try again.'); if (e.code === 'ENOSPC') throw Error('There is not enough room on that drive. A game needs about 400 MB.'); throw e; }
};
