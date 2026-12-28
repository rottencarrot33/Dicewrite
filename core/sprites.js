/* Pixel-art generator. Shapes are painted as flat materials, then shaded from the top left and outlined.
   A sprite is {w, h, pal: [0, '#outline', ...], px: one base-36 character per pixel} or {img: data URL}. */
(function (g) {
  const DW = (g.DW = g.DW || {});
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => Math.round(DW.clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return hex(a.map((v, i) => v + (b[i] - v) * t)); };
  const hsl = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return hex([f(0) * 255, f(8) * 255, f(4) * 255]); };
  DW.mix = mix; DW.hsl = hsl;
  class Paint {
    constructor(w, h) { this.w = w; this.h = h; this.c = new Array(w * h).fill(''); this.flat = new Set(); }
    set(x, y, m) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = m; return this; }
    get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? '' : this.c[y * this.w + x]; }
    rect(x, y, w, h, m) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, m); return this; }
    oval(cx, cy, rx, ry, m, test) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / (rx + .15)) ** 2 + ((y - cy) / (ry + .15)) ** 2 <= 1 && (!test || test(x, y))) this.set(x, y, m); return this; }
    line(x0, y0, x1, y1, m, t = 1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) for (let a = 0; a < t; a++) this.set(x0 + (x1 - x0) * i / n + a, y0 + (y1 - y0) * i / n, m); return this; }
    poly(pts, m) { for (let y = 0; y < this.h; y++) { const xs = []; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; if ((y1 <= y) !== (y2 <= y)) xs.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i] - .01); x <= xs[i + 1] + .01; x++) this.set(x, y, m); } return this; }
    mirror() { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w / 2; x++) this.c[y * this.w + this.w - 1 - x] = this.c[y * this.w + x]; return this; }
    /* mats: {name: '#hex'}; names starting with _ stay one flat colour (eyes, sparks) */
    finish(mats, line = '#17141c') {
      const pal = [0, line], ix = {};
      for (const k in mats) { if (!this.c.includes(k)) continue; if (k[0] === '_') { ix[k] = [pal.length]; pal.push(mats[k]); } else { ix[k] = [pal.length, pal.length + 1, pal.length + 2]; pal.push(mix(mats[k], '#1c1830', .38), mats[k], mix(mats[k], '#fff3d6', .32)); } }
      let px = '';
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        const m = this.get(x, y); let v = 0;
        if (m) { const s = ix[m]; if (s.length === 1) v = s[0]; else { const same = (a, b) => { const q = this.get(x + a, y + b); return q === m || q[0] === '_'; }; const lit = !same(0, -1) || !same(-1, 0), dim = !same(0, 1) || !same(1, 0) || !same(1, 1); v = dim && !(!same(0, -1) && same(0, 1)) ? s[0] : lit && !dim ? s[2] : s[1]; } }
        else if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) v = 1;
        px += v.toString(36);
      }
      return { w: this.w, h: this.h, pal, px };
    }
  }
  const SKIN = ['#f0c39c', '#d99a6c', '#b57a50', '#8a5638', '#f5d3b8', '#6f452f'], HAIR = ['#3a2a24', '#6b3f24', '#a8642c', '#d8b15a', '#c9c6c0', '#8c2f2a', '#24303f'];
  const METAL = '#b9c2cc', WOOD = '#8a5a34', GOLD = '#e0b04a';
  const weapons = {
    sword(p, x, y) { p.rect(x, y - 9, 2, 9, 'metal').rect(x - 1, y, 4, 1, 'gold').rect(x, y + 1, 2, 3, 'wood'); },
    axe(p, x, y) { p.rect(x, y - 8, 1, 13, 'wood').rect(x - 1, y - 8, 4, 2, 'metal').rect(x, y - 7, 4, 4, 'metal'); },
    staff(p, x, y) { p.rect(x, y - 8, 1, 14, 'wood').oval(x, y - 9, 1.6, 1.6, 'glow').set(x - 1, y - 10, '_spark'); },
    hammer(p, x, y) { p.rect(x, y - 6, 1, 11, 'wood').rect(x - 2, y - 9, 5, 4, 'metal'); },
    dagger(p, x, y) { p.rect(x, y - 4, 1, 4, 'metal').rect(x - 1, y, 3, 1, 'gold').rect(x, y + 1, 1, 2, 'wood'); },
    bow(p, x, y) { p.line(x, y - 8, x + 2, y - 4, 'wood').rect(x + 2, y - 4, 1, 7, 'wood').line(x + 2, y + 2, x, y + 6, 'wood').rect(x - 1, y - 7, 1, 13, '_string'); },
    gun(p, x, y) { p.rect(x - 1, y - 2, 5, 2, 'metal').rect(x - 1, y, 2, 3, 'wood').set(x + 3, y - 3, 'metal'); }
  };
  const looks = { tank: ['sword', 'hammer'], striker: ['sword', 'axe'], rogue: ['dagger', 'bow'], healer: ['staff', 'hammer'], mage: ['staff'], support: ['bow', 'staff'] };
  function hero(r, o) {
    const p = new Paint(24, 24), role = looks[o.role] ? o.role : r.pick(Object.keys(looks)), hue = o.hue ?? r.int(0, 359), wpn = o.gun && role !== 'mage' && r.chance(75) ? 'gun' : r.pick(looks[role]);
    const M = { cape: hsl(hue, .5, .36), skin: r.pick(SKIN), leg: hsl(hue + 20, .18, .3), boot: '#4a352a', cloth: hsl(hue, r.float(.42, .66), r.float(.4, .52)), trim: hsl(hue + r.pick([150, 180, 210]), .55, .58), hair: r.pick(HAIR), metal: METAL, wood: WOOD, gold: GOLD, glow: hsl(hue + 160, .8, .62), _eye: '#1d1820', _spark: '#ffffff', _string: '#d9d3c4' };
    const robe = ['mage', 'healer'].includes(role) || r.chance(15), wide = role === 'tank' ? 1 : 0;
    if (r.chance(role === 'tank' ? 30 : 55)) p.poly([[7 - wide, 12], [16 + wide, 12], [18, 21], [5, 21]], 'cape');
    if (robe) p.poly([[8, 13], [15, 13], [17, 22.5], [6, 22.5]], 'cloth').rect(11, 15, 2, 7, 'trim'); else p.rect(8, 18, 3, 4, 'leg').rect(13, 18, 3, 4, 'leg').rect(7, 21, 4, 2, 'boot').rect(13, 21, 4, 2, 'boot').rect(8 - wide, 12, 8 + 2 * wide, 7, role === 'tank' ? 'metal' : 'cloth').rect(8 - wide, 17, 8 + 2 * wide, 1, 'boot').set(11, 17, 'gold').set(12, 17, 'gold');
    if (!robe && r.chance(60)) p.rect(11, 12, 2, 5, 'trim');
    p.rect(5 - wide, 13, 3, 5, role === 'tank' ? 'metal' : 'cloth').rect(16 + wide, 13, 3, 4, role === 'tank' ? 'metal' : 'cloth').rect(5 - wide, 17, 2, 2, 'skin').rect(17 + wide, 16, 2, 2, 'skin');
    p.oval(11.5, 7.5, 4.5, 4, 'skin'); const head = role === 'tank' ? r.pick(['helm', 'helm', 'hair']) : role === 'mage' ? r.pick(['hat', 'hood', 'hair']) : role === 'rogue' ? r.pick(['hood', 'band', 'hair']) : r.pick(['hair', 'long', 'band', 'bun', 'hood']);
    if (head === 'helm') { p.oval(11.5, 6.5, 5, 4.5, 'metal', (x, y) => y < 7 || x < 8 || x > 15).rect(11, 6, 2, 4, 'metal'); if (r.chance(60)) p.rect(11, 0, 2, 3, 'trim').rect(12, 1, 4, 2, 'trim'); }
    else if (head === 'hood') p.oval(11.5, 6.8, 5.4, 5, 'cloth', (x, y) => y < 5 || x < 8 || x > 15);
    else if (head === 'hat') p.rect(5, 5, 14, 2, 'cloth').poly([[8, 5], [15.5, 5], [14, 0], [12, 0]], 'cloth').rect(8, 4, 8, 1, 'trim');
    else { p.oval(11.5, 5, 5, 3.4, 'hair', (x, y) => y < 6 || x < 8 || x > 15).rect(7, 5, 1, 3, 'hair').rect(16, 5, 1, 3, 'hair'); if (head === 'long') p.rect(6, 5, 2, 8, 'hair').rect(16, 5, 2, 8, 'hair'); if (head === 'bun') p.oval(11.5, 1.5, 2, 1.5, 'hair'); if (head === 'band') p.rect(7, 5, 10, 1, 'trim').rect(17, 5, 1, 3, 'trim'); }
    p.set(9, 8, '_eye').set(10, 8, '_eye').set(14, 8, '_eye').set(9, 7, '_eye').set(14, 7, '_eye').set(10, 8, 'skin'); if (role !== 'mage' && head !== 'helm' && r.chance(22)) p.rect(9, 10, 6, 2, 'hair');
    weapons[wpn](p, 18 + wide, 17); if (role === 'tank') p.oval(5, 16, 3, 3.6, 'trim').rect(5, 14, 1, 5, 'gold');
    return p.finish(M);
  }
  /* Creatures are drawn in a 24-unit space and scaled up for bosses */
  const beasts = {
    blob(p, r, k) { p.oval(12 * k, 16 * k, 8 * k, 6.5 * k, 'body').rect(4 * k, 16 * k, 16 * k, 6 * k, 'body'); for (let i = 0; i < 4; i++) p.oval(r.int(6, 18) * k, r.int(13, 20) * k, k, k, 'belly'); p.oval(12 * k, 9 * k, 3 * k, 3 * k, 'body'); eyes(p, r, 12 * k, 15 * k, 3 * k, k, 1.7); p.rect(10 * k, 19 * k, 4 * k, k, '_dark'); },
    beast(p, r, k) { p.oval(13 * k, 14 * k, 7.5 * k, 4.6 * k, 'body').oval(14 * k, 16 * k, 5 * k, 2.5 * k, 'belly'); for (const x of [7, 10, 16, 19]) p.rect(x * k, 16 * k, 2 * k, 6 * k, 'body').rect(x * k, 21 * k, 2.6 * k, 1.5 * k, 'bone'); p.oval(6 * k, 10 * k, 4.4 * k, 3.8 * k, 'body').rect(1.5 * k, 10.5 * k, 4 * k, 3 * k, 'body').poly([[5 * k, 7 * k], [6.5 * k, 2.5 * k], [9 * k, 7 * k]], 'body'); p.line(20 * k, 11 * k, 23 * k, 6 * k, 'body', 2); p.rect(4.5 * k, 9 * k, 1.6 * k, 1.6 * k, '_eye').set(2 * k, 14 * k, 'bone').set(4 * k, 14 * k, 'bone'); if (r.chance(60)) for (let i = 0; i < 4; i++) p.rect((9 + i * 3) * k, (8 + Math.abs(i - 1)) * k, 1.4 * k, 2.4 * k, 'horn'); },
    brute(p, r, k) { p.rect(7 * k, 17 * k, 4 * k, 6 * k, 'body').rect(13 * k, 17 * k, 4 * k, 6 * k, 'body').oval(12 * k, 13.5 * k, 7 * k, 5.5 * k, 'body').oval(12 * k, 15 * k, 4 * k, 3.5 * k, 'belly').oval(4.5 * k, 14 * k, 2.4 * k, 5 * k, 'body').oval(19.5 * k, 14 * k, 2.4 * k, 5 * k, 'body').oval(12 * k, 6.5 * k, 4.4 * k, 4 * k, 'body').rect(8 * k, 18 * k, 8 * k, 2.4 * k, 'cloth'); if (r.chance(75)) { p.line(8 * k, 5 * k, 5 * k, 1 * k, 'horn', Math.ceil(1.4 * k)).line(15 * k, 5 * k, 18 * k, 1 * k, 'horn', Math.ceil(1.4 * k)); } eyes(p, r, 12 * k, 6 * k, 2 * k, k, 1); p.set(10 * k, 9 * k, 'bone').set(13.5 * k, 9 * k, 'bone'); if (r.chance(50)) { p.rect(21 * k, 4 * k, 1.5 * k, 16 * k, 'wood').oval(21.4 * k, 5 * k, 2 * k, 2.6 * k, 'horn'); } },
    ghost(p, r, k) { p.oval(12 * k, 10 * k, 7 * k, 7.5 * k, 'body').rect(5 * k, 10 * k, 14.4 * k, 9 * k, 'body'); for (let i = 0; i < 4; i++) p.poly([[(5 + i * 3.6) * k, 18 * k], [(8.6 + i * 3.6) * k, 18 * k], [(6.8 + i * 3.6) * k, (21 + (i % 2) * 1.5) * k]], 'body'); p.oval(8.8 * k, 9 * k, 1.6 * k, 2.2 * k, '_dark').oval(15 * k, 9 * k, 1.6 * k, 2.2 * k, '_dark').rect(8.6 * k, 9 * k, k, k, '_eye').rect(14.8 * k, 9 * k, k, k, '_eye').oval(12 * k, 14 * k, 1.6 * k, 2 * k, '_dark'); p.oval(3.6 * k, 13 * k, 2 * k, 1.6 * k, 'body').oval(20.4 * k, 13 * k, 2 * k, 1.6 * k, 'body'); },
    spider(p, r, k) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = 12 * k + s * 5 * k, y = (13 + i) * k, ex = 12 * k + s * (9.5 + (i % 2)) * k; p.line(x, y, ex, (6 + i * 3) * k, 'leg', Math.ceil(k)).line(ex, (6 + i * 3) * k, ex + s * k, (13 + i * 3.1) * k, 'leg', Math.ceil(k)); } p.oval(12 * k, 11 * k, 6 * k, 5 * k, 'body').oval(12 * k, 17 * k, 4 * k, 3.2 * k, 'body').rect(11 * k, 7 * k, 2 * k, 5 * k, 'horn').rect(9.5 * k, 9 * k, 5 * k, 1.4 * k, 'horn'); for (const x of [9.6, 11, 12.6, 14]) p.rect(x * k, 16.4 * k, Math.ceil(k * .8), Math.ceil(k * .8), '_eye'); p.rect(10.4 * k, 19.5 * k, k, 2 * k, 'bone').rect(13 * k, 19.5 * k, k, 2 * k, 'bone'); },
    eye(p, r, k) { for (let i = 0; i < 5; i++) { const x = (4.5 + i * 3.6) * k; p.line(x, 8 * k, x + r.int(-2, 2) * k, 2 * k, 'horn', Math.ceil(k)); p.line(x, 16 * k, x + r.int(-1, 1) * k, (20 + r.int(0, 2)) * k, 'body', Math.ceil(k * 1.3)); } p.oval(12 * k, 12 * k, 8 * k, 7 * k, 'body').oval(12 * k, 12 * k, 5 * k, 4.4 * k, 'bone').oval(12 * k, 12 * k, 2.8 * k, 3 * k, 'iris').oval(12 * k, 12 * k, 1 * k, 2.2 * k, '_dark').rect(10.4 * k, 10 * k, k, k, '_white'); },
    skull(p, r, k) { p.rect(10 * k, 14 * k, 4 * k, 5 * k, 'bone'); for (let i = 0; i < 3; i++) p.rect((8 - (i === 1)) * k, (14.4 + i * 2) * k, (8 + 2 * (i === 1)) * k, k, 'bone'); p.rect(8.6 * k, 20 * k, 2 * k, 3 * k, 'bone').rect(13.4 * k, 20 * k, 2 * k, 3 * k, 'bone').rect(8 * k, 19 * k, 8 * k, 1.5 * k, 'bone').line(7 * k, 14.5 * k, 4 * k, 18.5 * k, 'bone', Math.ceil(1.3 * k)).line(16 * k, 14.5 * k, 19 * k, 18 * k, 'bone', Math.ceil(1.3 * k)); p.oval(12 * k, 7 * k, 5.4 * k, 4.8 * k, 'bone').rect(9 * k, 10 * k, 6.2 * k, 3 * k, 'bone').oval(9.6 * k, 7.4 * k, 1.5 * k, 1.7 * k, '_dark').oval(14.4 * k, 7.4 * k, 1.5 * k, 1.7 * k, '_dark').rect(9.4 * k, 7.4 * k, k, k, '_eye').rect(14.2 * k, 7.4 * k, k, k, '_eye').rect(10.4 * k, 12 * k, Math.ceil(k * .6), 1.4 * k, '_dark').rect(12.8 * k, 12 * k, Math.ceil(k * .6), 1.4 * k, '_dark'); if (r.chance(60)) p.rect(19 * k, 7 * k, 1.6 * k, 11 * k, 'metal').rect(18 * k, 17 * k, 3.6 * k, k, 'wood'); if (r.chance(50)) p.rect(7 * k, 2 * k, 10 * k, 2 * k, 'horn').rect(7 * k, k, k, k, 'horn').rect(11.4 * k, .6 * k, k * 1.3, 1.6 * k, 'horn').rect(16 * k, k, k, k, 'horn'); },
    serpent(p, r, k) { p.oval(13 * k, 19 * k, 8 * k, 3.4 * k, 'body').oval(13 * k, 18 * k, 4 * k, 1 * k, '_dark').oval(15 * k, 14 * k, 4.6 * k, 3 * k, 'body').rect(9 * k, 7 * k, 4.4 * k, 9 * k, 'body').rect(9 * k, 9 * k, 1.8 * k, 7 * k, 'belly').oval(9.4 * k, 6 * k, 5 * k, 3.4 * k, 'body').rect(4 * k, 6 * k, 4 * k, 2.6 * k, 'body').rect(7 * k, 4.6 * k, 1.6 * k, 1.6 * k, '_eye').line(4 * k, 9 * k, 1.4 * k, 10.4 * k, 'iris').set(6 * k, 9 * k, 'bone').line(20 * k, 18 * k, 22.4 * k, 13 * k, 'horn', Math.ceil(k)); if (r.chance(60)) p.poly([[8 * k, 3 * k], [12 * k, 0], [13.4 * k, 4.4 * k]], 'horn'); },
    golem(p, r, k) { p.rect(6 * k, 17 * k, 5 * k, 6 * k, 'body').rect(13 * k, 17 * k, 5 * k, 6 * k, 'body').rect(5 * k, 8 * k, 14 * k, 9 * k, 'body').rect(1 * k, 9 * k, 4 * k, 5 * k, 'body').rect(19 * k, 9 * k, 4 * k, 5 * k, 'body').rect(0.6 * k, 14.6 * k, 5 * k, 5 * k, 'body').rect(18.4 * k, 14.6 * k, 5 * k, 5 * k, 'body').rect(8 * k, 3 * k, 8 * k, 5.6 * k, 'body').rect(9 * k, 5 * k, 2 * k, 1.4 * k, '_eye').rect(13 * k, 5 * k, 2 * k, 1.4 * k, '_eye').oval(12 * k, 12.4 * k, 2 * k, 2 * k, 'iris').line(6 * k, 9 * k, 9 * k, 15 * k, 'belly').line(18 * k, 9.4 * k, 15.6 * k, 13 * k, 'belly'); },
    plant(p, r, k) { p.line(12 * k, 12 * k, 11 * k, 21 * k, 'leg', Math.ceil(2 * k)).oval(6.6 * k, 19 * k, 4 * k, 2 * k, 'leg').oval(17.6 * k, 18.6 * k, 4 * k, 2 * k, 'leg').rect(8 * k, 21 * k, 8.4 * k, 1.8 * k, 'wood'); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.oval((12 + Math.cos(a) * 6) * k, (8.4 + Math.sin(a) * 5.4) * k, 2.4 * k, 2.4 * k, 'body'); } p.oval(12 * k, 8.4 * k, 5 * k, 4.4 * k, 'belly').oval(12 * k, 9.6 * k, 3.6 * k, 2 * k, '_dark'); for (let i = 0; i < 4; i++) p.rect((9.4 + i * 1.6) * k, 8 * k, Math.ceil(k * .7), Math.ceil(k * 1.2), 'bone'); eyes(p, r, 12 * k, 5.6 * k, 2 * k, k, 1); },
    bat(p, r, k) { for (const s of [-1, 1]) p.poly([[12 * k, 10 * k], [(12 + s * 6) * k, 4 * k], [(12 + s * 11.4) * k, 7 * k], [(12 + s * 10) * k, 16 * k], [(12 + s * 7.6) * k, 12.6 * k], [(12 + s * 5.6) * k, 16.4 * k], [(12 + s * 3) * k, 14 * k]], 'leg'); p.oval(12 * k, 12 * k, 4 * k, 5 * k, 'body').poly([[8.6 * k, 8 * k], [8.6 * k, 3 * k], [11.4 * k, 7.6 * k]], 'body').poly([[15.4 * k, 8 * k], [15.4 * k, 3 * k], [12.6 * k, 7.6 * k]], 'body').oval(12 * k, 14 * k, 2.2 * k, 2.2 * k, 'belly'); eyes(p, r, 12 * k, 10 * k, 1.8 * k, k, 1); p.set(10.6 * k, 13 * k, 'bone').set(13.4 * k, 13 * k, 'bone').rect(10 * k, 17 * k, k, 2 * k, 'horn').rect(13 * k, 17 * k, k, 2 * k, 'horn'); }
  };
  function eyes(p, r, x, y, gap, k, s) { for (const d of [-1, 1]) p.rect(x + d * gap - s * k / 2, y - s * k / 2, Math.ceil(s * k), Math.ceil(s * k), '_eye'); }
  const KINDS = Object.keys(beasts);
  function enemy(r, o) {
    const big = !!o.boss, S = big ? 40 : 24, p = new Paint(S, S), kind = beasts[o.shape] ? o.shape : r.pick(KINDS), hue = o.hue ?? r.int(0, 359), k = S / 24, sat = r.float(.28, .6), l = r.float(.36, .5);
    beasts[kind](p, r, k);
    const eye = r.pick(['#ffd54a', '#ff6b4a', '#9df06a', '#7be0ff', '#ffffff']);
    return p.finish({ body: hsl(hue, sat, l), belly: hsl(hue + 25, sat * .8, Math.min(.74, l + .2)), leg: hsl(hue + 330, sat, l * .72), horn: r.pick(['#d9c9a0', '#8f8577', hsl(hue + 180, .5, .5)]), bone: '#e6ddc4', cloth: hsl(hue + 160, .35, .32), iris: hsl(hue + 180, .7, .5), metal: METAL, wood: WOOD, _eye: eye, _dark: '#1a1420', _white: '#ffffff' });
  }
  const icons = {
    sword(p) { p.poly([[11, 1], [14, 1], [14, 4], [6, 12], [3, 9]], 'metal').line(2, 8, 7, 13, 'gold', 2).line(1, 14, 4, 11, 'wood', 2); },
    axe(p) { p.line(3, 14, 11, 3, 'wood', 2).oval(10, 5, 4, 4, 'metal', (x, y) => x + y > 11).rect(7, 1, 4, 3, 'metal'); },
    staff(p) { p.line(3, 14, 10, 5, 'wood', 2).oval(11, 4, 3, 3, 'main').set(10, 3, '_spark'); },
    bow(p) { p.line(4, 1, 11, 5, 'wood', 2).line(11, 5, 11, 10, 'wood', 2).line(11, 10, 4, 14, 'wood', 2).line(4, 2, 4, 13, '_string').line(2, 8, 13, 8, 'metal'); },
    gun(p) { p.rect(1, 4, 13, 4, 'metal').rect(10, 8, 4, 5, 'wood').rect(4, 5, 4, 1, 'main').rect(8, 8, 1, 2, 'metal'); },
    armour(p) { p.poly([[2, 2], [6, 2], [8, 4], [10, 2], [14, 2], [14, 7], [12, 7], [12, 14], [4, 14], [4, 7], [2, 7]], 'main').rect(7, 5, 2, 9, 'gold'); },
    shield(p) { p.poly([[2, 2], [14, 2], [14, 8], [8, 15], [2, 8]], 'main').rect(7, 3, 2, 9, 'gold').rect(3, 5, 11, 2, 'gold'); },
    boots(p) { p.rect(3, 2, 4, 9, 'main').rect(3, 10, 8, 4, 'main').rect(3, 13, 9, 1, 'wood').rect(3, 3, 4, 1, 'gold'); },
    helm(p) { p.oval(8, 7, 6, 6, 'main', (x, y) => y < 9).rect(2, 8, 4, 5, 'main').rect(10, 8, 4, 5, 'main').rect(7, 7, 2, 5, 'gold'); },
    ring(p) { p.oval(8, 10, 5, 4.6, 'gold').oval(8, 10, 2.8, 2.6, '').oval(8, 4, 2.6, 2.6, 'main').set(7, 3, '_spark'); },
    amulet(p) { p.line(3, 1, 7, 8, 'gold').line(12, 1, 9, 8, 'gold').oval(8, 11, 3.6, 3.6, 'main').set(7, 10, '_spark'); },
    potion(p) { p.rect(6, 1, 4, 2, 'wood').rect(6, 3, 4, 3, 'glass').oval(8, 10, 5, 4.6, 'main').rect(4, 7, 8, 1, 'glass').set(6, 9, '_spark').set(6, 10, '_spark'); },
    bomb(p) { p.oval(7, 10, 5, 4.8, 'dark').rect(8, 3, 3, 3, 'metal').line(10, 3, 13, 1, 'wood').set(14, 1, '_spark').set(5, 8, '_spark'); },
    scroll(p) { p.rect(4, 3, 9, 11, 'paper').rect(2, 2, 12, 2, 'wood').rect(2, 13, 12, 2, 'wood').rect(6, 6, 5, 1, 'main').rect(6, 8, 4, 1, 'main').rect(6, 10, 5, 1, 'main'); },
    food(p) { p.oval(8, 9, 6, 4.4, 'paper').oval(8, 8, 5, 3, 'wood').rect(5, 6, 1, 2, 'paper').rect(9, 6, 1, 2, 'paper'); },
    gem(p) { p.poly([[4, 2], [12, 2], [15, 6], [8, 14.5], [1, 6]], 'main').rect(5, 3, 3, 2, '_spark'); },
    skull(p) { p.oval(8, 6, 5.6, 5, 'paper').rect(5, 10, 6, 4, 'paper').rect(5, 6, 2, 3, 'dark').rect(9, 6, 2, 3, 'dark').rect(7, 12, 1, 2, 'dark'); },
    book(p) { p.rect(2, 2, 11, 12, 'main').rect(4, 12, 10, 2, 'paper').rect(2, 2, 2, 12, 'gold').oval(8, 7, 2, 2, 'gold'); }
  };
  const bySlot = { weapon: ['sword', 'axe', 'staff', 'bow'], armour: ['armour', 'shield', 'boots', 'helm'], charm: ['ring', 'amulet', 'gem', 'skull', 'book'], use: ['potion', 'bomb', 'scroll', 'food'] };
  function item(r, o) { const p = new Paint(17, 17), kind = icons[o.shape] ? o.shape : r.pick(bySlot[o.slot] || bySlot.charm); icons[kind](p); return p.finish({ main: hsl(o.hue ?? r.int(0, 359), r.float(.45, .75), r.float(.42, .56)), metal: METAL, wood: WOOD, gold: GOLD, glass: '#c4dfe3', dark: '#3a3742', paper: '#e4d6ae', _spark: '#ffffff', _string: '#d9d3c4' }); }
  /* Things standing on the map */
  const props = {
    chest(p) { p.rect(2, 7, 16, 9, 'wood').oval(10, 7, 8, 4, 'wood', (x, y) => y < 8).rect(2, 8, 16, 2, 'gold').rect(4, 4, 2, 12, 'gold').rect(14, 4, 2, 12, 'gold').rect(8, 7, 4, 4, 'metal').set(9, 9, '_dark').set(10, 9, '_dark'); },
    shop(p) { p.rect(3, 8, 14, 9, 'wood').rect(5, 10, 10, 4, '_dark').rect(3, 14, 14, 3, 'wood'); for (let i = 0; i < 5; i++) p.rect(1 + i * 4 - (i > 0), 3, 4, 5, i % 2 ? 'paper' : 'red'); p.rect(6, 11, 2, 3, 'gold').rect(9, 12, 2, 2, 'red').rect(12, 11, 2, 3, 'metal'); },
    rest(p) { p.line(3, 16, 16, 13, 'wood', 2).line(3, 13, 16, 16, 'wood', 2).poly([[5, 14], [7, 6], [9, 9], [10.5, 2], [13, 8], [14, 6], [15, 14]], 'fire').poly([[8, 14], [10, 8], [12.5, 14]], '_hot'); },
    event(p) { p.oval(10, 9, 7, 7, 'magic').rect(7, 5, 6, 2, '_white').rect(11, 5, 2, 4, '_white').rect(9, 8, 3, 2, '_white').rect(9, 9, 2, 2, '_white').rect(9, 13, 2, 2, '_white'); },
    fight(p) { p.line(3, 3, 15, 15, 'metal', 2).line(15, 3, 3, 15, 'metal', 2).line(2, 12, 6, 16, 'gold', 2).line(12, 16, 16, 12, 'gold', 2); },
    elite(p) { p.oval(10, 8, 6.6, 6, 'paper').rect(6, 12, 8, 5, 'paper').rect(6, 8, 3, 3, '_hot').rect(11, 8, 3, 3, '_hot').rect(8, 14, 1, 3, '_dark').rect(11, 14, 1, 3, '_dark').poly([[3, 6], [1, 0], [6, 3]], 'red').poly([[17, 6], [19, 0], [14, 3]], 'red'); },
    boss(p) { p.rect(3, 11, 14, 5, 'gold').poly([[3, 12], [2, 3], [7, 9], [10, 2], [13, 9], [18, 3], [17, 12]], 'gold').rect(9, 12, 2, 2, 'red').rect(5, 12, 2, 2, 'red').rect(13, 12, 2, 2, 'red'); }
  };
  const propCache = {};
  DW.sprites = {
    prop(k) { if (!propCache[k]) { const p = new Paint(20, 19); (props[k] || props.event)(p); propCache[k] = p.finish({ wood: WOOD, gold: GOLD, metal: METAL, paper: '#e4d6ae', red: '#b5403c', fire: '#e07a2c', magic: '#6a55b0', _hot: '#ffd75a', _dark: '#1c1822', _white: '#ffffff' }); } return propCache[k]; },
    shapes: { enemy: KINDS, item: Object.keys(icons), hero: Object.keys(looks) }, bySlot,
    make(kind, seed, o = {}) { const r = new DW.Rng(seed), opt = { role: o.role, hue: o.hue, shape: o.shape, boss: o.boss, slot: o.slot, gun: o.gun }; return kind === 'hero' ? hero(r, opt) : kind === 'enemy' ? enemy(r, opt) : item(r, opt); },
    blank: (w, h) => ({ w, h, pal: [0, '#17141c', '#e6ddc4', '#c9553d', '#e0b04a', '#58a86b', '#4f8fd6', '#8a5a34', '#b9c2cc', '#ffffff'], px: '0'.repeat(w * h) })
  };
})(globalThis);
