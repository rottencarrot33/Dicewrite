/* The Dicewright desktop program. Only this file touches the disk; the editor window asks for it through preload.js. */
const { app, BrowserWindow, Menu, dialog, ipcMain, shell, session } = require('electron');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), { exportGame } = require('./export');
const root = path.join(__dirname, '..'); let win;
const home = () => process.env.DW_HOME || path.join(app.getPath('documents'), 'Dicewright'), dir = n => { const d = path.join(home(), n); fs.mkdirSync(d, { recursive: true }); return d; };
const games = () => dir('Games'), addons = () => dir('Add-ons');
const safe = f => { if (typeof f !== 'string' || !/^[\w-]{4,40}\.json$/.test(f)) throw Error('Bad file name.'); return path.join(games(), f); };
function write(game) {
  if (!game || !/^[\w-]{4,40}$/.test(game.id)) throw Error('Bad game.'); const f = safe(game.id + '.json'), tmp = f + '.tmp';
  /* Write next to the file, then swap, so a crash never leaves half a project. The last good copy stays as .backup */
  fs.writeFileSync(tmp, JSON.stringify(game, null, 1)); if (fs.existsSync(f)) fs.copyFileSync(f, f + '.backup'); fs.renameSync(tmp, f); return game.id + '.json';
}
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (fs.existsSync(f + '.backup')) return JSON.parse(fs.readFileSync(f + '.backup', 'utf8')); throw Error('This game file is damaged and has no backup.'); } };
const api = {
  list: () => fs.readdirSync(games()).filter(f => /^[\w-]{4,40}\.json$/.test(f)).flatMap(f => { try { const g = read(path.join(games(), f)); return [{ file: f, title: String(g.title || f), theme: g.theme, time: fs.statSync(path.join(games(), f)).mtimeMs }]; } catch { return []; } }),
  open: f => read(safe(f)), save: write,
  remove: async f => { await shell.trashItem(safe(f)); fs.rmSync(safe(f) + '.backup', { force: true }); },
  addons: () => fs.readdirSync(addons()).filter(f => f.endsWith('.js')).map(f => pathToFileURL(path.join(addons(), f)).href),
  openFolder: async k => { const e = await shell.openPath(k === 'addons' ? addons() : games()); if (e) throw Error(e); },
  showFile: f => { if (typeof f === 'string' && fs.existsSync(f)) shell.showItemInFolder(f); },
  saveText: async (name, text) => { const r = await dialog.showSaveDialog(win, { defaultPath: path.join(home(), path.basename(String(name))), filters: [{ name: 'Content pack', extensions: ['json'] }] }); if (r.canceled) return false; fs.writeFileSync(r.filePath, String(text)); return true; },
  exportGame: async (game, icon) => { let to = process.env.DW_EXPORT; if (!to) { const r = await dialog.showOpenDialog(win, { title: 'Where should the finished game go?', buttonLabel: 'Export here', defaultPath: app.getPath('desktop'), properties: ['openDirectory', 'createDirectory'] }); if (r.canceled) return null; to = r.filePaths[0]; } const run = process.env.DW_RUNTIME || path.dirname(process.execPath); return exportGame({ runtime: run, exe: process.env.DW_RUNTIME ? 'electron.exe' : path.basename(process.execPath), root, to, game, icon, addons: fs.readdirSync(addons()).filter(f => f.endsWith('.js')).map(f => path.join(addons(), f)) }); }
};
if (process.env.DW_HOME) app.setPath('userData', path.join(process.env.DW_HOME, 'cache'));
for (const s of ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability']) app.commandLine.appendSwitch(s); /* nothing goes online */
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    const mine = e => { const f = e.senderFrame; if (!f || f.parent || !f.url.endsWith('/editor/index.html')) throw Error('Not allowed.'); };
    for (const k in api) ipcMain.handle('dw:' + k, (e, ...a) => { mine(e); return api[k](...a); });
    ipcMain.on('dw:saveNow', (e, game) => { try { mine(e); write(game); } catch (x) { console.error(x); } e.returnValue = 1; });
    session.defaultSession.setPermissionRequestHandler((_, p, ok) => ok(['fullscreen', 'clipboard-sanitized-write'].includes(p)));
    Menu.setApplicationMenu(null); win = new BrowserWindow({ width: 1360, height: 860, minWidth: 420, minHeight: 500, title: 'Dicewright', backgroundColor: '#e9ebee', show: false, webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault()); win.webContents.on('before-input-event', (_, i) => { if (i.type === 'keyDown' && i.key === 'F12') win.webContents.toggleDevTools(); if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
    win.once('ready-to-show', () => win.show()); win.loadFile(path.join(root, 'editor', 'index.html'));
  }); app.on('window-all-closed', () => app.quit());
}
