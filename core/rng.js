/* Seeded randomness. Everything random in the engine goes through an Rng, so a seed always replays the same run. */
(function (g) {
  const DW = (g.DW = g.DW || {});
  function hash(str) {
    let h = 1779033703 ^ String(str).length;
    for (const c of String(str)) { h = Math.imul(h ^ c.codePointAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }
  class Rng {
    constructor(seed) { this.s = typeof seed === 'number' ? seed >>> 0 : hash(seed); }
    next() {
      this.s = (this.s + 0x6d2b79f5) >>> 0;
      let t = this.s;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    int(a, b) { if (b < a) [a, b] = [b, a]; return a + Math.floor(this.next() * (b - a + 1)); }
    float(a, b) { return a + this.next() * (b - a); }
    chance(pct) { return this.next() * 100 < pct; }
    pick(list) { return list[Math.floor(this.next() * list.length)]; }
    /* weighted pick. weightOf(item) may return 0 to exclude. Returns undefined when nothing can be picked. */
    weighted(list, weightOf = x => x.weight ?? 1) {
      const w = list.map(x => Math.max(0, +weightOf(x) || 0)), total = w.reduce((a, b) => a + b, 0);
      if (!total) return undefined;
      let r = this.next() * total;
      for (let i = 0; i < list.length; i++) if ((r -= w[i]) < 0) return list[i];
      return list[w.findLastIndex(x => x > 0)];
    }
    shuffle(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = this.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    sample(list, n) { return this.shuffle(list).slice(0, n); }
  }
  DW.hash = hash; DW.Rng = Rng;
  DW.newSeed = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 8; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };
  DW.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  DW.byId = (list, id) => (list || []).find(x => x.id === id);
})(globalThis);
