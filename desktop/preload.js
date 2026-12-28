const { contextBridge, ipcRenderer } = require('electron'), api = {};
for (const k of ['list', 'open', 'save', 'remove', 'addons', 'openFolder', 'showFile', 'saveText', 'exportGame']) api[k] = (...a) => ipcRenderer.invoke('dw:' + k, ...a);
api.saveNow = game => ipcRenderer.sendSync('dw:saveNow', game);
contextBridge.exposeInMainWorld('dicewrightDesktop', api);
