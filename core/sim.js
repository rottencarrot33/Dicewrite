/* Plays whole runs with nobody watching, to see how hard the game is and which things are too strong. */
(function (g) {
  const DW = (g.DW = g.DW || {}), R = DW.run;
  const worth = it => { const m = it.mods; return m.hp * .35 + m.atk * 1.6 + m.def * 1.1 + m.spd * .5 + m.luck * .5 + it.onHit.length * 3; };
  const SMART = 75;
  function gearUp(run) { for (const id of [...run.bag]) { const it = DW.byId(run.game.items, id); if (!it || it.slot === 'use') continue; let best = null; for (const h of run.heroes) { const cur = DW.byId(run.game.items, h.gear[it.slot]), gain = worth(it) - (cur ? worth(cur) : 0); if (gain > 0 && (!best || gain > best.gain)) best = { h, gain }; } if (best) R.equip(run, best.h, id); } }
  function fight(run, kind, refs) {
    const seed = R.dice(run, r => r.int(1, 2 ** 31)), rng = new DW.Rng(seed), foes = refs || R.encounter(run, kind, rng), b = new DW.Battle(run.game, run.heroes, foes, rng); let u;
    while ((u = b.next())) {
      if (u.side === 'hero') {
        const low = b.alive('hero').filter(x => x.hp < x.stats.hp * .35), i = low.length ? run.bag.findIndex(id => { const it = DW.byId(run.game.items, id); return it?.slot === 'use' && ['ally', 'allies', 'self'].includes(it.target) && it.effects.some(e => e.type === 'heal'); }) : -1;
        if (i >= 0) { const it = DW.byId(run.game.items, run.bag.splice(i, 1)[0]); b.act(u, it, low[0]); continue; }
        const c = b.choose(u, SMART); if (c.a) run.stats.abilities[c.a.id] = (run.stats.abilities[c.a.id] || 0) + 1; b.act(u, c.a, c.t);
      } else { const c = b.choose(u, run.game.rules.smart); b.act(u, c.a, c.t); }
    }
    run.stats.rounds = (run.stats.rounds || 0) + b.round;
    R.endFight(run, b, kind); levels(run); gearUp(run); return !run.over;
  }
  function levels(run) { R.dice(run, rng => { for (const l of run.levelUps) if (l.options.length) run.heroes[l.hero]?.abilities.push(rng.pick(l.options)); run.levelUps = []; }); }
  function room(run, type) {
    if (['fight', 'elite', 'boss'].includes(type)) return fight(run, type);
    if (type === 'rest') R.rest(run);
    if (type === 'chest') R.dice(run, r => R.take(run, R.loot(run, 'chest', r)));
    if (type === 'shop') R.dice(run, r => { const s = R.shop(run, r); if (s.recruit && run.gold >= s.recruit) { run.gold -= s.recruit; R.recruit(run, r); } for (const x of s.stock) if (run.gold >= x.price) { run.gold -= x.price; run.bag.push(x.id); run.stats.items[x.id] = 1; } });
    if (type === 'event') { let f; R.dice(run, r => { const e = R.pickEvent(run, r); if (e) f = R.resolve(run, r.pick(e.choices), r).fight; }); levels(run); if (f && !fight(run, f)) return false; }
    gearUp(run); return true;
  }
  /* One whole run */
  function play(game, seed) {
    const rng = new DW.Rng(seed + ':bot'), all = R.offers(game, seed, 99), run = R.start(game, rng.sample(all, game.rules.startHeroes), seed, 99), team = run.heroes.map(h => h.cls);
    while (!run.over) {
      const m = run.map;
      if (m.kind === 'paths') { let at = rng.pick(m.nodes.filter(n => n.row === 0)); while (at && !run.over) { room(run, at.type); if (run.over) break; R.done(run, at.id); if (at.type === 'boss') break; at = m.nodes.find(n => n.id === rng.pick(at.next)); } }
      else { const d = DW.maps.flood(m.tiles, [m.at.x, m.at.y]), list = m.things.filter(t => t.type !== 'boss' && (rng.chance(88))).sort((a, b) => d[a.y][a.x] - d[b.y][b.x]); for (const t of [...list, m.things.find(t => t.type === 'boss')]) { if (!t) continue; room(run, t.type); if (run.over) break; R.done(run, t.id); } }
      if (!run.over) R.advance(run);
    }
    return { win: run.over === 'win', area: run.area, team, items: Object.keys(run.stats.items), abilities: run.stats.abilities, killer: run.stats.lastFoe, fights: run.stats.fights, rounds: run.stats.rounds || 0, level: Math.max(1, ...run.heroes.map(h => h.level)) };
  }
  function blankReport(game) { return { runs: 0, wins: 0, fights: 0, rounds: 0, reached: game.areas.map(() => 0), heroes: {}, items: {}, killers: {}, abilities: {} }; }
  function add(rep, r) { rep.runs++; rep.wins += r.win; rep.fights += r.fights; rep.rounds += r.rounds; for (let i = 0; i <= r.area; i++) rep.reached[i]++; const t = (o, k) => { (o[k] ||= { runs: 0, wins: 0 }).runs++; o[k].wins += r.win; }; for (const h of new Set(r.team)) t(rep.heroes, h); for (const i of r.items) t(rep.items, i); if (!r.win && r.killer) rep.killers[r.killer] = (rep.killers[r.killer] || 0) + 1; for (const k in r.abilities) rep.abilities[k] = (rep.abilities[k] || 0) + r.abilities[k]; }
  /* step(n) plays n more runs. Small steps keep the editor responsive. */
  DW.sim = {
    play, fight,
    start(game, seed = 'SIM') { const rep = blankReport(game); return { report: rep, step(n) { for (let i = 0; i < n; i++) add(rep, play(game, seed + rep.runs)); return rep; } }; },
    winRate(game, n, seed = 'BAL') { let w = 0; for (let i = 0; i < n; i++) w += play(game, seed + i).win; return w / n * 100; },
    /* Searches for the overall enemy strength that gives the wanted win rate. A generator, so a screen can show progress. */
    *balance(game, target = 30, n = 60, rounds = 8) { let lo = Math.log(10), hi = Math.log(500); for (let i = 0; i < rounds; i++) { const mid = (lo + hi) / 2; game.rules.enemyPower = Math.round(Math.exp(mid)); const w = DW.sim.winRate(game, n); if (w > target) lo = mid; else hi = mid; yield { i: i + 1, rounds, power: game.rules.enemyPower, win: w }; } game.rules.enemyPower = Math.round(Math.exp((lo + hi) / 2)); }
  };
})(globalThis);
