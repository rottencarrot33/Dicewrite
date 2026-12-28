/* A run: the party, the bag, the map and everything that happens between fights. The whole thing can be saved as JSON. */
(function (g) {
  const DW = (g.DW = g.DW || {});
  DW.heroStats = (game, h) => {
    const c = DW.byId(game.heroes, h.cls), s = {};
    for (const [k] of DW.STATS) { let v = h.base[k] + (c?.growth[k] || 0) * (h.level - 1), pct = 0; for (const id of Object.values(h.gear)) v += DW.byId(game.items, id)?.mods[k] || 0; for (const id of h.traits) pct += DW.byId(game.traits, id)?.mods[k] || 0; s[k] = Math.max(k === 'hp' || k === 'atk' ? 1 : 0, Math.round(v * Math.max(.1, 1 + pct / 100))); }
    return s;
  };
  const xpFor = lvl => 14 + lvl * 12;
  const R = {
    xpFor,
    makeHero(game, rng, cls) {
      const r = game.rules, h = { cls: cls.id, name: DW.names.person(game.theme, rng), level: 1, xp: 0, base: {}, traits: [], gear: {}, abilities: [] };
      for (const [k] of DW.STATS) h.base[k] = Math.max(k === 'hp' ? 1 : 0, Math.round(cls.stats[k] * (1 + rng.float(-r.statRoll, r.statRoll) / 100)));
      for (let i = 0; i < 2; i++) if (rng.chance(r.traitChance)) { const t = rng.weighted(game.traits.filter(t => !h.traits.includes(t.id))); if (t) h.traits.push(t.id); }
      h.abilities = [cls.abilities[0], ...rng.sample(cls.abilities.slice(1), r.startAbilities - 1)].filter(Boolean);
      h.hp = DW.heroStats(game, h).hp; return h;
    },
    pool: (game, runs) => game.heroes.filter(h => h.weight > 0 && h.unlock <= runs),
    /* The random line-up shown before a run */
    offers(game, seed, runs = 0) { const rng = new DW.Rng(seed + ':heroes'), out = [], n = Math.max(game.rules.choices, game.rules.startHeroes); let pool = R.pool(game, runs); if (!pool.length) return []; let left = [...pool]; for (let i = 0; i < n; i++) { if (!left.length) left = [...pool]; const c = rng.weighted(left); left = left.filter(x => x !== c); out.push(R.makeHero(game, rng, c)); } return out; },
    start(game, heroes, seed, runs = 0) { const run = { game, seed, runs, rng: DW.hash(seed + ':run'), gold: game.rules.startGold, heroes: DW.copy(heroes), bag: [], area: 0, map: null, dry: 0, levelUps: [], over: null, stats: { fights: 0, kills: 0, rooms: 0, gold: 0, items: {}, abilities: {}, lastFoe: '' } }; R.enterArea(run); return run; },
    rngOf(run) { const r = new DW.Rng(run.rng >>> 0); return r; },
    /* Use the run's own dice, then remember where they got to. */
    dice(run, fn) { const r = R.rngOf(run), v = fn(r); run.rng = r.s; return v; },
    areaOf: run => run.game.areas[run.area],
    enterArea(run) { R.dice(run, rng => { run.map = DW.maps.make(R.areaOf(run), rng, run.game.pieces); }); },
    encounter(run, kind, rng) {
      const { game } = run, area = R.areaOf(run), far = Math.min(1, run.map.done.length / Math.max(4, area.size)), scale = game.rules.enemyPower / 100 * area.difficulty / 100 * (1 + far * .18) * (kind === 'elite' ? 1.12 : 1);
      const local = game.enemies.filter(e => !e.boss && e.weight > 0 && (!area.enemies.length || area.enemies.includes(e.id))), pool = local.length ? local : game.enemies.filter(e => !e.boss), out = [];
      let left = area.threat * (kind === 'elite' ? 1.4 : 1) * (.8 + far * .4);
      if (kind === 'boss') { const bosses = game.enemies.filter(e => e.boss), b = DW.byId(bosses, area.boss) || (bosses.length && rng.pick(bosses)); if (b) { out.push({ ref: b.id, scale }); left = area.threat * .4; } else left *= 1.8; }
      while (out.length < 4 && pool.length) { const fit = pool.filter(e => e.threat <= left + .5), e = rng.weighted(fit.length ? fit : out.length ? [] : [pool.reduce((a, b) => b.threat < a.threat ? b : a)], x => x.weight || 1); if (!e) break; out.push({ ref: e.id, scale }); left -= e.threat; if (left < .5) break; }
      return out;
    },
    rollItem(run, table, rng) {
      const { game } = run, odds = game.loot[table].odds, guard = 1 + run.dry * game.rules.lootGuard / 100, can = game.items.filter(i => i.weight > 0 && i.unlock <= run.runs);
      const rar = rng.weighted(game.rarities.filter(r => can.some(i => i.rarity === r.id)), r => { const i = game.rarities.indexOf(r); return odds[i] * (i >= 2 ? guard : 1); });
      const it = rng.weighted(rar ? can.filter(i => i.rarity === rar.id) : can); if (it) run.dry = game.rarities.findIndex(r => r.id === it.rarity) >= 2 ? 0 : run.dry + 1; return it;
    },
    loot(run, table, rng) { const l = run.game.loot[table], items = []; if (rng.chance(l.chance)) for (let i = rng.int(...l.count); i > 0; i--) { const it = R.rollItem(run, table, rng); if (it) items.push(it.id); } return { gold: rng.int(...l.gold), items }; },
    take(run, loot) { run.gold += loot.gold; run.stats.gold += loot.gold; for (const id of loot.items) { run.bag.push(id); run.stats.items[id] = 1; } },
    giveXp(run, n, rng) { for (const h of run.heroes) { if (h.hp <= 0) continue; h.xp += n; while (h.xp >= xpFor(h.level)) { h.xp -= xpFor(h.level); const b = DW.heroStats(run.game, h).hp; h.level++; h.hp += Math.max(0, DW.heroStats(run.game, h).hp - b); const left = (DW.byId(run.game.heroes, h.cls)?.abilities || []).filter(a => !h.abilities.includes(a)); run.levelUps.push({ hero: run.heroes.indexOf(h), level: h.level, options: h.level % 2 === 0 ? rng.sample(left, 3) : [] }); } } },
    /* Call after a battle is over. Returns the rewards. */
    endFight(run, battle, kind) {
      battle.finish(); run.stats.fights++; const dead = battle.units.filter(u => u.side === 'enemy' && !u.alive); run.stats.kills += dead.length;
      if (battle.over === 'lose') { run.over = 'lose'; run.stats.lastFoe = battle.units.find(u => u.side === 'enemy' && u.boss)?.name || battle.alive('enemy')[0]?.name || dead[0]?.name || ''; return null; }
      return R.dice(run, rng => { const loot = R.loot(run, kind, rng); R.take(run, loot); const xp = dead.reduce((n, u) => n + (u.summoned ? 0 : u.xp || 0), 0); R.giveXp(run, xp, rng); if (run.game.rules.permadeath) { const lost = run.heroes.filter(h => h.hp <= 0); for (const h of lost) run.bag.push(...Object.values(h.gear).filter(Boolean)); run.heroes.forEach((h, i) => { if (h.hp <= 0) run.levelUps = run.levelUps.filter(l => l.hero !== i); }); const keep = run.heroes.filter(h => h.hp > 0); run.levelUps = run.levelUps.map(l => ({ ...l, hero: keep.indexOf(run.heroes[l.hero]) })); run.heroes = keep; loot.lost = lost.map(h => h.name); }
        for (const h of run.heroes) { const m = DW.heroStats(run.game, h).hp; h.hp = h.hp <= 0 ? Math.max(1, Math.round(m * .2)) : Math.min(m, h.hp + Math.round(m * run.game.rules.afterFight / 100)); }
        return { ...loot, xp }; });
    },
    done(run, id) { if (!run.map.done.includes(id)) run.map.done.push(id); run.stats.rooms++; },
    /* After the boss: on to the next area, or the win */
    advance(run) { if (run.area >= run.game.areas.length - 1) { run.over = 'win'; return; } run.area++; for (const h of run.heroes) { const m = DW.heroStats(run.game, h).hp; h.hp = Math.min(m, h.hp + Math.round(m * .5)); } R.enterArea(run); },
    recruit(run, rng) { if (run.heroes.length >= run.game.rules.partySize) return null; const pool = R.pool(run.game, run.runs), have = run.heroes.map(h => h.cls), c = rng.weighted(pool.filter(p => !have.includes(p.id))) || rng.weighted(pool); if (!c) return null; const h = R.makeHero(run.game, rng, c); h.level = Math.max(1, Math.round(run.heroes.reduce((n, x) => n + x.level, 0) / Math.max(1, run.heroes.length)) - 0); h.abilities = [...new Set([...h.abilities, ...rng.sample(c.abilities, Math.floor(h.level / 2))])]; h.hp = DW.heroStats(run.game, h).hp; run.heroes.push(h); return h; },
    pickEvent(run, rng) { const seen = run.seenEvents || (run.seenEvents = []), all = run.game.events.filter(e => e.weight > 0); let l = all.filter(e => !seen.includes(e.id)); if (!l.length) { seen.length = 0; l = all; } const e = rng.weighted(l); if (e) seen.push(e.id); return e; },
    resolve(run, choice, rng) { const o = rng.weighted(choice.outcomes), out = []; if (o) for (const e of o.effects) if (rng.chance(e.chance ?? 100)) DW.effects.get(e.type)?.apply(run, e, rng, out); return { text: o?.text || '', notes: out, fight: out.fight }; },
    shop(run, rng) { const l = run.game.loot.shop, stock = []; for (let i = rng.int(...l.count); i > 0; i--) { const dry = run.dry, it = R.rollItem(run, 'shop', rng); run.dry = dry; if (it) stock.push({ id: it.id, price: Math.max(1, Math.round(it.price * rng.float(.8, 1.2))) }); } const lv = run.heroes.reduce((n, h) => n + h.level, 0) / Math.max(1, run.heroes.length); return { stock, recruit: run.heroes.length < run.game.rules.partySize ? Math.round(30 + 12 * lv) : 0, heal: Math.round(12 + 5 * lv) }; },
    rest(run, pct = run.game.rules.restHeal) { for (const h of run.heroes) { const m = DW.heroStats(run.game, h).hp; h.hp = Math.min(m, h.hp + Math.round(m * pct / 100)); } },
    equip(run, h, id) { const it = DW.byId(run.game.items, id), i = run.bag.indexOf(id); if (!it || it.slot === 'use' || i < 0) return false; run.bag.splice(i, 1); if (h.gear[it.slot]) run.bag.push(h.gear[it.slot]); h.gear[it.slot] = id; h.hp = Math.min(h.hp, DW.heroStats(run.game, h).hp); return true; },
    unequip(run, h, slot) { if (h.gear[slot]) { run.bag.push(h.gear[slot]); delete h.gear[slot]; h.hp = Math.min(h.hp, DW.heroStats(run.game, h).hp); } },
    save: run => JSON.stringify({ ...run, game: undefined, gameId: run.game.id }),
    /* Drops a save that no longer fits the game, for example after a hero was deleted in the editor. */
    load(game, text) { try { const run = JSON.parse(text); if (run.gameId !== game.id || !game.areas[run.area] || !run.heroes?.length || run.heroes.some(h => !DW.byId(game.heroes, h.cls))) return null; run.game = game; run.bag = run.bag.filter(id => DW.byId(game.items, id)); for (const h of run.heroes) { for (const k in h.gear) if (!DW.byId(game.items, h.gear[k])) delete h.gear[k]; h.abilities = h.abilities.filter(a => DW.byId(game.abilities, a)); h.traits = h.traits.filter(a => DW.byId(game.traits, a)); } return run; } catch { return null; } }
  };
  DW.run = R;
})(globalThis);
