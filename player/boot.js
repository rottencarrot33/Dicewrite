/* Finds the game to play. An exported game ships game-data.js; the editor sends its project as a message. */
(function () {
  const start = (raw, test) => { try { document.getElementById('ui').textContent = ''; DW.play(DW.cleanGame(raw).game, { test }); } catch (e) { document.getElementById('ui').textContent = 'This game could not start. ' + e.message; } };
  const load = src => new Promise(r => { const s = document.createElement('script'); s.src = src; s.onload = () => r(true); s.onerror = () => r(false); document.body.append(s); });
  (async () => {
    if (window.parent !== window) { addEventListener('message', async e => { if (e.source !== window.parent || !e.data?.dicewrightPlay) return; for (const a of e.data.addons || []) await load(a); start(e.data.game, true); }); parent.postMessage({ dicewrightReady: 1 }, '*'); return; }
    await load('../addons/index.js'); for (const a of window.DW_ADDONS || []) await load('../addons/' + a);
    if (await load('../game-data.js') && window.DW_GAME) start(window.DW_GAME, false); else document.getElementById('ui').textContent = 'No game was found next to this program.';
  })();
})();
