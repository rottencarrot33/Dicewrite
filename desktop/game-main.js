/* The main program of an exported game. */
const { app, BrowserWindow, Menu, session } = require('electron'), path = require('path'), info = require('./package.json');
app.setPath('userData', path.join(app.getPath('appData'), 'Dicewright Games', info.gameId));
for (const s of ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability']) app.commandLine.appendSwitch(s); /* nothing goes online */
if (!app.requestSingleInstanceLock()) app.quit(); else app.whenReady().then(() => {
  Menu.setApplicationMenu(null); session.defaultSession.setPermissionRequestHandler((_, p, ok) => ok(p === 'fullscreen'));
  const win = new BrowserWindow({ width: 1280, height: 760, minWidth: 360, minHeight: 480, title: info.productName, backgroundColor: '#17141c', show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, autoplayPolicy: 'no-user-gesture-required' } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault()); win.webContents.on('before-input-event', (_, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  win.once('ready-to-show', () => win.show()); win.loadFile(path.join(__dirname, 'player', 'index.html')); app.on('second-instance', () => win.focus());
}); app.on('window-all-closed', () => app.quit());
