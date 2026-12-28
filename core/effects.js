/* Every effect the no-code menus offer lives in this registry. An add-on adds one with DW.effects.register().
   scope 'battle' effects are used by abilities, consumables and on-hit bonuses.
   scope 'story' effects are used by event outcomes.
   fields use the same kinds as core/schema.js, so the editor builds the form by itself.
   Every effect also has a "chance" (0-100) that the engine rolls before apply() is called. */
(function (g) {
  const DW = (g.DW = g.DW || {}), reg = new Map();
  const nm = (game, col, id) => DW.byId(game[col], id)?.name || 'nothing';
  DW.effects = {
    register(type, def) { if (!/^[a-zA-Z][\w-]*$/.test(type)) throw Error('Bad effect name'); reg.set(type, { scope: 'battle', fields: [], score: () => 4, describe: () => def.label, ...def, type }); },
    get: t => reg.get(t),
    list: scope => [...reg.values()].filter(e => e.scope === scope),
    describe(game, eff) { const d = reg.get(eff.type); if (!d) return ''; const t = d.describe(eff, game); return (eff.chance ?? 100) < 100 ? `${eff.chance}% chance: ${t}` : t; }
  };
  const R = DW.effects.register;
  /* ---- battle: apply(c, eff, src, tgt); c = the battle, see core/combat.js ---- */
  R('damage', {
    label: 'Deal damage', fields: [
      { key: 'min', label: 'Lowest roll (% of Attack)', kind: 'number', min: 0, max: 600, def: 80 },
      { key: 'max', label: 'Highest roll (% of Attack)', kind: 'number', min: 0, max: 600, def: 120 }],
    describe: e => `deal ${Math.min(e.min, e.max)}–${Math.max(e.min, e.max)}% Attack as damage`,
    apply(c, e, s, t) { c.damage(s, t, c.stat(s, 'atk') * c.rng.float(e.min, e.max) / 100, { crit: true }); },
    score(c, e, s, t) { const d = c.stat(s, 'atk') * (e.min + e.max) / 200 * c.reduce(t); return s.side === t.side ? -d : d + (d >= t.hp ? 14 : 0) + 6 * (1 - t.hp / t.stats.hp); }
  });
  R('heal', {
    label: 'Heal', fields: [{ key: 'min', label: 'Lowest (% of target max health)', kind: 'number', min: 0, max: 100, def: 15 }, { key: 'max', label: 'Highest (%)', kind: 'number', min: 0, max: 100, def: 25 }],
    describe: e => `heal ${Math.min(e.min, e.max)}–${Math.max(e.min, e.max)}% health`,
    apply(c, e, s, t) { c.heal(t, t.stats.hp * c.rng.float(e.min, e.max) / 100); },
    score(c, e, s, t) { const h = Math.min(t.stats.hp - t.hp, t.stats.hp * (e.min + e.max) / 200); return (s.side === t.side ? 1 : -1) * h * (t.hp / t.stats.hp < .45 ? 1.8 : .8); }
  });
  R('status', {
    label: 'Give a status', fields: [{ key: 'status', label: 'Status', kind: 'ref', of: 'statuses' }, { key: 'turns', label: 'Turns', kind: 'number', min: 1, max: 9, def: 2 }],
    describe: (e, game) => `give ${nm(game, 'statuses', e.status)} for ${e.turns} turn${e.turns > 1 ? 's' : ''}`,
    apply(c, e, s, t) { c.addStatus(t, e.status, e.turns); },
    score(c, e, s, t) { const d = DW.byId(c.game.statuses, e.status); if (!d) return 0; const has = t.statuses.some(x => x.id === e.status); return (has ? 1 : 8) * ((s.side === t.side) === !!d.good ? 1 : -1) * (e.chance ?? 100) / 100; }
  });
  R('shield', {
    label: 'Give a shield', fields: [{ key: 'amount', label: 'Size (% of target max health)', kind: 'number', min: 1, max: 100, def: 20 }],
    describe: e => `shield ${e.amount}% of health`,
    apply(c, e, s, t) { c.shield(t, t.stats.hp * e.amount / 100); },
    score(c, e, s, t) { return (s.side === t.side ? 1 : -1) * (t.shield > 0 ? 1 : t.stats.hp * e.amount / 160); }
  });
  R('drain', {
    label: 'Drain health', fields: [{ key: 'power', label: 'Damage (% of Attack)', kind: 'number', min: 1, max: 400, def: 70 }, { key: 'back', label: 'Returned as health (%)', kind: 'number', min: 0, max: 200, def: 50 }],
    describe: e => `drain for ${e.power}% Attack and heal ${e.back}% of it`,
    apply(c, e, s, t) { const d = c.damage(s, t, c.stat(s, 'atk') * e.power / 100, { crit: true }); if (s.alive) c.heal(s, d * e.back / 100); },
    score(c, e, s, t) { return s.side === t.side ? -9 : c.stat(s, 'atk') * e.power / 100 * c.reduce(t) * (s.hp < s.stats.hp ? 1.4 : 1); }
  });
  R('recoil', {
    label: 'Hurt the user', fields: [{ key: 'amount', label: 'Damage (% of own max health)', kind: 'number', min: 1, max: 100, def: 10 }],
    describe: e => `lose ${e.amount}% of own health`, once: true,
    apply(c, e, s) { c.damage(null, s, s.stats.hp * e.amount / 100, { raw: true }); },
    score(c, e, s) { return -(s.hp <= s.stats.hp * e.amount / 100 ? 60 : 5); }
  });
  R('cleanse', {
    label: 'Remove bad statuses', describe: () => 'remove bad statuses',
    apply(c, e, s, t) { const n = t.statuses.length; t.statuses = t.statuses.filter(x => DW.byId(c.game.statuses, x.id)?.good); if (t.statuses.length < n) c.emit({ t: 'text', uid: t.uid, text: 'Cleansed' }); },
    score(c, e, s, t) { return 7 * t.statuses.filter(x => !DW.byId(c.game.statuses, x.id)?.good).length - 2; }
  });
  R('summon', {
    label: 'Summon a creature', fields: [{ key: 'enemy', label: 'Creature', kind: 'ref', of: 'enemies' }], once: true,
    describe: (e, game) => `summon ${nm(game, 'enemies', e.enemy)}`,
    apply(c, e, s) { c.summon(s.side, e.enemy); },
    score(c, e, s) { return c.units.filter(u => u.alive && u.side === s.side).length < 4 ? 12 : -5; }
  });
  /* ---- story: apply(run, eff, rng, out) changes the run and pushes short messages onto out ---- */
  const live = run => run.heroes.filter(h => h.hp > 0);
  const who = { key: 'who', label: 'Who', kind: 'select', options: [['all', 'Everyone'], ['random', 'One random hero']], def: 'all' };
  const targets = (run, e, rng) => { const l = live(run); return e.who === 'random' && l.length ? [rng.pick(l)] : l; };
  const S = (t, d) => R(t, { scope: 'story', ...d });
  S('gold', {
    label: 'Gold (minus takes it away)', fields: [{ key: 'min', label: 'Lowest', kind: 'number', min: -999, max: 999, def: 10 }, { key: 'max', label: 'Highest', kind: 'number', min: -999, max: 999, def: 25 }],
    describe: e => `${e.min} to ${e.max} gold`,
    apply(run, e, rng, out) { const v = Math.max(-run.gold, rng.int(e.min, e.max)); run.gold += v; if (v) out.push(`${v > 0 ? '+' : '−'}${Math.abs(v)} gold`); }
  });
  S('health', {
    label: 'Health (minus hurts)', fields: [{ key: 'min', label: 'Lowest (% of max)', kind: 'number', min: -100, max: 100, def: -20 }, { key: 'max', label: 'Highest (% of max)', kind: 'number', min: -100, max: 100, def: -10 }, who],
    describe: e => `${e.min}% to ${e.max}% health`,
    apply(run, e, rng, out) { for (const h of targets(run, e, rng)) { const m = DW.heroStats(run.game, h).hp, v = Math.round(m * rng.float(Math.min(e.min, e.max), Math.max(e.min, e.max)) / 100), n = DW.clamp(h.hp + v, 1, m); if (n !== h.hp) out.push(`${h.name} ${n > h.hp ? '+' : '−'}${Math.abs(n - h.hp)} health`); h.hp = n; } }
  });
  S('xp', { label: 'Experience', fields: [{ key: 'amount', label: 'Amount each', kind: 'number', min: 1, max: 500, def: 10 }], describe: e => `${e.amount} experience`, apply(run, e, rng, out) { DW.run.giveXp(run, e.amount, rng); out.push(`+${e.amount} experience`); } });
  S('item', {
    label: 'Get an item', fields: [{ key: 'item', label: 'Exact item (blank for a random one)', kind: 'ref', of: 'items', optional: true }, { key: 'table', label: 'Random loot from', kind: 'select', options: [['fight', 'Fight loot'], ['elite', 'Elite loot'], ['chest', 'Chest loot'], ['boss', 'Boss loot']], def: 'chest' }],
    describe: (e, game) => e.item ? `get ${nm(game, 'items', e.item)}` : `get random ${e.table} loot`,
    apply(run, e, rng, out) { const it = DW.byId(run.game.items, e.item) || DW.run.rollItem(run, e.table || 'chest', rng); if (it) { run.bag.push(it.id); run.stats.items[it.id] = 1; out.push(`Found ${it.name}`); } }
  });
  S('trait', {
    label: 'Gain a trait', fields: [{ key: 'mood', label: 'Kind', kind: 'select', options: [['good', 'Good'], ['bad', 'Bad'], ['any', 'Any']], def: 'any' }],
    describe: e => `a random hero gains a ${e.mood === 'any' ? '' : e.mood + ' '}trait`,
    apply(run, e, rng, out) { const l = live(run); if (!l.length) return; const h = rng.pick(l), t = rng.weighted(run.game.traits.filter(t => !h.traits.includes(t.id) && (e.mood === 'any' || !e.mood || t.good === (e.mood === 'good')))); if (t) { h.traits.push(t.id); h.hp = Math.min(h.hp, DW.heroStats(run.game, h).hp); out.push(`${h.name} is now ${t.name}`); } }
  });
  S('fight', { label: 'Start a fight', fields: [{ key: 'kind', label: 'How hard', kind: 'select', options: [['fight', 'Normal'], ['elite', 'Elite']], def: 'fight' }], describe: e => `start ${e.kind === 'elite' ? 'an elite' : 'a'} fight`, apply(run, e, rng, out) { out.fight = e.kind || 'fight'; } });
  S('recruit', { label: 'A hero joins', describe: () => 'a random hero joins', apply(run, e, rng, out) { const h = DW.run.recruit(run, rng); out.push(h ? `${h.name} joins you` : 'There is no room in the party'); } });
})(globalThis);
