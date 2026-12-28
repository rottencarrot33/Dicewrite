/* Turn-based battles. Pure rules, no drawing: the player screen and the simulator both use this.
   Each call returns a list of things that happened (events) for the screen to animate. */
(function (g) {
  const DW = (g.DW = g.DW || {});
  class Battle {
    constructor(game, heroes, enemies, rng) {
      this.game = game; this.rng = rng; this.units = []; this.queue = []; this.round = 0; this.over = null; this.active = null; this.missRow = 0; this.log = []; this.n = 0;
      for (const h of heroes) if (h.hp > 0) this.addHero(h);
      for (const e of enemies) this.addEnemy(e);
    }
    unit(o) { const u = { uid: ++this.n, shield: 0, statuses: [], cd: {}, alive: true, onHit: [], ...o }; this.units.push(u); return u; }
    addHero(h) { const c = DW.byId(this.game.heroes, h.cls), stats = DW.heroStats(this.game, h); this.unit({ side: 'hero', hero: h, name: h.name, sprite: c?.sprite, stats, hp: Math.min(h.hp, stats.hp), abilities: h.abilities, onHit: Object.values(h.gear).flatMap(id => DW.byId(this.game.items, id)?.onHit || []) }); }
    addEnemy({ ref, scale = 1 }, side = 'enemy') { const e = DW.byId(this.game.enemies, ref); if (!e) return; const s = { ...e.stats, hp: Math.max(1, Math.round(e.stats.hp * scale)), atk: Math.max(1, Math.round(e.stats.atk * scale)) }; return this.unit({ side, ref, scale, name: e.name, sprite: e.sprite, boss: e.boss, stats: s, hp: s.hp, abilities: e.abilities, xp: e.xp }); }
    emit(e) { this.log.push(e); }
    flush() { const l = this.log; this.log = []; return l; }
    alive(side) { return this.units.filter(u => u.alive && (!side || u.side === side)); }
    stat(u, k) { let v = u.stats[k]; for (const s of u.statuses) { const d = DW.byId(this.game.statuses, s.id); if (d?.kind === 'stat' && d.stat === k) v *= 1 + d.amount / 100; } return Math.max(0, v); }
    reduce(t) { return 100 / (100 + 4 * this.stat(t, 'def')); }
    /* Order the next few turns, for the turn bar */
    upcoming() { return [this.active, ...this.queue].filter(u => u?.alive); }
    next() {
      while (!this.over) {
        if (!this.queue.length) { this.round++; if (this.round > 60) { this.over = 'lose'; this.emit({ t: 'end', result: 'lose' }); break; } const r = this.game.rules.initiative; this.queue = this.alive().map(u => [u, this.stat(u, 'spd') + this.rng.float(0, r)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); }
        const u = this.queue.shift(); if (!u.alive) continue;
        this.active = u; let stun = false;
        for (const k in u.cd) if (u.cd[k] > 0) u.cd[k]--;
        for (const s of [...u.statuses]) { const d = DW.byId(this.game.statuses, s.id); if (!d || !u.alive) continue; if (d.kind === 'dot') this.damage(null, u, u.stats.hp * Math.abs(d.amount) / 100 * (u.boss ? .5 : 1), { raw: true, color: d.color }); if (d.kind === 'regen') this.heal(u, u.stats.hp * Math.abs(d.amount) / 100); if (d.kind === 'stun') stun = true; }
        if (this.over) break;
        if (!u.alive) continue;
        if (stun) { this.emit({ t: 'text', uid: u.uid, text: 'Stunned' }); this.endTurn(u); continue; }
        this.emit({ t: 'turn', uid: u.uid }); return u;
      }
      return null;
    }
    endTurn(u) { for (const s of u.statuses) if (s.fresh) s.fresh = false; else s.turns--; u.statuses = u.statuses.filter(s => s.turns > 0); if (this.active === u) this.active = null; }
    targets(u, kind) { const foe = this.alive(u.side === 'hero' ? 'enemy' : 'hero'), ally = this.alive(u.side); return kind === 'self' ? [u] : kind === 'ally' || kind === 'allies' ? ally : foe; }
    needsPick(kind) { return kind === 'enemy' || kind === 'ally'; }
    ready(u) { return u.abilities.map(id => DW.byId(this.game.abilities, id)).filter(a => a && !(u.cd[a.id] > 0)); }
    hitChance(u, a, t) { if (!t || t.side === u.side) return 100; if (a.hit >= 100) return 100; let h = a.hit + (this.stat(u, 'luck') - this.stat(t, 'luck')) * .5; if (u.side === 'hero') h += this.missRow * this.game.rules.missGuard; return Math.round(DW.clamp(h, 5, 100)); }
    /* a: an ability or a single-use item */
    act(u, a, target) {
      if (a) {
        this.emit({ t: 'act', uid: u.uid, name: a.name, target: target?.uid, foe: ['enemy', 'enemies', 'randomEnemy'].includes(a.target) });
        if (a.cooldown) u.cd[a.id] = a.cooldown + 1;
        const once = a.effects.filter(e => DW.effects.get(e.type)?.once), rest = a.effects.filter(e => !DW.effects.get(e.type)?.once); let landed = !rest.length;
        for (let i = 0; i < (a.times || 1) && !this.over; i++) {
          const pool = this.targets(u, a.target); if (!pool.length) break;
          const ts = this.needsPick(a.target) ? [target?.alive ? target : this.rng.pick(pool)] : a.target === 'randomEnemy' ? [this.rng.pick(pool)] : pool;
          for (const t of ts) {
            if (!rest.length || !t.alive || !u.alive) continue;
            if (!this.rng.chance(this.hitChance(u, a, t))) { if (u.side === 'hero') this.missRow++; this.emit({ t: 'miss', uid: t.uid }); continue; }
            if (t.side !== u.side && u.side === 'hero') this.missRow = 0;
            landed = true; this.fire(rest, u, t);
            if (t.side !== u.side && t.alive && !a.slot) this.fire(u.onHit, u, t);
          }
        }
        if (landed && u.alive && !this.over) this.fire(once, u, u);
      } else this.heal(u, u.stats.hp * .04);
      this.endTurn(u); return this.flush();
    }
    fire(effects, s, t) { for (const e of effects) { const d = DW.effects.get(e.type); if (!d || this.over || (!t.alive && !d.once)) continue; if (this.rng.chance(e.chance ?? 100)) d.apply(this, e, s, t); } }
    damage(s, t, amount, o = {}) {
      if (!t.alive) return 0; let crit = false, d = amount;
      if (!o.raw) { d *= this.reduce(t); crit = o.crit && s && this.rng.chance(this.game.rules.crit + this.stat(s, 'luck')); if (crit) d *= this.game.rules.critDamage / 100; }
      d = Math.max(1, Math.round(d)); const blocked = Math.min(t.shield, d); t.shield -= blocked; const real = Math.min(t.hp, d - blocked); t.hp -= real;
      this.emit({ t: 'hit', uid: t.uid, amount: d, blocked, crit, hp: t.hp, shield: t.shield, color: o.color });
      if (t.hp <= 0) { t.alive = false; t.statuses = []; t.killer = s?.ref || null; this.emit({ t: 'die', uid: t.uid }); if (!this.alive('enemy').length) this.over = 'win'; else if (!this.alive('hero').length) this.over = 'lose'; if (this.over) this.emit({ t: 'end', result: this.over }); }
      return real;
    }
    heal(t, v) { if (!t.alive) return; const n = Math.min(t.stats.hp - t.hp, Math.round(v)); if (n <= 0) return; t.hp += n; this.emit({ t: 'heal', uid: t.uid, amount: n, hp: t.hp }); }
    shield(t, v) { t.shield = Math.min(t.stats.hp, t.shield + Math.round(v)); this.emit({ t: 'shield', uid: t.uid, shield: t.shield }); }
    addStatus(t, id, turns) { const d = DW.byId(this.game.statuses, id); if (!d || !t.alive) return; const h = t.statuses.find(s => s.id === id), fresh = this.active === t; if (h) { h.turns = Math.max(h.turns, turns); h.fresh = fresh; } else t.statuses.push({ id, turns, fresh }); this.emit({ t: 'status', uid: t.uid, id, name: d.name, color: d.color, good: d.good }); }
    summon(side, ref) { if (this.alive(side).length >= 5) return; const like = this.units.find(u => u.side === side && u.scale), n = this.addEnemy({ ref, scale: like?.scale || 1 }, side); if (n) { n.summoned = true; this.emit({ t: 'summon', uid: n.uid }); } }
    /* Picks a move. smart 0 = random, 100 = always what looks best. */
    choose(u, smart) {
      const opts = [];
      for (const a of this.ready(u)) {
        const pool = this.targets(u, a.target); if (!pool.length) continue;
        for (const t of this.needsPick(a.target) ? pool : [null]) {
          let v = 0; for (const e of a.effects) { const d = DW.effects.get(e.type); if (!d) continue; const ts = d.once ? [u] : t ? [t] : pool; let x = ts.reduce((n, q) => n + d.score(this, e, u, q), 0); if (a.target === 'randomEnemy') x /= pool.length; v += x * (e.chance ?? 100) / 100; }
          opts.push({ a, t, v: v * (a.times || 1) * (t && t.side !== u.side ? this.hitChance(u, a, t) : a.hit) / 100 });
        }
      }
      if (!opts.length) return {};
      if (!this.rng.chance(smart)) { const good = opts.filter(o => o.v > 0); return this.rng.pick(good.length ? good : opts); }
      return opts.reduce((b, o) => o.v > b.v ? o : b);
    }
    finish() { for (const u of this.units) if (u.hero) u.hero.hp = u.alive ? u.hp : 0; }
  }
  DW.Battle = Battle;
})(globalThis);
