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
  document.body.append(canvas);

  const field = document.querySelector('textarea:is(#input,#urlInput,#linkInput,#bili,#share,#share-url)');
  // Avoid browser history swipes over the snowy title and form. Scrolling,
  // pinch-to-zoom and native text editing still belong to the browser.
  const swipeAreas = [field?.closest('.card,.box,.work-card,.jx-work,.work'),
    ...document.querySelectorAll('h1,h2,.coast-hero,.jx-copy,.brand-name,.jx-brand-name')]
    .filter(Boolean).map(el => [el, el.style.touchAction]);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const step = 2; // horizontal spacing of snow depth samples, in CSS pixels
  const flakes = [], thrown = [];
  let width, height, shelves = [], frame, last = 0, dirty = true;
  let previous, time = 0;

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
  function textShelves(el, add) {
    if (!el.offsetWidth || !el.offsetHeight) return;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode());) {
      const parent = node.parentElement;
      if (parent.closest('svg,[hidden]') || !node.data.trim()) continue;
      const style = getComputedStyle(parent);
      const size = parseFloat(style.fontSize);
      if (size < 12 || style.visibility !== 'visible') continue;
      ink.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
      let offset = 0;
      for (const char of node.data) {
        range.setStart(node, offset);
        offset += char.length;
        if (!char.trim()) continue;
        range.setEnd(node, offset);
        const rect = range.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 5) continue;
        const m = ink.measureText(char);
        const baseline = (rect.height + (m.fontBoundingBoxAscent ?? size * .88)
          - (m.fontBoundingBoxDescent ?? size * .12)) / 2;
        const w = Math.min(160, Math.ceil(rect.width));
        const h = Math.min(160, Math.ceil(rect.height * .53));
        ink.clearRect(0, 0, w, h);
        ink.fillText(char, 0, baseline);
        const data = ink.getImageData(0, 0, w, h).data;
        const roof = [];
        for (let x = 0; x < w; x += step) {
          let y = 0;
          while (y < h && data[(y * w + x) * 4 + 3] < 45) y++;
          roof.push(y < h ? y : Infinity);
        }
        // A light overhang bridges narrow gaps in a glyph, not between words.
        const edge = roof.map((y, i) => Math.min(y, roof[i-1] ?? Infinity, roof[i+1] ?? Infinity));
        add(node, offset, rect.left, rect.top - (size < 22 ? 1 : 0), edge, clamp(size * .17, 3, 10));
      }
    }
  }

  function measure() {
    dirty = false;
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(3000000 / (width * height || 1)));
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    const old = shelves;
    shelves = [];
    function add(node, key, x, y, roof, cap) {
      const before = old.find(s => s.node === node && s.key === key);
      const depth = roof.map((v, i) => {
        if (!Number.isFinite(v)) return 0;
        if (before) return before.depth[Math.floor(i * before.depth.length / roof.length)];
        return Math.random() < .14 ? rand(.4, 1.4) : 0;
      });
      const peaks = roof.map((_, i) => cap * (.75 + .14 * Math.cos((i + x) * .14)
        + .08 * Math.sin(i * .47) + .03 * Math.sin(i * 1.4)));
      shelves.push({node, key, field: key === 0, x: x + scrollX, y: y + scrollY, roof, depth, peaks});
    }
    if (field) {
      const box = field.closest('.input-shell,.jx-field,.field,.box') || field;
      const r = box.getBoundingClientRect();
      const inset = Math.min(parseFloat(getComputedStyle(box).borderTopLeftRadius) || 0, r.width / 4);
      if (r.width > 20) add(field, 0, r.left + inset, r.top,
        Array(Math.floor((r.width - 2 * inset) / step)).fill(0), 11);
    }
    document.querySelectorAll('h1,h2,.brand-name,.jx-brand-name,.coast-sub,.jx-step-t,.site-name,'
      + '.link-label,.field-label,.jx-input-label,.coast-nav button,#coastHelp,.jxh-toggle')
      .forEach(el => textShelves(el, add));
    const count = clamp(Math.round(width * height / 4550), 86, 265);
    while (flakes.length < count) flakes.push(flake(true));
    flakes.length = count;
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
    for (let i = Math.max(0, index - reach); i <= Math.min(s.depth.length - 1, index + reach); i++) {
      if (Math.abs(s.roof[i] - s.roof[index]) > 4) continue;
      const amount = Math.sqrt(1 - ((i - index) / (reach + 1)) ** 2);
      s.depth[i] = Math.min(s.peaks[i], s.depth[i] + size * .4 * amount);
    }
    s.path = null;
  }

  function landed(f, from, x, y) {
    for (const s of shelves) {
      const i = Math.round((x - s.x) / step);
      if (i < 0 || i >= s.roof.length) continue;
      const top = s.y + s.roof[i] - s.depth[i];
      if (from <= top && y >= top && s.depth[i] < s.peaks[i] && (s.field || Math.random() < .68)) {
        deposit(s, i, f.size);
        return true;
      }
    }
    return false;
  }

  // Cache the shape until a new flake lands or a finger cuts through it.
  function paintSnow(s, x, y) {
    if (!s.path) {
      const path = s.path = new Path2D();
      // Round the crest of each mound and break it at gaps or steep drops.
      const top = i => s.roof[i] - s.depth[i];
      for (let i = 0; i < s.depth.length; i++) {
        if (s.depth[i] < .3) continue;
        const first = i;
        path.moveTo(i * step - 1, s.roof[i] + 1);
        path.quadraticCurveTo(i * step - 2, top(i), i * step, top(i));
        while (s.depth[i+1] >= .3 && Math.abs(s.roof[i+1] - s.roof[i]) <= 3) {
          path.quadraticCurveTo(i * step, top(i), (i + .5) * step, (top(i) + top(i+1)) / 2);
          i++;
        }
        path.quadraticCurveTo(i * step + 2, top(i), i * step + 1, s.roof[i] + 1);
        for (let j = i; j >= first; j--) path.lineTo(j * step, s.roof[j] + 1);
        path.closePath();
      }
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = s.field ? 1.7 : 1.2;
    ctx.strokeStyle = s.field ? '#83bcee' : '#75b5edb0';
    ctx.stroke(s.path);
    if (!s.field) ctx.fillStyle = '#faffff';
    else {
      const frost = ctx.createLinearGradient(0, -8, 0, 2);
      frost.addColorStop(0, '#fff');
      frost.addColorStop(.48, '#f6fcff');
      frost.addColorStop(1, '#a7d6fe');
      ctx.fillStyle = frost;
    }
    ctx.fill(s.path);
    ctx.restore();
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
    if (!dirty && now - last < 1000 / 32) return;
    if (dirty) measure();
    const dt = Math.min(.055, (now - last) / 1000);
    last = now;
    time += dt;
    const sx = scrollX, sy = scrollY;
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = 1;
    for (const s of shelves) {
      if (s.y - sy > -90 && s.y - sy < height + 14) paintSnow(s, s.x - sx, s.y - sy);
    }
    const wind = Math.sin(time * .55) * 16;
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      const from = f.y + sy + f.size * .28;
      f.x += (wind + 22 * Math.cos(f.phase + time * 1.45)) * dt;
      f.y += f.speed * dt;
      if (f.x < -10) f.x += width + 20;
      if (f.x > width + 10) f.x -= width + 20;
      if (f.y > height + 10 || landed(f, from, f.x + sx, f.y + sy + f.size * .28)) {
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
  }

  // Sweep the whole segment between events so even a fast swipe leaves no gaps.
  function sweep(x, y, id, start) {
    if (!frame) return;
    if (dirty) measure();
    const now = performance.now();
    const a = !start && previous?.id === id && now - previous.now < 140 ? previous : {x, y};
    previous = {x, y, id, now};
    const dx = x - a.x, dy = y - a.y;
    const length = Math.hypot(dx, dy);
    const radius = id === 'mouse' ? 32 : 43;
    function hit(px, py) {
      const t = clamp(((px - a.x) * dx + (py - a.y) * dy) / (length ** 2 || 1), 0, 1);
      return (px - a.x - t * dx) ** 2 + (py - a.y - t * dy) ** 2 <= radius ** 2;
    }
    function toss(px, py, size) {
      if (thrown.length >= 480) return;
      const vx = length > 2 ? dx / length : Math.sign(px - x) || rand(-1, 1);
      thrown.push({x: px, y: py, size, alpha: .98,
        vx: vx * rand(340, 760) + rand(-160, 160),
        vy: (dy / (length || 1)) * 560 - rand(125, 405)});
    }
    const sx = scrollX, sy = scrollY;
    for (const s of shelves) {
      if (s.y - sy > Math.max(y, a.y) + radius + 14 || s.y - sy < Math.min(y, a.y) - radius - 90) continue;
      for (let i = 0; i < s.depth.length; i++) {
        if (!s.depth[i]) continue;
        const px = s.x + i * step - sx, py = s.y + s.roof[i] - s.depth[i] / 2 - sy;
        if (!hit(px, py)) continue;
        toss(px, py, rand(3, 8));
        s.depth[i] = 0;
        s.path = null;
      }
    }
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      if (!hit(f.x, f.y)) continue;
      toss(f.x, f.y, f.size);
      flakes[i] = flake(false);
    }
  }

  const passive = {passive: true, capture: true};
  for (const type of ['pointerdown', 'pointermove']) {
    addEventListener(type, e => {
      if (e.pointerType !== 'touch' || !('TouchEvent' in window)) sweep(e.clientX, e.clientY, 'mouse', type === 'pointerdown');
    }, passive);
  }
  for (const type of ['touchstart', 'touchmove']) {
    addEventListener(type, e => {
      for (const p of e.changedTouches) sweep(p.clientX, p.clientY, p.identifier, type === 'touchstart');
    }, passive);
  }
  function invalidate() { dirty = true; }
  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = null;
    for (const [el, original] of swipeAreas) {
      el.style.touchAction = reduced.matches ? original : 'pan-y pinch-zoom';
    }
    canvas.hidden = document.hidden || reduced.matches;
    if (canvas.hidden) {
      thrown.length = 0;
      return;
    }
    invalidate();
    frame = requestAnimationFrame(tick);
  }
  const observer = new ResizeObserver(invalidate);
  observer.observe(document.body);
  document.querySelectorAll('.work-card,.jx-work,#coastGuide,#holiday-slot').forEach(el => observer.observe(el));
  document.addEventListener('animationend', e => {
    if (e.animationName === 'jx-enter' || e.animationName === 'rise') invalidate();
  });
  new MutationObserver(invalidate).observe(document.documentElement, {attributes: true, attributeFilter: ['data-skin','class']});
  document.fonts?.addEventListener('loadingdone', invalidate);
  addEventListener('resize', invalidate);
  addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  sync();
})();
