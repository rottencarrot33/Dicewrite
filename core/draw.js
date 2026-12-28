/* Turns sprites into canvases. Needs a browser. */
(function (g) {
  const DW = (g.DW = g.DW || {}), cache = new Map(), imgs = new Map();
  DW.spriteCanvas = (s, white) => {
    if (!s) return null;
    if (s.img) { let i = imgs.get(s.img); if (!i) { i = new Image(); i.src = s.img; imgs.set(s.img, i); } return i.complete && i.naturalWidth ? i : null; }
    const key = s.px + s.pal.join() + s.w + (white ? 'w' : ''); let c = cache.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const x = c.getContext('2d');
    for (let i = 0; i < s.px.length; i++) { const v = parseInt(s.px[i], 36); if (v && s.pal[v]) { x.fillStyle = white ? '#fff' : s.pal[v]; x.fillRect(i % s.w, Math.floor(i / s.w), 1, 1); } }
    if (cache.size > 900) cache.clear(); cache.set(key, c); return c;
  };
  DW.spriteEl = (s, size = 48, cls = 'spr') => {
    const c = document.createElement('canvas'); c.className = cls; c.width = s?.w || 64; c.height = s?.h || 64; c.style.width = c.style.height = size + 'px'; c.setAttribute('aria-hidden', 'true');
    const draw = n => { const i = DW.spriteCanvas(s); if (i) { const k = Math.min(c.width / i.width, c.height / i.height); c.getContext('2d').drawImage(i, (c.width - i.width * k) / 2, (c.height - i.height * k) / 2, i.width * k, i.height * k); } else if (n && s?.img) setTimeout(() => draw(n - 1), 60); }; draw(30); return c;
  };
  /* Like replaceChildren, but skips false and null and accepts lists. */
  DW.fill = (e, ...kids) => e.replaceChildren(...kids.flat(9).filter(k => k != null && k !== false));
  /* Small element builder: text always goes in as text, never as markup. */
  DW.h = (tag, props, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') for (const q in v) q.startsWith('--') ? e.style.setProperty(q, v[q]) : e.style[q] = v[q]; else if (['value', 'checked', 'disabled', 'selected', 'textContent', 'htmlFor'].includes(k)) e[k] = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : v); }
    for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c.nodeType ? c : String(c)); return e;
  };
})(globalThis);
