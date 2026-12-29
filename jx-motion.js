/* ==========================================================================
   jx-motion.js — Unified Motion & Micro-Interaction Engine for Parser Sites
   Zero external dependencies · Strict CSP-safe (no inline <style>, no
   setAttribute('style', ...)) · Respects prefers-reduced-motion.

   Architecture synthesized from 8 open-source UI motion libraries:
     1. Liquid Glass React — SDF displacement map + SVG chromatic edge lens
     2. Motion             — FLIP layout reflow + spring segmented indicator
     3. NumberFlow         — digit-column vertical roller with locked units
     4. dnd kit            — pointer/keyboard sortable + early slot reflow
     5. Animate UI         — squish spring switches + centered state buttons
     6. React Bits         — staggered char entrance + low-speed ambient orbs
     7. Magic UI           — copy check morph + circular progress + spotlight
     8. Bézier Easing      — exact algebraic cubic-bezier solver & curve map
   ========================================================================== */
(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const root = typeof document !== 'undefined' ? document.documentElement : null;
  const reduceQuery = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  const finePointerQuery = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(hover: hover) and (pointer: fine)')
    : null;
  const isReduced = () => Boolean(reduceQuery && reduceQuery.matches);
  const isFinePointer = () => Boolean(finePointerQuery && finePointerQuery.matches);

  /* ========================================================================
     8. Bézier Easing — Algebraic Cubic-Bezier Solver (gre/bezier-easing)
     ======================================================================== */
  function linearEasing(x) {
    return x <= 0 ? 0 : x >= 1 ? 1 : x;
  }

  function solveBezierT(x, a, b, c) {
    const j = 1 / Math.max(c, Math.sqrt(x));
    const k = x * j;
    const l = k * j;
    const s = c * j;
    const q = b * l;
    const m = s * s + q;
    const h = -s * (s * s + 1.5 * q) - a * k * l;
    const D = h * h - m * m * m;
    let v;
    if (!m || D > 1e-12 * h * h) {
      const U = -Math.cbrt(h < 0 ? h - Math.sqrt(D) : h + Math.sqrt(D));
      v = U + m / U || 0;
    } else {
      const r = Math.sqrt(m);
      v = 2 * r * Math.cos(Math.acos(Math.max(-1, Math.min(1, -h / (m * r)))) / 3);
    }
    return Math.min(1, k / (v + s));
  }

  function bezier(x1, y1, x2, y2) {
    if (!(0 <= x1 && x1 <= 1 && 0 <= x2 && x2 <= 1)) {
      throw new RangeError('bezier x values must be in [0, 1]');
    }
    if (x1 === y1 && x2 === y2) return linearEasing;
    const a = (3 * x1 - 3 * x2 + 1) / 2;
    const b = x2 - 2 * x1;
    const c = x1;
    const ay = 3 * y1 - 3 * y2 + 1;
    const by = 3 * (y2 - 2 * y1);
    const cy = 3 * y1;
    return function bezierEase(x) {
      if (!(x > 0 && x < 1)) return linearEasing(x);
      const t = solveBezierT(x, a, b, c);
      return ((ay * t + by) * t + cy) * t;
    };
  }

  const CURVE_POINTS = Object.freeze({
    fluidOut: [0.22, 1, 0.36, 1],
    snappyOut: [0.16, 1, 0.3, 1],
    springSettle: [0.34, 1.42, 0.64, 1],
    tactilePress: [0.2, 0, 0, 1],
    digitSpin: [0.22, 1.03, 0.36, 1],
    ambientDrift: [0.45, 0.05, 0.55, 0.95],
  });

  const CURVES = Object.freeze(
    Object.fromEntries(
      Object.entries(CURVE_POINTS).map(([name, pts]) => [name, bezier(...pts)])
    )
  );

  const CSS_CURVES = Object.freeze(
    Object.fromEntries(
      Object.entries(CURVE_POINTS).map(([name, pts]) => [name, `cubic-bezier(${pts.join(', ')})`])
    )
  );

  function tween({ duration = 320, ease = CURVES.fluidOut, onUpdate, onComplete }) {
    if (isReduced() || duration <= 0 || typeof requestAnimationFrame !== 'function') {
      onUpdate?.(1);
      onComplete?.();
      return () => {};
    }
    let raf = 0;
    let stopped = false;
    const start = performance.now();
    function step(now) {
      if (stopped) return;
      const raw = Math.min(1, Math.max(0, (now - start) / duration));
      onUpdate?.(ease(raw), raw);
      if (raw < 1) {
        raf = requestAnimationFrame(step);
      } else {
        onComplete?.();
      }
    }
    raf = requestAnimationFrame(step);
    return () => {
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
    };
  }

  /* ========================================================================
     Shared SVG Helpers (strict DOM creation, zero inline style attributes)
     ======================================================================== */
  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function makeIcon(paths, extraClass) {
    const svg = svgEl('svg', {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    if (extraClass) svg.setAttribute('class', extraClass);
    for (const def of paths) {
      svg.append(svgEl(def[0], def[1]));
    }
    return svg;
  }

  const ICONS = {
    check: cls => makeIcon([['path', { d: 'M5 12.5l4.5 4.5L19 7.5' }]], cls),
    minus: cls => makeIcon([['path', { d: 'M7 12h10' }]], cls),
    copy: cls => makeIcon([
      ['rect', { x: '9', y: '9', width: '11', height: '11', rx: '2' }],
      ['path', { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' }],
    ], cls),
    paste: cls => makeIcon([
      ['rect', { x: '8', y: '2', width: '8', height: '4', rx: '1' }],
      ['path', { d: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2' }],
    ], cls),
    spark: cls => makeIcon([
      ['path', { d: 'M13 2L4.5 13.5H12L11 22L19.5 10.5H12L13 2Z' }],
    ], cls),
    spinner: cls => makeIcon([
      ['path', { d: 'M12 3a9 9 0 1 0 9 9' }],
    ], cls),
    grip: cls => makeIcon([
      ['circle', { cx: '9', cy: '6', r: '1.3', fill: 'currentColor', stroke: 'none' }],
      ['circle', { cx: '15', cy: '6', r: '1.3', fill: 'currentColor', stroke: 'none' }],
      ['circle', { cx: '9', cy: '12', r: '1.3', fill: 'currentColor', stroke: 'none' }],
      ['circle', { cx: '15', cy: '12', r: '1.3', fill: 'currentColor', stroke: 'none' }],
      ['circle', { cx: '9', cy: '18', r: '1.3', fill: 'currentColor', stroke: 'none' }],
      ['circle', { cx: '15', cy: '18', r: '1.3', fill: 'currentColor', stroke: 'none' }],
    ], cls),
    reset: cls => makeIcon([
      ['path', { d: 'M3 12a9 9 0 1 0 3-6.7L3 8' }],
      ['path', { d: 'M3 3v5h5' }],
    ], cls),
  };

  /* ========================================================================
     1. Liquid Glass React — SDF Displacement Map + Chromatic SVG Refraction
     ======================================================================== */
  function smoothStep(a, b, t) {
    const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  }

  function roundedRectSDF(x, y, halfW, halfH, r) {
    const qx = Math.abs(x) - halfW + r;
    const qy = Math.abs(y) - halfH + r;
    return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
  }

  function generateDisplacementMap(width, height, radiusRatio, rimWidth) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const img = ctx.createImageData(width, height);
    const data = img.data;
    const aspect = width / height;
    const halfW = 0.5 * aspect;
    const halfH = 0.5;
    const r = Math.min(halfW, halfH) * radiusRatio;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const nx = (x / (width - 1) - 0.5) * aspect;
        const ny = y / (height - 1) - 0.5;
        const sdf = roundedRectSDF(nx, ny, halfW, halfH, r);
        // Only refract along the outer optical bezel; keep interior center 100% crisp.
        const distFromEdge = -sdf;
        let dx = 0;
        let dy = 0;
        if (distFromEdge >= 0 && distFromEdge < rimWidth) {
          const band = 1 - smoothStep(0, rimWidth, distFromEdge);
          const curve = Math.sin(band * Math.PI * 0.5) * band;
          const len = Math.hypot(nx, ny) || 1;
          dx = (nx / len) * curve;
          dy = (ny / len) * curve;
        }
        const edgeFade = Math.min(1, Math.min(x, y, width - 1 - x, height - 1 - y) / 2);
        const rByte = Math.round(Math.max(0, Math.min(255, (dx * edgeFade * 0.48 + 0.5) * 255)));
        const bByte = Math.round(Math.max(0, Math.min(255, (dy * edgeFade * 0.48 + 0.5) * 255)));
        const idx = (y * width + x) * 4;
        data[idx] = rByte;
        data[idx + 1] = 128;
        data[idx + 2] = bByte;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function buildLiquidFilter(id, mapUrl, scale, aberration) {
    const filter = svgEl('filter', {
      id,
      x: '-4%',
      y: '-4%',
      width: '108%',
      height: '108%',
      'color-interpolation-filters': 'sRGB',
    });
    filter.append(svgEl('feImage', {
      href: mapUrl,
      result: 'DISP_MAP',
      preserveAspectRatio: 'none',
    }));

    const channels = [
      { name: 'R', scale: scale, matrix: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' },
      { name: 'G', scale: scale * (1 - aberration * 0.045), matrix: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0' },
      { name: 'B', scale: scale * (1 - aberration * 0.09), matrix: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' },
    ];
    for (const ch of channels) {
      filter.append(svgEl('feDisplacementMap', {
        in: 'SourceGraphic',
        in2: 'DISP_MAP',
        scale: ch.scale.toFixed(2),
        xChannelSelector: 'R',
        yChannelSelector: 'B',
        result: `DISP_${ch.name}`,
      }));
      filter.append(svgEl('feColorMatrix', {
        in: `DISP_${ch.name}`,
        type: 'matrix',
        values: ch.matrix,
        result: `CH_${ch.name}`,
      }));
    }
    filter.append(svgEl('feBlend', { in: 'CH_G', in2: 'CH_B', mode: 'screen', result: 'GB' }));
    filter.append(svgEl('feBlend', { in: 'CH_R', in2: 'GB', mode: 'screen', result: 'RGB' }));
    return filter;
  }

  function supportsSvgBackdrop() {
    if (typeof navigator === 'undefined' || typeof CSS === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isChromium = /(Chrome|Chromium|Edg)\/\d+/.test(ua) && !/OPR|Firefox/.test(ua);
    return isChromium && isFinePointer() && CSS.supports('backdrop-filter', 'blur(2px)');
  }

  const LIQUID_BUTTON_SELECTOR = [
    '.coast-nav button[id]',
    '#coastHelp', '#coastClear', '#clearBtn', '#btnClear',
    '#pasteBtn', '#btnPaste',
    '#parseBtn', '#btnParse', '#goBtn',
    '#dlBtn', '#saveBtn', '#btnDownload', '#dlVideoBtn', '#dlAllBtn',
    '#dlHdBtn', '#coverBtn', '#musicBtn', '#merge1080Btn', '#mergeHistoryBtn',
    '#jxhClear', '.jxh-acts button', '.jxh-acts a',
    '#rightsComplaint', '#jxStory button.story-arrow',
    '#jx-video-save button', '.cl-prompt-cta', '#clChatSendBtn',
    '#clImgBtn', '#clAttachLinkBtn', '#clChatCloseBtn', '#cl-motion-return',
    '.btn.ghost', '.theme-btn', '.jx-quota',
  ].join(', ');

  function attachLiquidButton(el) {
    if (!el || el.dataset.jxmLg === '1') return;
    el.dataset.jxmLg = '1';
    el.classList.add('jxm-lg-btn');
    if (!el.matches('.jx-quota') && !el.querySelector(':scope > .jxm-glare')) {
      const glare = document.createElement('i');
      glare.className = 'jxm-glare';
      glare.setAttribute('aria-hidden', 'true');
      el.append(glare);
    }
    if (!isFinePointer() || isReduced()) return;

    const isWide = el.matches('#parseBtn, #btnParse, #goBtn, #dlBtn, #saveBtn, #jx-video-save button');
    el.addEventListener('pointermove', event => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      el.style.setProperty('--jxm-mx', `${x.toFixed(1)}px`);
      el.style.setProperty('--jxm-my', `${y.toFixed(1)}px`);
      if (!isWide) {
        const dx = ((x / rect.width) - 0.5) * 4.0;
        const dy = ((y / rect.height) - 0.5) * 3.0;
        el.style.setProperty('--jxm-lx', `${dx.toFixed(2)}px`);
        el.style.setProperty('--jxm-ly', `${dy.toFixed(2)}px`);
      }
    }, { passive: true });

    el.addEventListener('pointerleave', () => {
      if (!isWide) {
        el.style.setProperty('--jxm-lx', '0px');
        el.style.setProperty('--jxm-ly', '0px');
      }
    }, { passive: true });
  }

  function initLiquidGlass() {
    if (!root || !document.body) return;
    if (supportsSvgBackdrop() && !document.getElementById('jxm-lg-defs')) {
      try {
        const pillMap = generateDisplacementMap(144, 48, 0.95, 0.24);
        const wideMap = generateDisplacementMap(260, 56, 0.48, 0.17);
        const cardMap = generateDisplacementMap(220, 148, 0.28, 0.16);
        if (pillMap && wideMap && cardMap) {
          const svg = svgEl('svg', {
            id: 'jxm-lg-defs',
            class: 'jxm-svg-defs',
            'aria-hidden': 'true',
          });
          const defs = svgEl('defs');
          defs.append(buildLiquidFilter('jxm-lg-pill', pillMap, 16, 1.45));
          defs.append(buildLiquidFilter('jxm-lg-wide', wideMap, 12, 1.15));
          defs.append(buildLiquidFilter('jxm-lg-card', cardMap, 11, 1.1));
          svg.append(defs);
          document.body.append(svg);
          root.classList.add('jxm-svg-backdrop');
        }
      } catch {
        // Gracefully keep CSS blur + specular fallback.
      }
    }

    const scanGlass = (scope = document) => {
      if (scope.matches?.(LIQUID_BUTTON_SELECTOR)) attachLiquidButton(scope);
      for (const btn of scope.querySelectorAll?.(LIQUID_BUTTON_SELECTOR) || []) {
        attachLiquidButton(btn);
      }
    };
    scanGlass(document);

    if (typeof MutationObserver === 'function') {
      new MutationObserver(mutations => {
        for (const m of mutations) {
          for (const node of m.addedNodes) {
            if (node.nodeType === 1) scanGlass(node);
          }
        }
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  /* ========================================================================
     2. Motion — FLIP Neighbor Reflow & Spring Segmented Indicator
     ======================================================================== */
  function captureRects(elements) {
    const map = new Map();
    for (const el of elements) {
      if (!el || !el.isConnected) continue;
      const r = el.getBoundingClientRect();
      if (r.width || r.height) map.set(el, r);
    }
    return map;
  }

  function playFlip(before, { duration = 340, ease = CSS_CURVES.fluidOut, skip = null } = {}) {
    if (isReduced() || !before.size) return;
    const moved = [];
    for (const [el, prev] of before.entries()) {
      if (!el.isConnected || el === skip) continue;
      const next = el.getBoundingClientRect();
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
      moved.push(el);
    }
    if (!moved.length) return;
    // Flush inverted frames in one batch, then release toward natural position.
    void moved[0].offsetWidth;
    for (const el of moved) {
      el.style.transition = `transform ${duration}ms ${ease}`;
      el.style.transform = 'translate3d(0, 0, 0)';
      const clear = () => {
        el.style.transition = '';
        el.style.transform = '';
      };
      const timer = setTimeout(clear, duration + 40);
      el.addEventListener('transitionend', () => {
        clearTimeout(timer);
        clear();
      }, { once: true });
    }
  }

  function attachSegmentedIndicator(container, getActiveEl) {
    if (!container || container.dataset.jxmSeg === '1') return;
    container.dataset.jxmSeg = '1';
    container.classList.add('jxm-seg-host');
    const thumb = document.createElement('i');
    thumb.className = 'jxm-seg-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    container.prepend(thumb);

    function sync(immediate = false) {
      const target = getActiveEl();
      if (!target) {
        thumb.dataset.ready = 'false';
        return;
      }
      const hostRect = container.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = rect.left - hostRect.left + container.scrollLeft;
      const y = rect.top - hostRect.top + container.scrollTop;
      if (immediate) thumb.style.transition = 'none';
      thumb.style.setProperty('--jxm-tx', `${x.toFixed(1)}px`);
      thumb.style.setProperty('--jxm-ty', `${y.toFixed(1)}px`);
      thumb.style.setProperty('--jxm-tw', `${rect.width.toFixed(1)}px`);
      thumb.style.setProperty('--jxm-th', `${rect.height.toFixed(1)}px`);
      thumb.dataset.ready = 'true';
      if (immediate) {
        void thumb.offsetWidth;
        thumb.style.transition = '';
      }
    }

    requestAnimationFrame(() => sync(true));
    container.addEventListener('change', () => requestAnimationFrame(() => sync(false)));
    container.addEventListener('click', () => requestAnimationFrame(() => sync(false)));
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(() => sync(true)).observe(container);
    }
    if (typeof MutationObserver === 'function') {
      new MutationObserver(() => requestAnimationFrame(() => sync(false))).observe(container, {
        attributes: true,
        subtree: true,
        attributeFilter: ['aria-pressed', 'checked'],
      });
      new MutationObserver(() => requestAnimationFrame(() => sync(false))).observe(root, {
        attributes: true,
        attributeFilter: ['data-skin'],
      });
    }
  }

  function initMotionLayout() {
    // 2A. Segmented spring pills for skin selector and Closure motion control bar
    const skinGroup = document.querySelector('#skins .skin-options');
    if (skinGroup) {
      attachSegmentedIndicator(skinGroup, () => {
        const checked = skinGroup.querySelector('input:checked');
        return checked ? checked.nextElementSibling || checked.parentElement : null;
      });
    }

    const bindClosureControls = () => {
      const ctrl = document.getElementById('cl-motion-controls');
      if (ctrl) {
        attachSegmentedIndicator(ctrl, () => ctrl.querySelector('button[aria-pressed="true"]'));
      }
    };
    bindClosureControls();
    const skinsPanel = document.getElementById('skins');
    if (skinsPanel && typeof MutationObserver === 'function') {
      new MutationObserver(bindClosureControls).observe(skinsPanel, { childList: true });
    }

    // 2B. Smooth FLIP neighbor reflow when disclosures, results, or dynamic buttons appear
    const flowNeighbors = () => Array.from(
      document.querySelectorAll('.sites, #jxHist, #historyPanel, #jxStory, .notes, footer, #skins, .display-settings, .work-card > *, .work > *, .row > *, .input-tools > *')
    ).filter(el => !el.hidden && el.offsetParent !== null);

    // Animate #coastGuide toggle with neighbor FLIP
    const coastHelp = document.getElementById('coastHelp');
    const coastGuide = document.getElementById('coastGuide');
    if (coastHelp && coastGuide) {
      coastHelp.addEventListener('pointerdown', () => {
        const before = captureRects(flowNeighbors());
        requestAnimationFrame(() => {
          if (!coastGuide.hidden) {
            coastGuide.classList.remove('jxm-reveal');
            void coastGuide.offsetWidth;
            coastGuide.classList.add('jxm-reveal');
          }
          playFlip(before, { duration: 300, ease: CSS_CURVES.fluidOut });
        });
      });
    }

    // Animate history / server-status toggle panels with FLIP (supports both hidden attr and display:none)
    for (const toggleId of ['jxhToggle', 'srvToggle', 'mergeHistoryBtn']) {
      const toggle = document.getElementById(toggleId);
      if (!toggle) continue;
      toggle.addEventListener('pointerdown', () => {
        const before = captureRects(flowNeighbors());
        requestAnimationFrame(() => {
          const panelId = toggle.getAttribute('aria-controls') ||
            (toggleId === 'mergeHistoryBtn' ? 'mergeHistoryPanel' : null);
          const panel = panelId ? document.getElementById(panelId) : null;
          const visible = panel && !panel.hidden && getComputedStyle(panel).display !== 'none';
          if (visible) {
            panel.classList.remove('jxm-reveal');
            void panel.offsetWidth;
            panel.classList.add('jxm-reveal');
          }
          playFlip(before, { duration: 320, ease: CSS_CURVES.fluidOut });
        });
      });
    }

    // Observe #result visibility & child updates + closure hero width reflow
    const result = document.getElementById('result');
    if (result && typeof MutationObserver === 'function') {
      let lastHidden = result.hidden;
      const resultObserver = new MutationObserver(() => {
        const nowHidden = result.hidden;
        if (lastHidden && !nowHidden) {
          result.classList.remove('jxm-reveal');
          void result.offsetWidth;
          result.classList.add('jxm-reveal');
        }
        lastHidden = nowHidden;
      });
      resultObserver.observe(result, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
    }

    // Observe action button rows for dynamically inserted retry/recovery buttons (FLIP slide-aside)
    const rowHosts = document.querySelectorAll('.row, .work, .work-card, .jx-actions, .actions');
    if (typeof MutationObserver === 'function') {
      for (const row of rowHosts) {
        let prevChildren = new Map();
        const refreshSnapshot = () => {
          prevChildren = captureRects(Array.from(row.children));
        };
        refreshSnapshot();
        new MutationObserver(mutations => {
          const structural = mutations.some(m => m.addedNodes.length || m.removedNodes.length);
          if (!structural) return;
          playFlip(prevChildren, { duration: 280, ease: CSS_CURVES.snappyOut });
          requestAnimationFrame(refreshSnapshot);
        }).observe(row, { childList: true });
      }
    }
  }

  /* ========================================================================
     3. NumberFlow — Digit-by-Digit Rolling Numbers with Locked Alignment
     ======================================================================== */
  function parseNumberParts(raw) {
    const str = String(raw == null ? '' : raw).trim();
    if (!str) return { empty: true, prefix: '', digits: [], suffix: '', numeric: null };
    const match = /^([^0-9-]*)([+-]?\d+(?:\.\d+)?)(.*)$/.exec(str);
    if (!match) {
      return { empty: false, prefix: '', digits: [], suffix: '', symbol: str, numeric: null };
    }
    const [, prefix, numStr, suffix] = match;
    const digits = [];
    for (const ch of numStr) {
      if (ch >= '0' && ch <= '9') digits.push({ type: 'digit', value: Number(ch) });
      else digits.push({ type: 'char', value: ch });
    }
    return {
      empty: false,
      prefix,
      digits,
      suffix,
      symbol: '',
      numeric: Number(numStr),
    };
  }

  function createNumberRoller(options = {}) {
    const el = document.createElement('span');
    el.className = 'jxm-nf';
    el.setAttribute('aria-hidden', 'true');
    if (options.duration) {
      el.style.setProperty('--jxm-nf-dur', `${options.duration}ms`);
    }

    const prefixEl = document.createElement('span');
    prefixEl.className = 'jxm-nf-unit';
    const digitsWrap = document.createElement('span');
    digitsWrap.className = 'jxm-nf';
    const suffixEl = document.createElement('span');
    suffixEl.className = 'jxm-nf-unit';
    el.append(prefixEl, digitsWrap, suffixEl);

    let cols = [];
    let lastRaw = null;

    function buildDigitColumn(initialDigit, entering) {
      const col = document.createElement('span');
      col.className = 'jxm-nf-col';
      if (entering) col.dataset.entering = 'true';
      const strip = document.createElement('span');
      strip.className = 'jxm-nf-strip';
      for (let d = 0; d <= 9; d++) {
        const cell = document.createElement('span');
        cell.textContent = String(d);
        strip.append(cell);
      }
      strip.style.setProperty('--jxm-digit', String(initialDigit));
      col.append(strip);
      return { type: 'digit', el: col, strip, value: initialDigit };
    }

    function setValue(raw, immediate = false) {
      const text = String(raw == null ? '' : raw).trim();
      if (text === lastRaw) return;
      lastRaw = text;
      const parsed = parseNumberParts(text);
      if (parsed.empty) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      prefixEl.textContent = parsed.prefix || '';
      prefixEl.hidden = !parsed.prefix;
      suffixEl.textContent = parsed.suffix || '';
      suffixEl.hidden = !parsed.suffix;

      if (parsed.symbol) {
        cols = [];
        digitsWrap.replaceChildren();
        const sym = document.createElement('span');
        sym.className = 'jxm-nf-sym';
        sym.textContent = parsed.symbol;
        digitsWrap.append(sym);
        return;
      }

      const prevCount = cols.length;
      const nextTokens = parsed.digits;
      const nextCols = [];

      // Align from right (least significant digit) so tens/hundreds stay rock-solid.
      const prevLen = cols.length;
      const nextLen = nextTokens.length;
      const reuse = prevLen > 0 && cols.every((c, idx) => {
        const mapped = idx + (nextLen - prevLen);
        return mapped < 0 || !nextTokens[mapped] || nextTokens[mapped].type === c.type;
      });

      if (!reuse || immediate) {
        const rollFromZero = !immediate && !isReduced() && prevLen === 0;
        digitsWrap.replaceChildren();
        for (const token of nextTokens) {
          if (token.type === 'digit') {
            const startVal = rollFromZero ? 0 : token.value;
            const col = buildDigitColumn(startVal, false);
            nextCols.push(col);
            digitsWrap.append(col.el);
            if (rollFromZero && token.value !== 0) {
              col.value = token.value;
              const targetVal = token.value;
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  col.strip.style.setProperty('--jxm-digit', String(targetVal));
                });
              });
            }
          } else {
            const ch = document.createElement('span');
            ch.className = 'jxm-nf-unit';
            ch.textContent = token.value;
            nextCols.push({ type: 'char', el: ch, value: token.value });
            digitsWrap.append(ch);
          }
        }
        cols = nextCols;
        return;
      }

      const offset = nextLen - prevLen;
      const frag = document.createDocumentFragment();
      for (let i = 0; i < nextLen; i++) {
        const token = nextTokens[i];
        const prevIdx = i - offset;
        const existing = prevIdx >= 0 && prevIdx < prevLen ? cols[prevIdx] : null;
        if (token.type === 'digit') {
          if (existing && existing.type === 'digit') {
            existing.el.removeAttribute('data-entering');
            nextCols.push(existing);
            frag.append(existing.el);
            if (existing.value !== token.value) {
              existing.value = token.value;
              const targetVal = token.value;
              requestAnimationFrame(() => {
                existing.strip.style.setProperty('--jxm-digit', String(targetVal));
              });
            }
          } else {
            const startDigit = prevCount > 0 ? 0 : token.value;
            const col = buildDigitColumn(startDigit, prevCount > 0);
            nextCols.push(col);
            frag.append(col.el);
            if (startDigit !== token.value) {
              col.value = token.value;
              const targetVal = token.value;
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  col.strip.style.setProperty('--jxm-digit', String(targetVal));
                });
              });
            }
          }
        } else {
          if (existing && existing.type === 'char') {
            existing.el.textContent = token.value;
            nextCols.push(existing);
            frag.append(existing.el);
          } else {
            const ch = document.createElement('span');
            ch.className = 'jxm-nf-unit';
            ch.textContent = token.value;
            nextCols.push({ type: 'char', el: ch, value: token.value });
            frag.append(ch);
          }
        }
      }
      digitsWrap.replaceChildren(frag);
      cols = nextCols;
    }

    return { el, setValue };
  }

  function bindCounterElement(sourceEl, options = {}) {
    if (!sourceEl || sourceEl.dataset.jxmNf === '1') return null;
    sourceEl.dataset.jxmNf = '1';
    const roller = createNumberRoller(options);
    sourceEl.classList.add('jxm-nf-sr');
    sourceEl.after(roller.el);
    roller.setValue(sourceEl.textContent, true);
    if (typeof MutationObserver === 'function') {
      new MutationObserver(() => {
        roller.setValue(sourceEl.textContent, false);
      }).observe(sourceEl, { childList: true, characterData: true, subtree: true });
    }
    return roller;
  }

  function initNumberFlow() {
    for (const id of ['quotaCount', 'quotaLeft', 'jxhCount', 'parseCount', 'srvPing', 'srvLat']) {
      const el = document.getElementById(id);
      if (el) bindCounterElement(el, { duration: 400 });
    }
  }

  /* ========================================================================
     3 + 7. Magic UI Circular Progress Ring + NumberFlow inside #jx-video-save
     ======================================================================== */
  function enhanceVideoSaveDialog(dialog) {
    if (!dialog || dialog.dataset.jxmRing === '1') return;
    dialog.dataset.jxmRing = '1';

    const line = dialog.querySelector('.jx-line');
    const pctEl = dialog.querySelector('.jx-pct');
    const trackEl = dialog.querySelector('.jx-track');
    const fillEl = dialog.querySelector('.jx-fill');
    const titleEl = dialog.querySelector('#jx-video-title');
    if (!line || !pctEl || !trackEl || !fillEl) return;

    const radius = 27;
    const circumference = 2 * Math.PI * radius;

    const wrap = document.createElement('div');
    wrap.className = 'jxm-ring-wrap';
    wrap.hidden = trackEl.hidden;

    const box = document.createElement('div');
    box.className = 'jxm-ring-box';
    const svg = svgEl('svg', { class: 'jxm-ring-svg', viewBox: '0 0 66 66', 'aria-hidden': 'true' });
    const bgCircle = svgEl('circle', { class: 'jxm-ring-bg', cx: '33', cy: '33', r: String(radius) });
    const fgCircle = svgEl('circle', { class: 'jxm-ring-fg', cx: '33', cy: '33', r: String(radius) });
    fgCircle.style.strokeDasharray = `0 ${circumference.toFixed(2)}`;
    bgCircle.style.strokeDasharray = `${circumference.toFixed(2)} ${circumference.toFixed(2)}`;
    svg.append(bgCircle, fgCircle);

    const readout = document.createElement('span');
    readout.className = 'jxm-ring-readout';
    const roller = createNumberRoller({ duration: 240 });
    readout.append(roller.el);
    box.append(svg, readout);

    const meta = document.createElement('div');
    meta.className = 'jxm-ring-meta';
    const phase = document.createElement('div');
    phase.className = 'jxm-ring-phase';
    phase.textContent = '准备传输';
    const sub = document.createElement('div');
    sub.className = 'jxm-ring-sub';
    sub.textContent = '校验媒体流与完整性';
    meta.append(phase, sub);

    wrap.append(box, meta);
    line.after(wrap);

    // Keep original .jx-pct accessible in DOM for tests & screen readers, display crisp roller in ring.
    pctEl.classList.add('jxm-nf-sr');

    function syncProgress() {
      const hidden = trackEl.hidden;
      wrap.hidden = hidden;
      if (hidden) return;
      const valAttr = fillEl.getAttribute('aria-valuenow');
      const pctText = (pctEl.textContent || '').trim();
      const hasVal = valAttr != null && valAttr !== '' && !Number.isNaN(Number(valAttr));
      if (!hasVal) {
        box.dataset.indeterminate = 'true';
        box.dataset.complete = 'false';
        fgCircle.style.strokeDasharray = `${(circumference * 0.28).toFixed(2)} ${circumference.toFixed(2)}`;
        bgCircle.style.strokeDasharray = `${circumference.toFixed(2)} ${circumference.toFixed(2)}`;
        roller.setValue('···', false);
        phase.textContent = titleEl?.textContent || '正在接收视频';
        sub.textContent = '流式缓冲中';
        return;
      }
      box.dataset.indeterminate = 'false';
      const pct = Math.max(0, Math.min(100, Number(valAttr)));
      const gap = pct > 2 && pct < 98 ? circumference * 0.045 : 0;
      const fgLen = Math.max(0, (pct / 100) * circumference - gap * 0.5);
      const bgLen = Math.max(0, circumference - fgLen - gap * 2);
      fgCircle.style.strokeDasharray = `${fgLen.toFixed(2)} ${circumference.toFixed(2)}`;
      bgCircle.style.strokeDasharray = `${bgLen.toFixed(2)} ${circumference.toFixed(2)}`;
      bgCircle.style.strokeDashoffset = `${(-(fgLen + gap)).toFixed(2)}`;
      box.dataset.complete = pct >= 100 ? 'true' : 'false';
      roller.setValue(pctText || `${pct}%`, false);
      if (pct >= 100) {
        phase.textContent = '下载校验完成';
        sub.textContent = '可直接保存或分享到相册';
      } else {
        phase.textContent = titleEl?.textContent || '正在接收视频';
        sub.textContent = '实时分段校验中';
      }
    }

    syncProgress();
    if (typeof MutationObserver === 'function') {
      const obs = new MutationObserver(syncProgress);
      obs.observe(trackEl, { attributes: true, attributeFilter: ['hidden'] });
      obs.observe(fillEl, { attributes: true, attributeFilter: ['aria-valuenow', 'data-arriving'] });
      obs.observe(pctEl, { childList: true, characterData: true, subtree: true });
      if (titleEl) obs.observe(titleEl, { childList: true, characterData: true, subtree: true });
    }
  }

  function watchVideoSaveDialogs() {
    if (!document.body || typeof MutationObserver !== 'function') return;
    const existing = document.getElementById('jx-video-save');
    if (existing) enhanceVideoSaveDialog(existing);
    new MutationObserver(mutations => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType === 1 && node.id === 'jx-video-save') {
            enhanceVideoSaveDialog(node);
          }
        }
      }
    }).observe(document.body, { childList: true });
  }

  /* ========================================================================
     4. dnd kit — Pointer & Keyboard Sortable with Early Reflow + Spring Drop
     ======================================================================== */
  function getLiveRegion() {
    let region = document.getElementById('jxm-live-region');
    if (!region && document.body) {
      region = document.createElement('div');
      region.id = 'jxm-live-region';
      region.className = 'jxm-live-region';
      region.setAttribute('aria-live', 'polite');
      region.setAttribute('aria-atomic', 'true');
      document.body.append(region);
    }
    return region;
  }

  function announce(msg) {
    const region = getLiveRegion();
    if (!region) return;
    region.textContent = '';
    requestAnimationFrame(() => { region.textContent = msg; });
  }

  function reorderListByIds(items, savedOrder, getId) {
    if (!Array.isArray(savedOrder) || !savedOrder.length) return items;
    const indexMap = new Map(savedOrder.map((id, i) => [id, i]));
    return [...items].sort((a, b) => {
      const ia = indexMap.has(getId(a)) ? indexMap.get(getId(a)) : Number.MAX_SAFE_INTEGER;
      const ib = indexMap.has(getId(b)) ? indexMap.get(getId(b)) : Number.MAX_SAFE_INTEGER;
      return ia - ib;
    });
  }

  function setupSortable(container, {
    itemSelector,
    getId,
    getLabel,
    storageKey,
    onReorder,
    allowCardDrag = false,
    resetButton = null,
  }) {
    if (!container) return null;
    const getItems = () => Array.from(container.children).filter(el => el.matches(itemSelector));
    const defaultOrder = getItems().map(getId).filter(Boolean);

    function readOrder() {
      if (!storageKey) return null;
      try {
        const raw = localStorage.getItem(storageKey);
        const parsed = raw ? JSON.parse(raw) : null;
        return Array.isArray(parsed) ? parsed : null;
      } catch {
        return null;
      }
    }

    function saveOrder() {
      const order = getItems().map(getId).filter(Boolean);
      if (storageKey) {
        try { localStorage.setItem(storageKey, JSON.stringify(order)); } catch {}
      }
      updateResetState();
      onReorder?.(order);
    }

    function updateResetState() {
      if (!resetButton) return;
      const current = getItems().map(getId).filter(Boolean);
      const changed = current.length === defaultOrder.length &&
        current.some((id, i) => id !== defaultOrder[i]);
      resetButton.hidden = !changed;
    }

    // Restore persisted order on mount (without breaking static HTML before JS runs)
    const saved = readOrder();
    if (saved && saved.length) {
      const items = getItems();
      const sorted = reorderListByIds(items, saved, getId);
      const changed = sorted.some((el, i) => el !== items[i]);
      if (changed) {
        const frag = document.createDocumentFragment();
        for (const el of sorted) frag.append(el);
        container.append(frag);
      }
    }
    updateResetState();

    if (resetButton) {
      resetButton.addEventListener('click', () => {
        const items = getItems();
        const before = captureRects(items);
        const restored = reorderListByIds(items, defaultOrder, getId);
        const frag = document.createDocumentFragment();
        for (const el of restored) frag.append(el);
        container.append(frag);
        playFlip(before, { duration: 360, ease: CSS_CURVES.fluidOut });
        try { if (storageKey) localStorage.removeItem(storageKey); } catch {}
        updateResetState();
        announce('已恢复默认排序');
      });
    }

    let suppressNextClick = false;
    if (allowCardDrag) {
      container.addEventListener('dragstart', event => {
        event.preventDefault();
      });
    }
    container.addEventListener('click', event => {
      if (suppressNextClick) {
        event.preventDefault();
        event.stopPropagation();
        suppressNextClick = false;
      }
    }, true);

    function enhanceItems() {
      const items = getItems();
      for (const item of items) {
        item.classList.add('jxm-sort-item');
        if (item.querySelector(':scope > .jxm-drag-handle')) continue;
        const handle = document.createElement('button');
        handle.type = 'button';
        handle.className = 'jxm-drag-handle';
        handle.title = '拖动调整顺序（聚焦后按空格可用方向键排序）';
        handle.setAttribute('aria-label', `拖动调整 ${getLabel(item)} 顺序`);
        handle.append(ICONS.grip());
        item.append(handle);

        // Keyboard accessible sorting (Space/Enter to grab, Arrow keys to move)
        handle.addEventListener('keydown', event => {
          const grabbed = item.dataset.kbdGrabbed === 'true';
          if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            if (grabbed) {
              delete item.dataset.kbdGrabbed;
              saveOrder();
              announce(`已将 ${getLabel(item)} 放到第 ${getItems().indexOf(item) + 1} 位`);
            } else {
              for (const other of getItems()) delete other.dataset.kbdGrabbed;
              item.dataset.kbdGrabbed = 'true';
              announce(`已抓起 ${getLabel(item)}，按方向键移动，按空格放下`);
            }
            return;
          }
          if (event.key === 'Escape' && grabbed) {
            delete item.dataset.kbdGrabbed;
            announce('已取消排序');
            return;
          }
          if (!grabbed) return;
          const step = (event.key === 'ArrowLeft' || event.key === 'ArrowUp') ? -1
            : (event.key === 'ArrowRight' || event.key === 'ArrowDown') ? 1 : 0;
          if (!step) return;
          event.preventDefault();
          const list = getItems();
          const idx = list.indexOf(item);
          const nextIdx = Math.max(0, Math.min(list.length - 1, idx + step));
          if (nextIdx === idx) return;
          const before = captureRects(list);
          if (nextIdx > idx) list[nextIdx].after(item);
          else list[nextIdx].before(item);
          playFlip(before, { duration: 260, ease: CSS_CURVES.snappyOut });
          handle.focus({ preventScroll: true });
          announce(`${getLabel(item)} 移至第 ${nextIdx + 1} 位`);
        });
        handle.addEventListener('blur', () => {
          if (item.dataset.kbdGrabbed === 'true') {
            delete item.dataset.kbdGrabbed;
            saveOrder();
          }
        });
      }
    }

    enhanceItems();

    function startPointerDrag(item, downEvent, fromHandle) {
      if (downEvent.button !== 0 && downEvent.pointerType === 'mouse') return;
      const startX = downEvent.clientX;
      const startY = downEvent.clientY;
      const threshold = fromHandle ? 3 : 8;
      let active = false;
      let ghost = null;
      let offsetX = 0;
      let offsetY = 0;
      let currentX = startX;
      let currentY = startY;
      let cancelDrop = null;

      function activate() {
        active = true;
        suppressNextClick = true;
        const rect = item.getBoundingClientRect();
        offsetX = startX - rect.left;
        offsetY = startY - rect.top;

        ghost = item.cloneNode(true);
        ghost.classList.add('jxm-drag-ghost');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        ghost.style.left = `${rect.left}px`;
        ghost.style.top = `${rect.top}px`;
        ghost.style.transform = 'translate3d(0, 0, 0) scale(1.03)';
        document.body.append(ghost);

        item.dataset.dragging = 'true';
        if (document.body) document.body.style.userSelect = 'none';
      }

      function findClosestTarget(px, py) {
        const list = getItems();
        let best = null;
        let bestDist = Infinity;
        for (const candidate of list) {
          const r = candidate.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const dist = Math.hypot(px - cx, py - cy);
          if (dist < bestDist) {
            bestDist = dist;
            best = candidate;
          }
        }
        return best;
      }

      function onMove(ev) {
        currentX = ev.clientX;
        currentY = ev.clientY;
        const dx = currentX - startX;
        const dy = currentY - startY;
        if (!active) {
          if (Math.hypot(dx, dy) < threshold) return;
          activate();
        }
        ev.preventDefault();
        if (ghost) {
          ghost.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.03)`;
        }

        const closest = findClosestTarget(currentX, currentY);
        if (!closest || closest === item) return;
        const list = getItems();
        const fromIdx = list.indexOf(item);
        const toIdx = list.indexOf(closest);
        if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;

        const before = captureRects(list);
        if (toIdx > fromIdx) closest.after(item);
        else closest.before(item);
        playFlip(before, { duration: 250, ease: CSS_CURVES.snappyOut, skip: item });
      }

      function cleanupListeners() {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      }

      function onUp() {
        cleanupListeners();
        if (document.body) document.body.style.userSelect = '';
        if (!active) return;

        const targetRect = item.getBoundingClientRect();
        const ghostLeft = parseFloat(ghost.style.left) + (currentX - startX);
        const ghostTop = parseFloat(ghost.style.top) + (currentY - startY);
        const deltaX = targetRect.left - ghostLeft;
        const deltaY = targetRect.top - ghostTop;

        const finish = () => {
          ghost?.remove();
          delete item.dataset.dragging;
          saveOrder();
          setTimeout(() => { suppressNextClick = false; }, 60);
        };

        if (isReduced() || (Math.abs(deltaX) < 1 && Math.abs(deltaY) < 1)) {
          finish();
          return;
        }

        const baseDx = currentX - startX;
        const baseDy = currentY - startY;
        cancelDrop = tween({
          duration: 320,
          ease: CURVES.springSettle,
          onUpdate: p => {
            const x = baseDx + deltaX * p;
            const y = baseDy + deltaY * p;
            const scale = 1.03 - 0.03 * Math.min(1, p);
            ghost.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
          },
          onComplete: finish,
        });
      }

      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      return () => {
        cancelDrop?.();
        cleanupListeners();
      };
    }

    container.addEventListener('pointerdown', event => {
      const handle = event.target.closest?.('.jxm-drag-handle');
      const item = event.target.closest?.(itemSelector);
      if (!item || item.parentElement !== container) return;
      if (handle) {
        event.preventDefault();
        startPointerDrag(item, event, true);
      } else if (allowCardDrag && event.pointerType === 'mouse' && !event.target.closest('button, input, textarea')) {
        startPointerDrag(item, event, false);
      }
    });

    return { enhanceItems, updateResetState };
  }

  function initSortable() {
    // 4A. alljiexi 9-platform entrance grid (#grid)
    const grid = document.getElementById('grid');
    if (grid && grid.querySelector('a.site[data-platform]')) {
      const section = grid.closest('section');
      const heading = section?.querySelector('h2');
      let resetBtn = null;
      if (heading && !heading.parentElement?.classList.contains('jxm-sort-head')) {
        const bar = document.createElement('div');
        bar.className = 'jxm-sort-head';
        heading.before(bar);
        bar.append(heading);
        resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'jxm-sort-reset';
        resetBtn.hidden = true;
        resetBtn.append(ICONS.reset(), document.createTextNode('恢复默认顺序'));
        bar.append(resetBtn);
      }
      setupSortable(grid, {
        itemSelector: 'li',
        getId: li => li.querySelector('[data-platform]')?.dataset.platform || '',
        getLabel: li => li.querySelector('.site-name')?.textContent?.trim() || '站点',
        storageKey: 'jx-site-order-v1',
        allowCardDrag: true,
        resetButton: resetBtn,
      });
    }

    // 4B. Sub-site history lists (#jxhList / #localHistory)
    const histList = document.getElementById('jxhList') || document.getElementById('localHistory');
    if (histList) {
      const sortable = setupSortable(histList, {
        itemSelector: 'li',
        getId: li => li.querySelector('.jxh-url, a[href]')?.textContent?.trim() || li.querySelector('a[href]')?.href || '',
        getLabel: li => li.querySelector('.jxh-title')?.textContent?.trim() || '历史记录',
        storageKey: null,
        allowCardDrag: false,
        onReorder: order => {
          // Safely reorder existing history array in localStorage without mutating fields.
          try {
            for (let i = 0; i < localStorage.length; i++) {
              const key = localStorage.key(i);
              if (!key || !/hist|history|jxh/i.test(key)) continue;
              const raw = localStorage.getItem(key);
              if (!raw || raw[0] !== '[') continue;
              const arr = JSON.parse(raw);
              if (!Array.isArray(arr) || arr.length < 2 || !arr[0]?.url) continue;
              const urls = new Set(arr.map(x => x.url));
              if (!order.some(u => urls.has(u))) continue;
              const reordered = reorderListByIds(arr, order, x => x.url);
              localStorage.setItem(key, JSON.stringify(reordered));
              break;
            }
          } catch {}
        },
      });
      if (sortable && typeof MutationObserver === 'function') {
        new MutationObserver(() => sortable.enhanceItems()).observe(histList, { childList: true });
      }
    }
  }

  /* ========================================================================
     5. Animate UI — Squish Spring Switches & Centered Icon State Buttons
     ======================================================================== */
  function upgradeSwitches() {
    const checkboxes = document.querySelectorAll('.display-settings input[type="checkbox"], #rememberLinks');
    for (const input of checkboxes) {
      if (input.dataset.jxmSwitch === '1') continue;
      const label = input.closest('label');
      if (!label) continue;
      input.dataset.jxmSwitch = '1';
      label.classList.add('jxm-switch-label');
      input.classList.add('jxm-switch-input');

      const track = document.createElement('span');
      track.className = 'jxm-switch-track';
      track.setAttribute('aria-hidden', 'true');

      const thumb = document.createElement('span');
      thumb.className = 'jxm-switch-thumb';
      const icoOn = document.createElement('span');
      icoOn.className = 'jxm-switch-ico jxm-switch-ico-on';
      icoOn.append(ICONS.check());
      const icoOff = document.createElement('span');
      icoOff.className = 'jxm-switch-ico jxm-switch-ico-off';
      icoOff.append(ICONS.minus());

      thumb.append(icoOn, icoOff);
      track.append(thumb);
      input.after(track);

      const pressOn = () => { track.dataset.pressed = 'true'; };
      const pressOff = () => { delete track.dataset.pressed; };
      label.addEventListener('pointerdown', pressOn, { passive: true });
      window.addEventListener('pointerup', pressOff, { passive: true });
      window.addEventListener('pointercancel', pressOff, { passive: true });
    }
  }

  function enhanceParseButtons() {
    const btn = document.getElementById('goBtn') ||
      document.getElementById('parseBtn') ||
      document.getElementById('btnParse');
    if (!btn || btn.dataset.jxmAction === '1') return;
    btn.dataset.jxmAction = '1';
    btn.classList.add('jxm-btn-enhanced', 'jxm-shimmer-btn');

    let doneTimer = 0;
    let wasBusy = false;

    function createSlot() {
      const slot = document.createElement('span');
      slot.className = 'jxm-btn-ico';
      slot.setAttribute('aria-hidden', 'true');
      slot.append(
        ICONS.spark('jxm-ico-base'),
        ICONS.spinner('jxm-ico-spin'),
        ICONS.check('jxm-ico-alt')
      );
      return slot;
    }

    let syncing = false;
    function syncState() {
      if (syncing) return;
      syncing = true;
      try {
        const isRossi = root?.dataset.skin === 'rossi';
        const usesCoastShutter = isRossi && (Boolean(btn.querySelector('.aperture')) || Boolean(document.querySelector('script[src*="coast.js"]')));
        const existingSlot = btn.querySelector(':scope > .jxm-btn-ico');
        // Never block coast.js's drawShutter() (which checks !parse.querySelector('svg') in rossi skin).
        if (usesCoastShutter) {
          if (existingSlot) existingSlot.remove();
        } else if (!existingSlot) {
          btn.prepend(createSlot());
        }
        if (!btn.querySelector(':scope > .jxm-sheen')) {
          const sheen = document.createElement('i');
          sheen.className = 'jxm-sheen';
          sheen.setAttribute('aria-hidden', 'true');
          btn.append(sheen);
        }
        if (!btn.querySelector(':scope > .jxm-glare')) {
          const glare = document.createElement('i');
          glare.className = 'jxm-glare';
          glare.setAttribute('aria-hidden', 'true');
          btn.append(glare);
        }

        const labelText = (btn.textContent || '').trim();
        const busy = Boolean(btn.disabled && !/冷却|已用完/.test(labelText)) ||
          /正在|解析中|验证中|合并中|稍候/.test(labelText);
        btn.dataset.jxmBusy = busy ? 'true' : 'false';

        if (wasBusy && !busy) {
          const resultEl = document.getElementById('result');
          const failed = resultEl && (resultEl.classList.contains('err') || resultEl.classList.contains('warn'));
          if (!failed && resultEl && !resultEl.hidden) {
            btn.dataset.jxmDone = 'true';
            clearTimeout(doneTimer);
            doneTimer = setTimeout(() => { btn.dataset.jxmDone = 'false'; }, 1500);
          }
        }
        wasBusy = busy;
      } finally {
        syncing = false;
      }
    }

    syncState();
    if (typeof MutationObserver === 'function') {
      new MutationObserver(syncState).observe(btn, {
        attributes: true,
        attributeFilter: ['disabled', 'class'],
        childList: true,
        characterData: true,
        subtree: true,
      });
      new MutationObserver(syncState).observe(root, {
        attributes: true,
        attributeFilter: ['data-skin'],
      });
    }

    // Theme toggle button micro-spin
    const themeBtn = document.getElementById('themeBtn');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        themeBtn.dataset.jxmSpin = 'false';
        void themeBtn.offsetWidth;
        themeBtn.dataset.jxmSpin = 'true';
      });
    }
  }

  /* ========================================================================
     6. React Bits — Character-by-Character Hero Entrance & Low-Speed Ambient
     ======================================================================== */
  function splitTextNodes(node, chars) {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3) {
        const text = child.nodeValue || '';
        if (!text.trim()) continue;
        const frag = document.createDocumentFragment();
        for (const ch of Array.from(text)) {
          if (ch === '\n' || ch === '\r') continue;
          const span = document.createElement('span');
          span.className = 'jxm-char';
          span.setAttribute('aria-hidden', 'true');
          span.textContent = ch;
          chars.push(span);
          frag.append(span);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName.toLowerCase() !== 'svg' && !child.classList.contains('jxm-char')) {
        splitTextNodes(child, chars);
      }
    }
  }

  function animateHeroHeadings() {
    const headings = Array.from(document.querySelectorAll('h1'));
    if (!headings.length) return;

    const prepared = [];
    for (const h1 of headings) {
      if (h1.dataset.jxmSplit === '1') continue;
      const rawText = (h1.textContent || '').replace(/\s+/g, ' ').trim();
      if (!rawText) continue;
      h1.dataset.jxmSplit = '1';
      if (!h1.getAttribute('aria-label')) h1.setAttribute('aria-label', rawText);
      const chars = [];
      splitTextNodes(h1, chars);
      if (chars.length) prepared.push({ h1, chars });
    }

    function playVisible(instant = false) {
      for (const { h1, chars } of prepared) {
        if (h1.offsetParent === null) continue;
        const skip = instant || isReduced();
        chars.forEach((span, idx) => {
          span.style.setProperty('--jxm-char-delay', skip ? '0ms' : `${Math.min(idx, 18) * 28}ms`);
          span.dataset.state = skip ? 'settled' : 'enter';
        });
        if (!skip) {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              for (const span of chars) span.dataset.state = 'settled';
            });
          });
        }
      }
    }

    if (isReduced()) {
      playVisible(true);
      return;
    }

    // Wait briefly for web fonts to avoid layout flash, capped at 320ms.
    let launched = false;
    const go = () => {
      if (launched) return;
      launched = true;
      playVisible(false);
    };
    const fallback = setTimeout(go, 320);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { clearTimeout(fallback); go(); }).catch(go);
    } else {
      go();
    }

    if (typeof MutationObserver === 'function') {
      new MutationObserver(() => {
        requestAnimationFrame(() => playVisible(false));
      }).observe(root, { attributes: true, attributeFilter: ['data-skin'] });
    }
  }

  function mountAmbientBackdrop() {
    if (!document.body || document.querySelector('.jxm-ambient')) return;
    const bg = document.createElement('div');
    bg.className = 'jxm-ambient';
    bg.setAttribute('aria-hidden', 'true');
    const orbA = document.createElement('span');
    orbA.className = 'jxm-orb jxm-orb-a';
    const orbB = document.createElement('span');
    orbB.className = 'jxm-orb jxm-orb-b';
    bg.append(orbA, orbB);
    document.body.prepend(bg);

    const syncVisibility = () => {
      bg.dataset.paused = document.hidden ? 'true' : 'false';
    };
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
  }

  /* ========================================================================
     7. Magic UI — Copy / Paste Micro-Interactions & Card Spotlight Tracking
     ======================================================================== */
  function attachMorphButton(btn, kind) {
    if (!btn || btn.dataset.jxmMorph === '1') return;
    btn.dataset.jxmMorph = '1';
    btn.classList.add('jxm-btn-enhanced');

    // Only prepend our centered icon slot if the button doesn't already have its own SVG.
    if (!btn.querySelector('svg')) {
      const slot = document.createElement('span');
      slot.className = 'jxm-btn-ico';
      slot.setAttribute('aria-hidden', 'true');
      slot.append(
        (kind === 'paste' ? ICONS.paste : ICONS.copy)('jxm-ico-base'),
        ICONS.check('jxm-ico-alt')
      );
      btn.prepend(slot);
    }

    let timer = 0;
    btn.addEventListener('click', () => {
      btn.dataset.jxmDone = 'true';
      clearTimeout(timer);
      timer = setTimeout(() => { btn.dataset.jxmDone = 'false'; }, 1700);
    });
  }

  function initMagicUI() {
    // 7A. Copy & Paste buttons (static + dynamically rendered history / results)
    function scanButtons(scope = document) {
      for (const btn of scope.querySelectorAll('#btnCopy, #copyVLink, button[data-act="copy"]')) {
        attachMorphButton(btn, 'copy');
      }
      for (const btn of scope.querySelectorAll('#pasteBtn, #btnPaste')) {
        attachMorphButton(btn, 'paste');
      }
      for (const btn of scope.querySelectorAll('#clearBtn, #btnClear, #coastClear, #dlBtn, #saveBtn, #btnDownload, #dlVideoBtn, #dlAllBtn, #dlHdBtn, #coverBtn, #musicBtn, #merge1080Btn, #mergeHistoryBtn, #prev, #next')) {
        btn.classList.add('jxm-btn-enhanced');
      }
    }
    scanButtons(document);

    if (typeof MutationObserver === 'function' && document.body) {
      new MutationObserver(mutations => {
        for (const m of mutations) {
          for (const node of m.addedNodes) {
            if (node.nodeType !== 1) continue;
            if (node.matches?.('button[data-act="copy"]')) attachMorphButton(node, 'copy');
            else if (node.querySelectorAll) scanButtons(node);
          }
        }
      }).observe(document.body, { childList: true, subtree: true });
    }

    // 7B. Subtle radial spotlight tracking on cards (desktop fine pointer only)
    if (isFinePointer() && !isReduced()) {
      const cards = document.querySelectorAll('.work-card, .work, .card, #grid .site, .story-page');
      for (const card of cards) {
        card.classList.add('jxm-spot');
        card.addEventListener('pointermove', event => {
          const rect = card.getBoundingClientRect();
          card.style.setProperty('--jxm-mx', `${(event.clientX - rect.left).toFixed(1)}px`);
          card.style.setProperty('--jxm-my', `${(event.clientY - rect.top).toFixed(1)}px`);
        }, { passive: true });
      }
    }
  }

  /* ========================================================================
     Public API & Boot
     ======================================================================== */
  const api = {
    version: '1.0.0',
    bezier,
    CURVE_POINTS,
    CURVES,
    CSS_CURVES,
    tween,
    parseNumberParts,
    reorderListByIds,
    captureRects,
    playFlip,
    createNumberRoller,
    enhanceVideoSaveDialog,
  };

  if (typeof globalThis !== 'undefined') {
    globalThis.JxMotion = api;
  }

  function boot() {
    if (!root || !document.body) return;
    mountAmbientBackdrop();
    initLiquidGlass();
    initMotionLayout();
    initNumberFlow();
    watchVideoSaveDialogs();
    initSortable();
    upgradeSwitches();
    enhanceParseButtons();
    animateHeroHeadings();
    initMagicUI();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
      boot();
    }
  }
})();
