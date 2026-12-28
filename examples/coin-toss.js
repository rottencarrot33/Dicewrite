/* An example add-on. Copy it into the add-ons folder (All games > Open the add-ons folder) and restart Dicewright.
   "Toss a coin" then appears in every "What it does" menu. Only install add-ons from people you trust: unlike content packs, they are real code. */
DW.effects.register('cointoss', {
  label: 'Toss a coin',
  fields: [{ key: 'power', label: 'Damage on heads (% of Attack)', kind: 'number', min: 10, max: 400, def: 180 }, { key: 'self', label: 'Damage to yourself on tails (% of own max health)', kind: 'number', min: 0, max: 50, def: 8 }],
  describe: e => `toss a coin: heads deals ${e.power}% Attack, tails costs ${e.self}% of own health`,
  apply(battle, e, source, target) {
    if (battle.rng.chance(50)) battle.damage(source, target, battle.stat(source, 'atk') * e.power / 100, { crit: true });
    else { battle.emit({ t: 'text', uid: source.uid, text: 'Tails' }); battle.damage(null, source, source.stats.hp * e.self / 100, { raw: true }); }
  },
  score: (battle, e, source, target) => source.side === target.side ? -9 : battle.stat(source, 'atk') * e.power / 200 * battle.reduce(target)
});
