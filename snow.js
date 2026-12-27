// Snow is purely decorative. Keep the page in charge of focus, taps and scrolling.
(() => {
  'use strict';
  if (document.getElementById('page-snow')) return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.id = 'page-snow';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed', inset: '0', width: '100%', height: '100%',
    zIndex: '20', pointerEvents: 'none', userSelect: 'none'
  });
  // Keep settled snow in document coordinates so compositor scrolling never lags or detaches it.
  const host = document.createElement('div');
  host.id = 'page-snow-drift';
  host.setAttribute('aria-hidden', 'true');
  Object.assign(host.style, {
    position: 'absolute', top: '0', left: '0', width: '0', height: '0',
    overflow: 'visible', zIndex: '20', pointerEvents: 'none', userSelect: 'none'
  });
  document.body.append(host, canvas);

  const field = document.querySelector('textarea:is(#input,#urlInput,#linkInput,#bili,#share,#share-url)');
  // Avoid browser history swipes over the snowy title and form. Scrolling,
  // pinch-to-zoom and native text editing still belong to the browser.
  const swipeAreas = [...new Set([
    field?.closest('.card,.box,.work-card,.jx-work,.work'),
    ...document.querySelectorAll('h1,h2,.coast-hero,.jx-copy,.brand-name,.jx-brand-name')
  ].filter(Boolean))].map(el => [el, el.style.touchAction]);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const effects = document.getElementById('showHolidayEffects');
  const effectsKey = 'jx-holiday-effects-v1';
  // Follow the system motion preference until the user makes an explicit choice.
  let preference = null;
  try { preference = localStorage.getItem(effectsKey); } catch {}
  if (effects) {
    effects.addEventListener('change', () => {
      preference = effects.checked ? 'on' : 'off';
      try { localStorage.setItem(effectsKey, preference); } catch {}
      sync();
    });
    effects.closest('label').hidden = false;
  }
  addEventListener('storage', event => {
    if (event.key === effectsKey || event.key === null) {
      preference = event.newValue;
      sync();
    }
  });
  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const step = 2; // horizontal spacing of snow depth samples, in CSS pixels
  const flakes = [], thrown = [], trails = new Map();
  let width = 0, height = 0, shelves = [], bands = [], frame = 0, last = 0, dirty = true;
  let time = 0;

  // Paint a few reusable soft grains and six-armed crystals at high resolution.
  function sprite(crystal) {
    const image = document.createElement('canvas');
    image.width = image.height = 64;
    const g = image.getContext('2d');
    g.translate(32, 32);
    g.shadowColor = '#2777c6';
    g.shadowBlur = 7;
    g.fillStyle = g.strokeStyle = '#fff';
    if (crystal) {
      g.lineWidth = 4;
      g.lineCap = 'round';
      for (let arm = 0; arm < 6; arm++) {
        g.moveTo(0, 0); g.lineTo(0, 24);
        g.moveTo(-6, 18); g.lineTo(0, 12); g.lineTo(6, 18);
        g.rotate(Math.PI / 3);
      }
      g.stroke();
    } else {
      g.arc(0, 0, 18, 0, 2 * Math.PI);
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = '#9fcef888';
      g.stroke();
    }
    return image;
  }
  const grain = sprite(false), star = sprite(true);

  // Sample only the upper ink of printed letters, never the user's input.
  // DOM ranges supply the actual line breaks, spacing and webfont positions.
  const ink = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
  ink.canvas.width = ink.canvas.height = 160;
  const range = document.createRange();
  function textShelves(el, origin, add) {
    if (!el.offsetWidth || !el.offsetHeight) return;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode());) {
      const parent = node.parentElement;
      if (!parent || parent.closest('svg,[hidden],.jxh-count') || !node.data.trim()) continue;
      const style = getComputedStyle(parent);
      const size = parseFloat(style.fontSize);
      if (size < 12 || style.visibility !== 'visible' || parseFloat(style.opacity) === 0) continue;
      const transform = style.textTransform;
      ink.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
      ink.fillStyle = '#000';
      ink.textBaseline = 'alphabetic';
      let offset = 0;
      for (const char of node.data) {
        range.setStart(node, offset);
        offset += char.length;
        if (!char.trim()) continue;
        range.setEnd(node, offset);
        const rect = range.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 5) continue;
        const glyph = transform === 'uppercase' ? char.toUpperCase()
          : transform === 'lowercase' ? char.toLowerCase() : char;
        const m = ink.measureText(glyph);
        const baseline = (rect.height + (m.fontBoundingBoxAscent ?? size * .88)
          - (m.fontBoundingBoxDescent ?? size * .12)) / 2;
        const w = Math.min(160, Math.ceil(rect.width));
        const h = Math.min(160, Math.ceil(rect.height * .6));
        if (w < 1 || h < 1) continue;
        ink.clearRect(0, 0, w, h);
        ink.fillText(glyph, 0, baseline);
        const data = ink.getImageData(0, 0, w, h).data;
        const roof = [];
        for (let x = 0; x < w; x += step) {
          let y = 0;
          while (y < h && data[(y * w + x) * 4 + 3] < 45) y++;
          roof.push(y < h ? y : Infinity);
        }
        // A light overhang bridges narrow gaps in a glyph, not between words.
        const edge = roof.map((y, i) => Math.min(y, roof[i - 1] ?? Infinity, roof[i + 1] ?? Infinity));
        add(node, offset, rect.left - origin.left, rect.top - origin.top - (size < 22 ? 1 : 0),
          edge, clamp(size * .17, 3, 10));
      }
    }
  }

  function releaseBands(list) {
    for (const b of list) {
      b.canvas.width = b.canvas.height = 0;
      b.canvas.remove();
    }
  }

  function buildBands(list, docWidth, docHeight) {
    const oldBands = bands;
    bands = [];
    if (!list.length) {
      releaseBands(oldBands);
      return;
    }
    const ordered = [...list].sort((a, b) => a.y0 - b.y0);
    const groups = [];
    for (const s of ordered) {
      const g = groups[groups.length - 1];
      if (g && s.y0 <= g.y1 + 120 && Math.max(g.y1, s.y1) - g.y0 <= 900) {
        g.x0 = Math.min(g.x0, s.x0);
        g.x1 = Math.max(g.x1, s.x1);
        g.y0 = Math.min(g.y0, s.y0);
        g.y1 = Math.max(g.y1, s.y1);
        g.shelves.push(s);
      } else {
        groups.push({x0: s.x0, x1: s.x1, y0: s.y0, y1: s.y1, shelves: [s]});
      }
    }
    const visible = [];
    let totalArea = 0;
    for (const g of groups) {
      const x = Math.max(0, Math.floor(g.x0));
      const y = Math.max(0, Math.floor(g.y0));
      const x1 = Math.min(docWidth, Math.ceil(g.x1));
      const y1 = Math.min(docHeight, Math.ceil(g.y1));
      if (x1 <= x || y1 <= y) continue;
      g.x = x; g.y = y; g.w = x1 - x; g.h = y1 - y;
      totalArea += g.w * g.h;
      visible.push(g);
    }
    const ratio = Math.min(2, devicePixelRatio || 1, Math.sqrt(3000000 / Math.max(totalArea, 1)));
    let used = 0;
    for (const g of visible) {
      const reused = oldBands[used];
      const c = reused ? reused.canvas : document.createElement('canvas');
      const gctx = reused ? reused.ctx : c.getContext('2d');
      if (!gctx) continue;
      used++;
      if (!reused) {
        Object.assign(c.style, {position: 'absolute', pointerEvents: 'none', userSelect: 'none'});
        host.append(c);
      }
      Object.assign(c.style, {
        left: g.x + 'px', top: g.y + 'px', width: g.w + 'px', height: g.h + 'px'
      });
      const bw = Math.max(1, Math.round(g.w * ratio));
      const bh = Math.max(1, Math.round(g.h * ratio));
      if (c.width !== bw || c.height !== bh) {
        c.width = bw;
        c.height = bh;
      }
      gctx.setTransform(bw / g.w, 0, 0, bh / g.h, 0, 0);
      const band = {canvas: c, ctx: gctx, x: g.x, y: g.y, w: g.w, h: g.h, shelves: g.shelves, dirty: true};
      for (const s of g.shelves) s.band = band;
      bands.push(band);
    }
    if (oldBands.length > used) releaseBands(oldBands.slice(used));
  }

  function measure() {
    dirty = false;
    const bounds = canvas.getBoundingClientRect();
    if (bounds.width < 1 || bounds.height < 1) return;
    width = bounds.width;
    height = bounds.height;
    const ratio = Math.min(2, devicePixelRatio || 1, Math.sqrt(3000000 / (width * height || 1)));
    const cw = Math.max(1, Math.round(width * ratio));
    const ch = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    ctx.setTransform(cw / width, 0, 0, ch / height, 0, 0);

    const origin = host.getBoundingClientRect();
    const oldMap = new Map();
    for (const s of shelves) {
      let byKey = oldMap.get(s.node);
      if (!byKey) oldMap.set(s.node, byKey = new Map());
      byKey.set(s.key, s);
    }
    shelves = [];
    function add(node, key, x, y, roof, cap) {
      let minRoof = Infinity, maxRoof = -Infinity;
      for (const v of roof) {
        if (Number.isFinite(v)) {
          if (v < minRoof) minRoof = v;
          if (v > maxRoof) maxRoof = v;
        }
      }
      if (!Number.isFinite(minRoof) || !roof.length) return;
      const before = oldMap.get(node)?.get(key);
      const prevLen = before ? before.depth.length : 0;
      const peaks = roof.map((_, i) => cap * (.75 + .14 * Math.cos((i + x) * .14)
        + .08 * Math.sin(i * .47) + .03 * Math.sin(i * 1.4)));
      let hasSnow = false;
      const depth = roof.map((v, i) => {
        if (!Number.isFinite(v)) return 0;
        let d;
        if (prevLen > 0) d = Math.min(peaks[i], before.depth[Math.floor(i * prevLen / roof.length)] || 0);
        else d = Math.random() < .14 ? rand(.4, 1.4) : 0;
        if (d >= .3) hasSnow = true;
        return d;
      });
      const x1 = x + (roof.length - 1) * step;
      shelves.push({
        node, key, field: key === 0, x, y, roof, depth, peaks, hasSnow, path: null, band: null,
        x0: x - 5, x1: x1 + 5, y0: y + minRoof - cap - 4, y1: y + maxRoof + 4
      });
    }
    if (field) {
      const box = field.closest('.input-shell,.jx-field,.field,.box') || field;
      const r = box.getBoundingClientRect();
      const boxStyle = getComputedStyle(box);
      if (r.width > 20 && r.height > 10 && boxStyle.visibility === 'visible') {
        const insetL = Math.min(parseFloat(boxStyle.borderTopLeftRadius) || 0, r.width / 4);
        const insetR = Math.min(parseFloat(boxStyle.borderTopRightRadius) || 0, r.width / 4);
        const count = Math.floor((r.width - insetL - insetR) / step);
        if (count > 0) {
          add(field, 0, r.left - origin.left + insetL, r.top - origin.top, Array(count).fill(0), 11);
        }
      }
    }
    document.querySelectorAll('h1,h2,.brand-name,.jx-brand-name,.coast-sub,.jx-step-t,.site-name,'
      + '.link-label,.field-label,.jx-input-label,.coast-nav button,#coastHelp,.jxh-toggle')
      .forEach(el => textShelves(el, origin, add));

    const docWidth = Math.max(document.documentElement.clientWidth, Math.ceil(width));
    const docHeight = Math.max(document.documentElement.scrollHeight, Math.ceil(height));
    buildBands(shelves, docWidth, docHeight);

    const count = clamp(Math.round(width * height / 4550), 86, 265);
    while (flakes.length < count) flakes.push(flake(true));
    flakes.length = count;
    for (const f of flakes) {
      if (f.x > width + 10) f.x = rand(0, width);
      if (f.y > height + 10) f.y = rand(-10, height);
    }
  }

  function flake(initial) {
    const near = Math.random();
    return {
      x: rand(0, width), y: initial ? rand(-10, height) : -12,
      size: 3.3 + near * 6, speed: rand(31, 51) + near * 62,
      phase: rand(0, 2 * Math.PI), crystal: near > .61 && Math.random() < .32,
      alpha: .45 + near * .53
    };
  }

  function deposit(s, index, size) {
    const reach = Math.ceil(size * (s.field ? 1.1 : .58));
    let left = index, right = index;
    while (left > Math.max(0, index - reach)
      && Number.isFinite(s.roof[left - 1])
      && Math.abs(s.roof[left - 1] - s.roof[left]) <= 4) left--;
    while (right < Math.min(s.depth.length - 1, index + reach)
      && Number.isFinite(s.roof[right + 1])
      && Math.abs(s.roof[right + 1] - s.roof[right]) <= 4) right++;
    for (let i = left; i <= right; i++) {
      if (Math.abs(s.roof[i] - s.roof[index]) > 4) continue;
      const amount = Math.sqrt(1 - ((i - index) / (reach + 1)) ** 2);
      s.depth[i] = Math.min(s.peaks[i], s.depth[i] + size * .4 * amount);
      if (s.depth[i] >= .3) s.hasSnow = true;
    }
    s.path = null;
    if (s.band) s.band.dirty = true;
  }

  function landed(f, from, x, y) {
    for (const s of shelves) {
      if (x < s.x0 || x > s.x1 || y < s.y0 || from > s.y1) continue;
      const i = Math.round((x - s.x) / step);
      if (i < 0 || i >= s.roof.length || !Number.isFinite(s.roof[i])) continue;
      const top = s.y + s.roof[i] - s.depth[i];
      if (from <= top && y >= top && s.depth[i] < s.peaks[i] && (s.field || Math.random() < .68)) {
        deposit(s, i, f.size);
        return true;
      }
    }
    return false;
  }

  // Cache the shape until a new flake lands or a finger cuts through it.
  function paintSnow(g, s, x, y) {
    if (!s.path) {
      const path = s.path = new Path2D();
      // Round the crest of each mound and break it at gaps or steep drops.
      const top = i => s.roof[i] - s.depth[i];
      for (let i = 0; i < s.depth.length; i++) {
        if (s.depth[i] < .3) continue;
        const first = i;
        path.moveTo(i * step - 1, s.roof[i] + 1);
        path.quadraticCurveTo(i * step - 2, top(i), i * step, top(i));
        while (s.depth[i + 1] >= .3 && Math.abs(s.roof[i + 1] - s.roof[i]) <= 3) {
          path.quadraticCurveTo(i * step, top(i), (i + .5) * step, (top(i) + top(i + 1)) / 2);
          i++;
        }
        path.quadraticCurveTo(i * step + 2, top(i), i * step + 1, s.roof[i] + 1);
        for (let j = i; j >= first; j--) path.lineTo(j * step, s.roof[j] + 1);
        path.closePath();
      }
    }
    g.save();
    g.translate(x, y);
    g.lineWidth = s.field ? 1.7 : 1.2;
    g.strokeStyle = s.field ? '#83bcee' : '#75b5edb0';
    g.stroke(s.path);
    if (!s.field) g.fillStyle = '#faffff';
    else {
      const frost = g.createLinearGradient(0, -10, 0, 2);
      frost.addColorStop(0, '#fff');
      frost.addColorStop(.48, '#f6fcff');
      frost.addColorStop(1, '#a7d6fe');
      g.fillStyle = frost;
    }
    g.fill(s.path);
    g.restore();
  }

  function flushBands() {
    for (const band of bands) {
      if (!band.dirty) continue;
      const g = band.ctx;
      g.clearRect(0, 0, band.w, band.h);
      g.globalAlpha = 1;
      for (const s of band.shelves) {
        if (s.hasSnow) paintSnow(g, s, s.x - band.x, s.y - band.y);
      }
      band.dirty = false;
    }
  }

  function drawFlake(f) {
    ctx.globalAlpha = f.alpha;
    const d = f.size * (f.crystal ? 1.9 : 1);
    if (f.crystal) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.phase + time * .7);
      ctx.drawImage(star, -d / 2, -d / 2, d, d);
      ctx.restore();
    } else ctx.drawImage(grain, f.x - d / 2, f.y - d / 2, d, d);
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const hasDirtyBand = bands.some(b => b.dirty);
    if (!dirty && !hasDirtyBand && !thrown.length && now - last < 1000 / 32) return;
    if (dirty) measure();
    if (width < 1 || height < 1) return;
    const dt = last ? clamp((now - last) / 1000, 0, .055) : .016;
    last = now;
    time += dt;
    const cb = canvas.getBoundingClientRect();
    const origin = host.getBoundingClientRect();
    const ox = cb.left - origin.left, oy = cb.top - origin.top;

    ctx.clearRect(0, 0, width, height);
    const wind = Math.sin(time * .55) * 16;
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      const from = f.y + oy + f.size * .28;
      f.x += (wind + 22 * Math.cos(f.phase + time * 1.45)) * dt;
      f.y += f.speed * dt;
      if (f.x < -10) f.x += width + 20;
      if (f.x > width + 10) f.x -= width + 20;
      if (f.y > height + 10 || landed(f, from, f.x + ox, f.y + oy + f.size * .28)) {
        flakes[i] = flake(false);
      } else drawFlake(f);
    }
    for (let i = thrown.length - 1; i >= 0; i--) {
      const f = thrown[i];
      f.x += f.vx * dt;
      f.vy += 1250 * dt;
      f.y += f.vy * dt;
      if (f.x < -12 || f.x > width + 12 || f.y < -12 || f.y > height + 12) thrown.splice(i, 1);
      else drawFlake(f);
    }
    flushBands();
  }

  function isOverlayEvent(e) {
    const t = e.target;
    if (t && t.closest && t.closest('dialog,#christmas-2026,#clChatWrap,#clImgZoom,#sheetWrap,#lightbox,#clPetWrap,#pet')) return true;
    if (document.querySelector('dialog[open]')) return true;
    if (document.getElementById('christmas-2026')?.shadowRoot?.querySelector('dialog[open]')) return true;
    return false;
  }

  // Sweep the whole segment between events so even a fast swipe leaves no gaps.
  function sweep(clientX, clientY, id, start) {
    if (!frame) return;
    if (dirty) measure();
    if (width < 1 || height < 1) return;
    const cb = canvas.getBoundingClientRect();
    const origin = host.getBoundingClientRect();
    const x = clientX - cb.left, y = clientY - cb.top;
    const docX = clientX - origin.left, docY = clientY - origin.top;
    const ox = cb.left - origin.left, oy = cb.top - origin.top;
    const now = performance.now();
    const prev = trails.get(id);
    const active = !start && prev && now - prev.now < 140;
    const a = active ? prev : {x, y, docX, docY};
    trails.set(id, {x, y, docX, docY, now});

    const radius = id === 'mouse' ? 32 : 43;
    const r2 = radius * radius;
    function hitSeg(px, py, ax, ay, bx, by) {
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 ? clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1) : 0;
      return (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2 <= r2;
    }
    function toss(vxPos, vyPos, size, dx, dy, originX) {
      if (thrown.length >= 480) return;
      const len = Math.hypot(dx, dy);
      const dirX = len > 2 ? dx / len : Math.sign(vxPos - originX) || rand(-1, 1);
      thrown.push({
        x: vxPos, y: vyPos, size, alpha: .98,
        vx: dirX * rand(340, 760) + rand(-160, 160),
        vy: (dy / (len || 1)) * 560 - rand(125, 405)
      });
    }

    const ddx = docX - a.docX, ddy = docY - a.docY;
    const minDX = Math.min(docX, a.docX) - radius, maxDX = Math.max(docX, a.docX) + radius;
    const minDY = Math.min(docY, a.docY) - radius, maxDY = Math.max(docY, a.docY) + radius;
    for (const s of shelves) {
      if (!s.hasSnow || s.x1 < minDX || s.x0 > maxDX || s.y1 < minDY || s.y0 > maxDY) continue;
      let touched = false;
      for (let i = 0; i < s.depth.length; i++) {
        if (!s.depth[i]) continue;
        const px = s.x + i * step, py = s.y + s.roof[i] - s.depth[i] / 2;
        if (!hitSeg(px, py, a.docX, a.docY, docX, docY)) continue;
        toss(px - ox, py - oy, rand(3, 8), ddx, ddy, x);
        s.depth[i] = 0;
        touched = true;
      }
      if (touched) {
        s.hasSnow = s.depth.some(d => d >= .3);
        s.path = null;
        if (s.band) s.band.dirty = true;
      }
    }

    const vdx = x - a.x, vdy = y - a.y;
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      if (!hitSeg(f.x, f.y, a.x, a.y, x, y)) continue;
      toss(f.x, f.y, f.size, vdx, vdy, x);
      flakes[i] = flake(false);
    }
  }

  const passive = {passive: true, capture: true};
  for (const type of ['pointerdown', 'pointermove']) {
    addEventListener(type, e => {
      if (e.pointerType === 'touch' && 'TouchEvent' in window) return;
      if (isOverlayEvent(e)) { trails.delete('mouse'); return; }
      sweep(e.clientX, e.clientY, 'mouse', type === 'pointerdown');
    }, passive);
  }
  for (const type of ['pointerleave', 'pointercancel']) {
    addEventListener(type, () => trails.delete('mouse'), passive);
  }
  for (const type of ['touchstart', 'touchmove']) {
    addEventListener(type, e => {
      if (isOverlayEvent(e)) {
        for (const p of e.changedTouches) trails.delete(p.identifier);
        return;
      }
      for (const p of e.changedTouches) sweep(p.clientX, p.clientY, p.identifier, type === 'touchstart');
    }, passive);
  }
  for (const type of ['touchend', 'touchcancel']) {
    addEventListener(type, e => {
      for (const p of e.changedTouches) trails.delete(p.identifier);
    }, passive);
  }
  addEventListener('blur', () => trails.clear());

  function invalidate() { dirty = true; }
  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    trails.clear();
    const enabled = preference === null ? !reduced.matches : preference === 'on';
    if (effects) effects.checked = enabled;
    for (const [el, original] of swipeAreas) {
      el.style.touchAction = enabled ? 'pan-y pinch-zoom' : original;
    }
    const hide = document.hidden || !enabled;
    canvas.hidden = hide;
    host.hidden = hide;
    if (hide) {
      thrown.length = 0;
      return;
    }
    invalidate();
    frame = requestAnimationFrame(tick);
  }

  const observer = new ResizeObserver(invalidate);
  observer.observe(canvas);
  observer.observe(document.body);
  if (field) observer.observe(field);
  document.querySelectorAll(
    '.work-card,.jx-work,.work,.coast-scene,.coast-main,.wrap,.jx-wrap,'
    + '#coastGuide,#holiday-slot,#jxHist,#jxhToggle,#result,#status,#err,#srvCard'
  ).forEach(el => observer.observe(el));
  document.addEventListener('animationend', e => {
    if (e.animationName === 'jx-enter' || e.animationName === 'rise') invalidate();
  });
  document.addEventListener('animationcancel', e => {
    if (e.animationName === 'jx-enter' || e.animationName === 'rise') invalidate();
  });
  document.addEventListener('toggle', invalidate, true);
  new MutationObserver(invalidate).observe(document.documentElement, {attributes: true, attributeFilter: ['data-skin', 'class']});
  document.fonts?.addEventListener('loadingdone', invalidate);
  document.fonts?.ready?.then(invalidate);
  window.visualViewport?.addEventListener('resize', invalidate);
  addEventListener('resize', invalidate);
  addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  sync();
})();
