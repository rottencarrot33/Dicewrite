/* Text the user can paste into Claude, GPT or any other AI, and the reader for whatever comes back. Content packs are data only, never code. */
(function (g) {
  const DW = (g.DW = g.DW || {});
  const show = (game, f) => { switch (f.kind) { case 'text': case 'long': return 'text'; case 'number': return `whole number ${f.min} to ${f.max}`; case 'bool': return 'true or false'; case 'select': return f.options.map(o => `"${o[0]}"`).join(' | '); case 'color': return '"#rrggbb"'; case 'stats': return `{${DW.STATS.map(s => `"${s[0]}": number`).join(', ')}} each ${f.min} to ${f.max}`; case 'weights': return `{${f.options.map(o => `"${o[0]}": 0-100`).join(', ')}}`; case 'ref': return `one ${DW.schema[f.of].one} id${f.optional ? ' or ""' : ''}`; case 'refs': return `list of ${DW.schema[f.of].one} ids`; case 'effects': return `list of ${f.scope === 'story' ? 'STORY' : 'BATTLE'} effects`; case 'tiles': return 'list of equal-length strings, 3 to 14 rows and columns. "#" wall, "." floor, "E" enemy, "C" chest, "T" event'; case 'list': return `list of ${f.min} to ${f.max} objects: {${f.fields.map(x => `"${x.key}": ${show(game, x)}`).join(', ')}}`; default: return ''; } };
  const refsIn = (fields, set = new Set(), sc = new Set()) => { for (const f of fields) { if (f.of) set.add(f.of); if (f.kind === 'effects') { sc.add(f.scope); for (const e of DW.effects.list(f.scope)) refsIn(e.fields, set, sc); } if (f.kind === 'list') refsIn(f.fields, set, sc); } return [set, sc]; };
  const strip = o => { const { sprite, lock, ...x } = o; return x; };
  DW.requests = {
    build(game, col, count, wish) {
      const s = DW.schema[col], [refs, scopes] = refsIn(s.fields), l = [`I am making a turn-based 2D roguelike in an engine called Dicewright. Please write new content for it.`, ``, `WHAT I WANT: ${count} new ${count === 1 ? s.one : s.label.toLowerCase()}.${wish ? ` ${wish}` : ''}`, ``, `THE GAME: "${game.title}". Style: ${DW.gen.T(game).label}.${game.blurb ? ` ${game.blurb}` : ''} Currency: ${game.currency}.`, game.areas.length ? `Areas: ${game.areas.map(a => a.name).join(', ')}.` : '', ``, `ALREADY IN THE GAME (do not repeat): ${game[col].map(x => x.name).join(', ') || 'nothing yet'}`, ``, `FIELDS OF EACH ${s.one.toUpperCase()}:`];
      for (const f of s.fields) if (f.kind !== 'sprite') l.push(`- "${f.key}": ${show(game, f)}. ${f.label}.${f.hint ? ' ' + f.hint + '.' : ''}`);
      for (const sc of scopes) { l.push('', `${sc === 'story' ? 'STORY' : 'BATTLE'} EFFECTS. Each is {"type": ..., "chance": 1-100, plus the listed fields}:`); for (const e of DW.effects.list(sc)) l.push(`- "${e.type}": ${e.label}.${e.fields.length ? ' ' + e.fields.map(f => `"${f.key}" (${f.label}): ${show(game, f)}`).join('; ') : ''}`); }
      for (const c of refs) if (c !== col || col === 'enemies') l.push('', `${DW.schema[c].one.toUpperCase()} IDS YOU MAY USE: ${game[c].map(x => `${x.id} (${x.name})`).join(', ') || 'none'}`);
      const ex = game[col][0]; if (ex) l.push('', `A REAL EXAMPLE, for tone and balance:`, JSON.stringify(strip(ex)));
      l.push('', `HOW TO ANSWER: reply with one JSON code block and nothing else, in exactly this shape:`, `{"dicewright": 1, "${col}": [ ... ]}`, `Use only the fields, effect types and ids listed above. Leave out pictures. Keep the numbers close to the example.`); return l.filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
    },
    /* Accepts a bare JSON object, a code block, or an answer with chat around it. */
    read(game, text) {
      let raw = null; text = String(text).replace(/[\u201c\u201d]/g, '"').trim(); const tries = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map(m => m[1]); tries.push(text); const a = text.search(/[[{]/), b = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']')); if (a >= 0 && b > a) tries.push(text.slice(a, b + 1));
      for (const t of tries) { for (const q of [t, t.replace(/,(\s*[}\]])/g, '$1')]) { try { raw = JSON.parse(q); break; } catch { } } if (raw) break; }
      if (!raw || typeof raw !== 'object') throw Error('I could not find any content in that text. Copy the whole answer, including the { and } brackets. If the answer was cut off, ask for fewer things at once.');
      const found = DW.COLLECTIONS.filter(c => Array.isArray(raw[c]) && raw[c].length); if (!found.length) throw Error('That text has no Dicewright content in it. Send the copied request to the AI again and ask it to follow the format.');
      const work = { ...game }, out = []; for (const c of DW.COLLECTIONS) work[c] = [...game[c]];
      /* First make every new name findable, then check each record, so new things can point at each other. */
      const plan = []; for (const c of found) for (const x of raw[c].slice(0, 300)) { if (!x || typeof x !== 'object' || Array.isArray(x)) continue; const id = DW.freeId(work[c], x.name || DW.schema[c].one), old = x.id; const stub = { id, name: String(x.name || DW.schema[c].one) }; work[c].push(stub); plan.push({ c, x, id, stub, old }); }
      const renamed = {}; for (const p of plan) if (typeof p.old === 'string' && p.old !== p.id) (renamed[p.c] ||= new Map()).set(p.old, p.id);
      const fix = (fields, o) => { if (!o || typeof o !== 'object') return o; o = { ...o }; const r = (c, v) => renamed[c]?.get(v) ?? v; for (const f of fields) { if (f.kind === 'ref') o[f.key] = r(f.of, o[f.key]); if (f.kind === 'refs' && Array.isArray(o[f.key])) o[f.key] = o[f.key].map(v => r(f.of, v)); if (f.kind === 'effects' && Array.isArray(o[f.key])) o[f.key] = o[f.key].map(e => fix(DW.effects.get(e?.type)?.fields || [], e)); if (f.kind === 'list' && Array.isArray(o[f.key])) o[f.key] = o[f.key].map(e => fix(f.fields, e)); } return o; };
      for (const p of plan) { const f = DW.schema[p.c].fields.find(f => f.kind === 'sprite'), noArt = f && !p.x.sprite, x = fix(DW.schema[p.c].fields, p.x), { item, problems } = DW.cleanItem(work, p.c, x); item.id = p.id; if (noArt) item.sprite = DW.gen.art(game, p.c, item); out.push({ col: p.c, item, problems }); }
      return out;
    },
    pack(game, cols) { return JSON.stringify({ dicewright: 1, from: game.title, ...Object.fromEntries(cols.map(c => [c, game[c]])) }, null, 1); }
  };
})(globalThis);
