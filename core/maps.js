/* Random maps. A dungeon is a grid of tiles with things placed in it. "paths" is a branching route to the boss. */
(function (g) {
  const DW = (g.DW = g.DW || {});
  const roll = (area, rng) => rng.weighted(DW.ROOMS.map(r => r[0]), k => area.rooms[k]) || 'fight';
  function paths(area, rng) {
    const rows = area.size, cols = 5, grid = new Map(), id = (r, c) => r * 10 + c;
    for (let p = 0; p < 4; p++) {
      let c = p < 2 ? (p ? 4 : 0) : rng.int(0, cols - 1); if (p < 2) c = DW.clamp(c + rng.int(0, 1) * (p ? -1 : 1), 0, 4);
      for (let r = 0; r < rows; r++) {
        const n = grid.get(id(r, c)) || { id: id(r, c), row: r, col: c, next: [], dx: rng.float(-.22, .22), dy: rng.float(-.15, .15) }; grid.set(n.id, n);
        if (r < rows - 1) { let to = DW.clamp(c + rng.int(-1, 1), 0, cols - 1); /* never cross another road */ for (const [m, s] of [[-1, -1], [1, 1]]) { const side = grid.get(id(r, c + m)); if (to === c + s && side?.next.includes(id(r + 1, c))) to = c; } if (!n.next.includes(id(r + 1, to))) n.next.push(id(r + 1, to)); c = to; }
      }
    }
    const nodes = [...grid.values()];
    for (const n of nodes) { n.type = n.row === 0 ? 'fight' : n.row === rows - 1 && area.rooms.rest ? 'rest' : roll(area, rng); if (n.type === 'elite' && n.row < 2) n.type = 'fight'; if (n.row === rows - 1) n.next = [999]; }
    nodes.push({ id: 999, row: rows, col: 2, next: [], type: 'boss', dx: 0, dy: 0 });
    return { kind: 'paths', rows: rows + 1, cols, nodes, at: null, done: [] };
  }
  function dungeon(area, rng, pieces) {
    const n = area.size, W = Math.round(18 + n * 2.6), H = Math.round(14 + n * 1.3), t = Array.from({ length: H }, () => Array(W).fill('#')), rooms = [];
    for (let k = 0; k < 900 && rooms.length < n; k++) {
      const piece = pieces.length && rng.chance(45) ? rng.weighted(pieces) : null, w = piece ? piece.tiles[0].length : rng.int(4, 8), h = piece ? piece.tiles.length : rng.int(3, 6);
      if (w > W - 4 || h > H - 4) continue;
      const x = rng.int(2, W - w - 2), y = rng.int(2, H - h - 2);
      if (rooms.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
      const r = { x, y, w, h, marks: [] };
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const ch = piece ? piece.tiles[j][i] : '.'; if (ch !== '#' && ch !== ' ') t[y + j][x + i] = '.'; if ('ECT'.includes(ch)) r.marks.push({ x: x + i, y: y + j, type: { E: 'fight', C: 'chest', T: 'event' }[ch] }); }
      if (!piece && w > 5 && h > 4 && rng.chance(45)) for (const [a, b] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) t[y + b][x + a] = '#';
      const open = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (t[y + j][x + i] === '.') open.push([x + i, y + j]);
      open.sort((a, b) => Math.hypot(a[0] - x - w / 2, a[1] - y - h / 2) - Math.hypot(b[0] - x - w / 2, b[1] - y - h / 2)); r.c = open[0]; r.open = open; rooms.push(r);
    }
    rooms.sort((a, b) => a.c[0] - b.c[0]);
    const dig = (a, b) => { let [x, y] = a.c; const [X, Y] = b.c, horiz = rng.chance(50); const go = h => { while (h ? x !== X : y !== Y) { t[y][x] = '.'; if (h) x += Math.sign(X - x); else y += Math.sign(Y - y); } }; go(horiz); go(!horiz); t[Y][X] = '.'; };
    const inn = [rooms[0]], out = rooms.slice(1); /* join each room to its nearest joined neighbour, so nothing is cut off */
    while (out.length) { let best = null; for (const a of inn) for (const b of out) { const d = Math.abs(a.c[0] - b.c[0]) + Math.abs(a.c[1] - b.c[1]); if (!best || d < best.d) best = { d, a, b }; } dig(best.a, best.b); inn.push(best.b); out.splice(out.indexOf(best.b), 1); }
    for (let i = 0; i < rooms.length / 5; i++) dig(rng.pick(rooms), rng.pick(rooms));
    const tiles = t.map(r => r.join('')), start = rooms[0], dist = flood(tiles, start.c), far = rooms.slice(1).reduce((b, r) => dist[r.c[1]][r.c[0]] > dist[b.c[1]][b.c[0]] ? r : b, rooms[1] || rooms[0]);
    const things = [], used = new Set([start.c + '']), put = (p, type) => { if (p && !used.has(p + '') && dist[p[1]][p[0]] >= 0) { used.add(p + ''); things.push({ x: p[0], y: p[1], type }); } };
    put(far.c, 'boss');
    for (const r of rooms) { if (r === start || r === far) continue; put(r.c, roll(area, rng)); for (const m of r.marks) put([m.x, m.y], m.type); if (rng.chance(28)) put(rng.pick(r.open), rng.chance(60) ? 'fight' : rng.pick(['chest', 'event'].filter(k => area.rooms[k])) || 'fight'); }
    return { kind: 'dungeon', w: W, h: H, tiles, things: things.map((x, i) => ({ id: i, ...x })), at: { x: start.c[0], y: start.c[1] }, start: { x: start.c[0], y: start.c[1] }, done: [], seen: [] };
  }
  /* Walking distance from a point to every tile, -1 when it cannot be reached */
  function flood(tiles, [x, y], blocked = () => false) {
    const d = tiles.map(r => Array(r.length).fill(-1)), q = [[x, y]]; d[y][x] = 0;
    for (let i = 0; i < q.length; i++) { const [a, b] = q[i]; for (const [m, n] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = a + m, Y = b + n; if (tiles[Y]?.[X] === '.' && d[Y][X] < 0 && !blocked(X, Y)) { d[Y][X] = d[b][a] + 1; q.push([X, Y]); } } }
    return d;
  }
  /* Steps from a to b, as a list of [x, y] */
  function route(tiles, a, b, blocked) { const d = flood(tiles, b, (x, y) => blocked?.(x, y) && !(x === a[0] && y === a[1])), out = []; let [x, y] = a; if (d[y][x] < 0) return null; while (x !== b[0] || y !== b[1]) { const s = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([m, n]) => [x + m, y + n]).find(([X, Y]) => d[Y]?.[X] === d[y][x] - 1); if (!s) return null; [x, y] = s; out.push(s); } return out; }
  DW.maps = { make: (area, rng, pieces = []) => area.map === 'paths' ? paths(area, rng) : dungeon(area, rng, pieces.filter(p => p.weight > 0)), flood, route };
})(globalThis);
