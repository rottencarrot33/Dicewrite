/* One description of all game content. The editor's forms, the file checker and the AI request text are all built from it.
   Field kinds: text, long, number, bool, select, ref, refs, stats, range, color, sprite, effects, list, weights, tiles */
(function (g) {
  const DW = (g.DW = g.DW || {});
  DW.STATS = [['hp', 'Health'], ['atk', 'Attack'], ['def', 'Defence'], ['spd', 'Speed'], ['luck', 'Luck']];
  DW.ROOMS = [['fight', 'Fight'], ['elite', 'Elite fight'], ['event', 'Event'], ['chest', 'Chest'], ['shop', 'Shop'], ['rest', 'Rest']];
  const T = [['enemy', 'One enemy'], ['enemies', 'All enemies'], ['randomEnemy', 'Random enemy'], ['self', 'Self'], ['ally', 'One ally'], ['allies', 'All allies']];
  const name = { key: 'name', label: 'Name', kind: 'text', max: 40, def: 'New' };
  const blurb = { key: 'blurb', label: 'Description', kind: 'long', max: 400, def: '' };
  const weight = { key: 'weight', label: 'How often it appears', kind: 'number', min: 0, max: 100, def: 10, slider: true, hint: '0 means never by chance' };
  const sprite = k => ({ key: 'sprite', label: 'Picture', kind: 'sprite', art: k });
  const unlock = { key: 'unlock', label: 'Unlocked after this many finished runs', kind: 'number', min: 0, max: 50, def: 0 };
  const range = (key, label, a, b, min, max) => ({ key, label, kind: 'range', min, max, def: [a, b] });
  DW.schema = {
    heroes: { label: 'Heroes', one: 'hero', art: 'hero', fields: [name, blurb, sprite('hero'),
      { key: 'stats', label: 'Starting stats', kind: 'stats', min: 0, max: 300, def: { hp: 34, atk: 9, def: 4, spd: 8, luck: 4 } },
      { key: 'growth', label: 'Gained each level', kind: 'stats', min: 0, max: 60, def: { hp: 6, atk: 2, def: 1, spd: 0, luck: 0 } },
      { key: 'abilities', label: 'Abilities they can have', kind: 'refs', of: 'abilities', hint: 'The first is always known. The rest are dealt at random.' }, weight, unlock] },
    enemies: { label: 'Enemies', one: 'enemy', art: 'enemy', fields: [name, blurb, sprite('enemy'),
      { key: 'boss', label: 'This is a boss', kind: 'bool', def: false },
      { key: 'threat', label: 'Threat (how much of a fight it fills)', kind: 'number', min: 1, max: 6, def: 2, slider: true },
      { key: 'stats', label: 'Stats', kind: 'stats', min: 0, max: 2000, def: { hp: 20, atk: 7, def: 2, spd: 7, luck: 2 } },
      { key: 'abilities', label: 'Abilities', kind: 'refs', of: 'abilities' },
      { key: 'xp', label: 'Experience given', kind: 'number', min: 0, max: 999, def: 6 }, weight] },
    abilities: { label: 'Abilities', one: 'ability', art: 'icon', fields: [name, { key: 'target', label: 'Aims at', kind: 'select', options: T, def: 'enemy' },
      { key: 'hit', label: 'Chance to hit', kind: 'number', min: 5, max: 100, def: 90, slider: true, unit: '%' },
      { key: 'cooldown', label: 'Turns to recharge', kind: 'number', min: 0, max: 9, def: 0 },
      { key: 'times', label: 'Times it strikes', kind: 'number', min: 1, max: 6, def: 1 },
      { key: 'effects', label: 'What it does', kind: 'effects', scope: 'battle' }] },
    items: { label: 'Items', one: 'item', art: 'item', fields: [name, blurb, sprite('item'),
      { key: 'slot', label: 'Type', kind: 'select', options: [['weapon', 'Weapon'], ['armour', 'Armour'], ['charm', 'Charm'], ['use', 'Single use']], def: 'charm' },
      { key: 'rarity', label: 'Rarity', kind: 'ref', of: 'rarities' },
      { key: 'mods', label: 'Stat bonuses while worn', kind: 'stats', min: -200, max: 200, def: { hp: 0, atk: 0, def: 0, spd: 0, luck: 0 }, when: i => i.slot !== 'use' },
      { key: 'onHit', label: 'Extra effects when the wearer hits', kind: 'effects', scope: 'battle', when: i => i.slot !== 'use' },
      { key: 'target', label: 'Aims at', kind: 'select', options: T, def: 'ally', when: i => i.slot === 'use' },
      { key: 'effects', label: 'What it does when used', kind: 'effects', scope: 'battle', when: i => i.slot === 'use' },
      { key: 'price', label: 'Shop price', kind: 'number', min: 0, max: 9999, def: 30 }, weight, unlock] },
    traits: { label: 'Traits', one: 'trait', fields: [name, blurb, { key: 'good', label: 'This is a good trait', kind: 'bool', def: true },
      { key: 'mods', label: 'Changes to stats (%)', kind: 'stats', min: -90, max: 200, def: { hp: 0, atk: 0, def: 0, spd: 0, luck: 0 } }, weight] },
    statuses: { label: 'Statuses', one: 'status', fields: [name,
      { key: 'kind', label: 'What it does', kind: 'select', options: [['dot', 'Hurts every turn'], ['regen', 'Heals every turn'], ['stun', 'Skips the turn'], ['stat', 'Changes a stat']], def: 'dot' },
      { key: 'amount', label: 'Strength (%)', kind: 'number', min: -90, max: 200, def: 6, when: i => i.kind !== 'stun' },
      { key: 'stat', label: 'Which stat', kind: 'select', options: DW.STATS.slice(1), def: 'atk', when: i => i.kind === 'stat' },
      { key: 'good', label: 'This helps whoever has it', kind: 'bool', def: false }, { key: 'color', label: 'Colour', kind: 'color', def: '#c9553d' }] },
    events: { label: 'Events', one: 'event', fields: [{ ...name, max: 60 }, { key: 'text', label: 'Story', kind: 'long', max: 900, def: '' }, weight,
      { key: 'choices', label: 'Choices', kind: 'list', one: 'choice', min: 1, max: 4, fields: [{ key: 'text', label: 'Button text', kind: 'text', max: 80, def: 'Continue' },
        { key: 'outcomes', label: 'Possible outcomes', kind: 'list', one: 'outcome', min: 1, max: 6, fields: [{ key: 'weight', label: 'Likelihood', kind: 'number', min: 1, max: 100, def: 10 }, { key: 'text', label: 'What happens', kind: 'long', max: 500, def: '' }, { key: 'effects', label: 'Effects', kind: 'effects', scope: 'story' }] }] }] },
    areas: { label: 'Areas', one: 'area', fields: [name, blurb,
      { key: 'map', label: 'Map type', kind: 'select', options: [['dungeon', 'Dungeon to explore'], ['paths', 'Branching paths']], def: 'dungeon' },
      { key: 'size', label: 'Size (rooms, or steps to the boss)', kind: 'number', min: 4, max: 20, def: 8, slider: true },
      { key: 'difficulty', label: 'Enemy strength here', kind: 'number', min: 20, max: 600, def: 100, unit: '%' },
      { key: 'threat', label: 'Threat in a normal fight', kind: 'number', min: 1, max: 14, def: 4, slider: true },
      { key: 'rooms', label: 'Which rooms appear', kind: 'weights', options: DW.ROOMS, def: { fight: 45, elite: 8, event: 22, chest: 10, shop: 7, rest: 8 } },
      { key: 'enemies', label: 'Enemies that live here (none ticked = all)', kind: 'refs', of: 'enemies', filter: e => !e.boss },
      { key: 'boss', label: 'Boss (blank = random)', kind: 'ref', of: 'enemies', optional: true, filter: e => e.boss },
      { key: 'scene', label: 'Battle backdrop', kind: 'select', options: [['hills', 'Hills'], ['towers', 'Towers'], ['hall', 'Inside a building'], ['station', 'Inside a space station']], def: 'hills' },
      { key: 'floor', label: 'Floor colour', kind: 'color', def: '#4a4550' }, { key: 'wall', label: 'Wall colour', kind: 'color', def: '#26232e' }, { key: 'sky', label: 'Backdrop colour', kind: 'color', def: '#3b3f5c' }] },
    pieces: { label: 'Room pieces', one: 'room piece', fields: [name, weight, { key: 'tiles', label: 'Layout', kind: 'tiles' }] },
    rarities: { label: 'Rarities', one: 'rarity', fields: [name, { key: 'color', label: 'Colour', kind: 'color', def: '#8a93a0' }] }
  };
  /* Game-wide rules */
  DW.rules = [
    { key: 'partySize', label: 'Most heroes in the party', kind: 'number', min: 1, max: 4, def: 3, slider: true },
    { key: 'startHeroes', label: 'Heroes at the start of a run', kind: 'number', min: 1, max: 4, def: 3, slider: true },
    { key: 'choices', label: 'Random heroes to choose from', kind: 'number', min: 1, max: 9, def: 5, slider: true },
    { key: 'startAbilities', label: 'Abilities a new hero knows', kind: 'number', min: 1, max: 5, def: 3, slider: true },
    { key: 'statRoll', label: 'How much starting stats vary', kind: 'number', min: 0, max: 60, def: 15, slider: true, unit: '%' },
    { key: 'traitChance', label: 'Chance of each random trait (up to two)', kind: 'number', min: 0, max: 100, def: 55, slider: true, unit: '%' },
    { key: 'startGold', label: 'Starting gold', kind: 'number', min: 0, max: 999, def: 25 },
    { key: 'permadeath', label: 'Fallen heroes are gone for good', kind: 'bool', def: true },
    { key: 'enemyPower', label: 'Overall enemy strength', kind: 'number', min: 10, max: 500, def: 100, slider: true, unit: '%' },
    { key: 'smart', label: 'How cleverly enemies play', kind: 'number', min: 0, max: 100, def: 60, slider: true, unit: '%' },
    { key: 'crit', label: 'Base critical hit chance', kind: 'number', min: 0, max: 100, def: 6, slider: true, unit: '%' },
    { key: 'critDamage', label: 'Critical hit damage', kind: 'number', min: 100, max: 500, def: 170, unit: '%' },
    { key: 'initiative', label: 'Random boost to turn order', kind: 'number', min: 0, max: 30, def: 6, slider: true },
    { key: 'missGuard', label: 'Bad-luck protection for misses', kind: 'number', min: 0, max: 50, def: 12, slider: true, unit: '%', hint: 'Added to hit chance after each miss in a row by your heroes' },
    { key: 'lootGuard', label: 'Bad-luck protection for loot', kind: 'number', min: 0, max: 100, def: 25, slider: true, unit: '%', hint: 'Better rarities become this much likelier after each plain drop' },
    { key: 'restHeal', label: 'Health restored by resting', kind: 'number', min: 0, max: 100, def: 35, slider: true, unit: '%' },
    { key: 'afterFight', label: 'Health restored after a fight', kind: 'number', min: 0, max: 100, def: 8, slider: true, unit: '%' }
  ];
  DW.LOOT = [['fight', 'Normal fight'], ['elite', 'Elite fight'], ['chest', 'Chest'], ['boss', 'Boss'], ['shop', 'Shop stock']];
  DW.defaultLoot = () => ({ fight: { chance: 35, count: [1, 1], gold: [6, 14], odds: [70, 24, 5, 1] }, elite: { chance: 100, count: [1, 1], gold: [16, 30], odds: [35, 42, 19, 4] }, chest: { chance: 100, count: [1, 2], gold: [5, 25], odds: [50, 35, 12, 3] }, boss: { chance: 100, count: [2, 2], gold: [45, 70], odds: [0, 35, 45, 20] }, shop: { chance: 100, count: [4, 6], gold: [0, 0], odds: [48, 34, 14, 4] } });
  DW.defaultRarities = () => [{ id: 'common', name: 'Common', color: '#a4abb5' }, { id: 'uncommon', name: 'Uncommon', color: '#58a86b' }, { id: 'rare', name: 'Rare', color: '#4f8fd6' }, { id: 'legendary', name: 'Legendary', color: '#e0962f' }];

  const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
  const num = (v, f) => { let n = typeof v === 'string' && v.trim() ? +v : v; if (typeof n !== 'number' || !isFinite(n)) return null; return Math.round(DW.clamp(n, f.min ?? -1e6, f.max ?? 1e6)); };
  const copy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  DW.copy = copy;
  DW.slug = s => String(s || 'x').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'x';
  DW.freeId = (list, base) => { const s = DW.slug(base); let id = s, n = 2; while (list.some(x => x.id === id)) id = s + '-' + n++; return id; };
  function okSprite(s) {
    if (!isObj(s)) return null;
    if (typeof s.img === 'string' && /^data:image\/(png|webp|gif|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s.img) && s.img.length < 3e6) return { img: s.img };
    const { w, h, pal, px } = s;
    if (Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0 && w <= 64 && h <= 64 && Array.isArray(pal) && pal.length <= 36 && pal.every((c, i) => !i || /^#[0-9a-f]{6}$/i.test(c)) && typeof px === 'string' && px.length === w * h && /^[0-9a-z]*$/.test(px)) return { w, h, pal: [0, ...pal.slice(1)], px };
    return null;
  }
  /* Finds a record by id or, because people and AIs often write names, by name. */
  const find = (game, col, v) => { const s = String(v ?? '').toLowerCase(); return (game[col] || []).find(x => x.id === v || x.name?.toLowerCase() === s); };
  function cleanFields(fields, raw, game, problems, where) {
    const out = {};
    for (const f of fields) {
      const v = raw?.[f.key], bad = m => problems.push(`${where}: ${f.label.toLowerCase()} ${m}`);
      switch (f.kind) {
        case 'text': case 'long': out[f.key] = v == null ? f.def ?? '' : String(v).slice(0, f.max || 200); break;
        case 'number': { const n = num(v, f); if (n === null) { if (v != null) bad('is not a number, so the usual value was used'); out[f.key] = f.def ?? 0; } else { if (Math.round(+v) !== n) bad(`was outside the allowed ${f.min} to ${f.max}, so it was moved to ${n}`); out[f.key] = n; } break; }
        case 'bool': out[f.key] = v == null ? !!f.def : v === true || v === 'true' || v === 1; break;
        case 'select': { const o = f.options.find(([k, l]) => k === v || l.toLowerCase() === String(v).toLowerCase()); if (!o && v != null) bad(`"${String(v).slice(0, 30)}" is not a choice`); out[f.key] = o ? o[0] : f.def ?? f.options[0][0]; break; }
        case 'color': out[f.key] = /^#[0-9a-f]{6}$/i.test(v) ? v : f.def; break;
        case 'range': { const a = Array.isArray(v) ? v.map(x => num(x, f)) : []; out[f.key] = a.length === 2 && a.every(x => x !== null) ? a.sort((x, y) => x - y) : copy(f.def); break; }
        case 'stats': for (const [k, l] of DW.STATS) if (v?.[k] != null && num(v[k], f) !== Math.round(+v[k])) bad(`had an unusable ${l.toLowerCase()} value, so it was corrected`); out[f.key] = Object.fromEntries(DW.STATS.map(([k]) => [k, num(v?.[k], f) ?? f.def[k]])); break;
        case 'weights': out[f.key] = Object.fromEntries(f.options.map(([k]) => [k, num(v?.[k], { min: 0, max: 100 }) ?? (v ? 0 : f.def[k])])); break;
        case 'ref': { const r = v ? find(game, f.of, v) : null; if (v && !r) bad(`"${String(v).slice(0, 30)}" does not exist, so it was left out`); out[f.key] = r ? r.id : f.optional ? '' : game[f.of]?.[0]?.id || ''; break; }
        case 'refs': { const l = Array.isArray(v) ? v : []; out[f.key] = [...new Set(l.map(x => { const r = find(game, f.of, x); if (!r) bad(`"${String(x).slice(0, 30)}" does not exist, so it was left out`); return r?.id; }).filter(Boolean))]; break; }
        case 'sprite': out[f.key] = okSprite(v); if (!out[f.key]) out[f.key] = DW.sprites.make(f.art, DW.hash((raw?.name || '') + where), raw || {}); break;
        case 'tiles': { const l = Array.isArray(v) ? v.map(r => String(r).replace(/[^#.ECT ]/g, '#')) : []; const w = l[0]?.length; out[f.key] = l.length >= 3 && l.length <= 14 && w >= 3 && w <= 14 && l.every(r => r.length === w) && /[.ECT]/.test(l.join('')) ? l : ['.....', '.....', '.....', '.....', '.....']; break; }
        case 'effects': out[f.key] = (Array.isArray(v) ? v : []).slice(0, 8).flatMap(e => { const d = DW.effects.get(e?.type); if (!d || d.scope !== f.scope) { bad(`has an unknown effect "${String(e?.type).slice(0, 30)}", so it was left out`); return []; } return [{ type: d.type, chance: num(e.chance, { min: 1, max: 100 }) ?? 100, ...cleanFields(d.fields, e, game, problems, where) }]; }); break;
        case 'list': { let l = (Array.isArray(v) ? v : []).filter(isObj).slice(0, f.max); while (l.length < f.min) l.push({}); out[f.key] = l.map((x, i) => cleanFields(f.fields, x, game, problems, `${where}, ${f.one} ${i + 1}`)); break; }
      }
    }
    return out;
  }
  DW.cleanFields = cleanFields;
  /* Returns {item, problems}. Never throws, never keeps unknown keys. */
  DW.cleanItem = (game, col, raw) => { const problems = [], n = String(raw?.name || DW.schema[col].one).slice(0, 40); const item = { id: DW.slug(raw?.id || n), ...cleanFields(DW.schema[col].fields, raw, game, problems, n) }; if (raw?.lock === true) item.lock = true; return { item, problems }; };
  DW.blank = (game, col) => { const { item } = DW.cleanItem(game, col, { name: 'New ' + DW.schema[col].one }); item.id = DW.freeId(game[col], item.name); return item; };
  const ORDER = ['rarities', 'statuses', 'abilities', 'enemies', 'heroes', 'items', 'traits', 'events', 'pieces', 'areas'];
  DW.COLLECTIONS = ORDER;
  /* Checks a whole project. Used on every load, so a hand-edited or damaged file cannot break the engine. */
  DW.cleanGame = raw => {
    if (!isObj(raw)) throw Error('This file is not a Dicewright project.');
    if (raw.format > 1) throw Error('This project was made with a newer version of Dicewright.');
    const problems = [], game = { format: 1, id: /^[\w-]{4,40}$/.test(raw.id) ? raw.id : 'g' + DW.newSeed().toLowerCase(), title: String(raw.title ?? '').slice(0, 60) || 'Untitled game', author: String(raw.author || '').slice(0, 60), blurb: String(raw.blurb || '').slice(0, 300), theme: DW.themes[raw.theme] ? raw.theme : 'dark', seed: String(raw.seed ?? '').slice(0, 20) || 'DICE', currency: String(raw.currency ?? '').slice(0, 20) || 'Gold', accent: /^#[0-9a-f]{6}$/i.test(raw.accent) ? raw.accent : '#d9a441', music: raw.music !== false };
    for (const c of ORDER) game[c] = (Array.isArray(raw[c]) ? raw[c] : []).filter(isObj).slice(0, 1000).map(x => ({ id: DW.slug(x.id || x.name), name: String(x.name || '').slice(0, 60) }));
    if (!game.rarities.length) raw = { ...raw, rarities: (game.rarities = DW.defaultRarities()) };
    for (const c of ORDER) {
      const src = (Array.isArray(raw[c]) ? raw[c] : []).filter(isObj).slice(0, 1000), seen = new Set();
      const done = src.map(x => { const r = DW.cleanItem(game, c, x); problems.push(...r.problems); let id = r.item.id, n = 2; while (seen.has(id)) id = r.item.id + '-' + n++; r.item.id = id; seen.add(id); return r.item; });
      game[c] = done;
    }
    game.rules = cleanFields(DW.rules, raw.rules || {}, game, problems, 'Rules');
    const d = DW.defaultLoot(); game.loot = {};
    for (const [k] of DW.LOOT) { const l = raw.loot?.[k] || {}, r = (v, b, mx) => { const a = Array.isArray(v) ? v.map(x => num(x, { min: 0, max: mx })) : []; return a.length === 2 && a.every(x => x !== null) ? a.sort((x, y) => x - y) : b; }; game.loot[k] = { chance: num(l.chance, { min: 0, max: 100 }) ?? d[k].chance, count: r(l.count, d[k].count, 9), gold: r(l.gold, d[k].gold, 999), odds: game.rarities.map((_, i) => num(l.odds?.[i], { min: 0, max: 100 }) ?? d[k].odds[i] ?? 0) }; }
    return { game, problems };
  };
  /* What stops this game from being playable? */
  DW.checkPlayable = game => {
    const p = [];
    if (!game.heroes.some(h => h.weight > 0 && !h.unlock)) p.push('Add at least one hero that is unlocked from the start and can appear.');
    if (!game.areas.length) p.push('Add at least one area.');
    if (!game.enemies.some(e => !e.boss && e.weight > 0)) p.push('Add at least one normal enemy that can appear.');
    for (const h of game.heroes) if (!h.abilities.length) p.push(`${h.name} has no abilities.`);
    for (const h of game.enemies) if (!h.abilities.length) p.push(`${h.name} has no abilities.`);
    for (const a of game.abilities) if (!a.effects.length) p.push(`The ability ${a.name} does nothing yet.`);
    for (const a of game.areas) if (!Object.values(a.rooms).some(Boolean)) p.push(`${a.name} has every room type set to zero.`);
    return p;
  };
  DW.describeAbility = (game, a) => { const t = Object.fromEntries(T)[a.target]?.toLowerCase(), e = a.effects.map(x => DW.effects.describe(game, x)).join('; '); return `${e ? e[0].toUpperCase() + e.slice(1) : 'Does nothing yet'}. Aims at ${t}${a.times > 1 ? `, ${a.times} times` : ''}.${a.hit < 100 ? ` ${a.hit}% to hit.` : ''}`; };
})(globalThis);
