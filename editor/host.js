/* Files and exporting. In the desktop app this talks to desktop/main.js; opened in a plain browser it falls back to browser storage. */
(function (g) {
  const DW = (g.DW = g.DW || {}), n = g.dicewrightDesktop, K = 'dw-projects';
  const all = () => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch { return {}; } };
  DW.host = n ? { desktop: true, ...n } : {
    desktop: false,
    async list() { return Object.values(all()).map(p => ({ file: p.id, title: p.title, theme: p.theme, time: p.time || 0 })); },
    async open(f) { return all()[f]; },
    async save(game) { const a = all(); a[game.id] = { ...game, time: Date.now() }; try { localStorage.setItem(K, JSON.stringify(a)); } catch { throw Error('The browser has no room left to save this.'); } return game.id; },
    async remove(f) { const a = all(); delete a[f]; localStorage.setItem(K, JSON.stringify(a)); },
    async addons() { return []; }
  };
})(globalThis);
