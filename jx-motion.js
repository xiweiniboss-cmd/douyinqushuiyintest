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
    globe: cls => makeIcon([
      ['circle', { cx: '12', cy: '12', r: '9.5' }],
      ['path', { d: 'M2.5 12h19' }],
      ['path', { d: 'M12 2.5a14.5 14.5 0 0 1 0 19a14.5 14.5 0 0 1 0-19Z' }],
    ], cls),
  };

  let currentLang = 'zh';
  const langListeners = new Set();
  function onLangChange(fn) {
    langListeners.add(fn);
    return () => langListeners.delete(fn);
  }
  function uiText(zh, en) {
    return currentLang === 'en' ? en : zh;
  }

  /* ========================================================================
     1. Apple Liquid Glass — Lightweight rAF Specular Tracking & Unified Scanner
     Zero SVG feDisplacementMap filters, zero injected child nodes inside buttons,
     cached bounding rects on pointerenter, and 1x/frame rAF throttling.
     ======================================================================== */
  const LIQUID_BUTTON_SELECTOR = [
    '.coast-nav button[id]',
    '#coastHelp', '#coastClear', '#clearBtn', '#btnClear',
    '#pasteBtn', '#btnPaste',
    '#parseBtn', '#btnParse', '#goBtn',
    '#dlBtn', '#saveBtn', '#btnSave', '#btnDownload', '#dlVideoBtn', '#dlAllBtn',
    '#dlHdBtn', '#coverBtn', '#musicBtn', '#merge1080Btn', '#mergeHistoryBtn',
    '#srvToggle', '#dlPause', '#dlCancel',
    '#btnCopy', '#copyVLink', '#checkSizeBtn', '#openVLink',
    '#sheetConfirm', '#sheetCancel', '#lbSave', '#lbClose', '#dlAll',
    '#btnOpenIosGuide', '#btnClearHistory', '#prev', '#next', '#retryVerification', '#clearHistory',
    '#jxhClear', '.jxh-acts button', '.jxh-acts a',
    '#rightsComplaint', 'footer summary', '#openFeedback', '#jxStory button.story-arrow',
    '#jx-video-save button', '.cl-prompt-cta', '#clChatSendBtn',
    '#clImgBtn', '#clAttachLinkBtn', '#clChatCloseBtn', '#cl-motion-return',
    '.btn.ghost', '.btn-ghost', '.btn-primary', '.btn.primary', 'a.btn.dl', 'button.dl',
    'dialog form[method="dialog"] .btn', '.theme-btn', '.jx-quota',
  ].join(', ');

  const WIDE_CTA_SELECTOR = '#parseBtn, #btnParse, #goBtn, #dlBtn, #saveBtn, #btnSave, #btnDownload, #dlVideoBtn, #dlAllBtn, #merge1080Btn, #jx-video-save button';
  const SKIP_MUTATION_TAGS = new Set([
    'SPAN', 'I', 'B', 'EM', 'STRONG', 'SMALL', 'BR', 'HR', 'IMG',
    'SVG', 'PATH', 'CIRCLE', 'RECT', 'LINE', 'POLYLINE', 'POLYGON',
    'CANVAS', 'VIDEO', 'AUDIO', 'SOURCE', 'P', 'TIME', 'CODE',
  ]);

  function attachLiquidButton(el) {
    if (!el || el.dataset.jxmLg === '1') return;
    el.dataset.jxmLg = '1';
    el.classList.add('jxm-lg-btn');
    if (!isFinePointer() || isReduced() || el.matches('.jx-quota')) return;

    const isWide = el.matches(WIDE_CTA_SELECTOR);
    let cachedRect = null;
    let rafId = 0;
    let lastX = 0;
    let lastY = 0;

    el.addEventListener('pointerenter', () => {
      if (el.disabled) return;
      cachedRect = el.getBoundingClientRect();
    }, { passive: true });

    el.addEventListener('pointermove', event => {
      if (el.disabled) return;
      if (!cachedRect) cachedRect = el.getBoundingClientRect();
      if (!cachedRect.width || !cachedRect.height) return;
      lastX = event.clientX - cachedRect.left;
      lastY = event.clientY - cachedRect.top;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (!cachedRect || el.disabled) return;
        if (isWide) {
          el.style.setProperty('--jxm-mx', `${lastX.toFixed(0)}px`);
          el.style.setProperty('--jxm-my', `${lastY.toFixed(0)}px`);
        } else {
          const dx = ((lastX / cachedRect.width) - 0.5) * 3.5;
          const dy = ((lastY / cachedRect.height) - 0.5) * 2.5;
          el.style.setProperty('--jxm-lx', `${dx.toFixed(2)}px`);
          el.style.setProperty('--jxm-ly', `${dy.toFixed(2)}px`);
        }
      });
    }, { passive: true });

    el.addEventListener('pointerleave', () => {
      cachedRect = null;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (!isWide) {
        el.style.setProperty('--jxm-lx', '0px');
        el.style.setProperty('--jxm-ly', '0px');
      }
    }, { passive: true });
  }

  const dynamicScanners = [];
  function registerDynamicScanner(fn) {
    dynamicScanners.push(fn);
  }

  function startDynamicObserver() {
    if (!document.body || typeof MutationObserver !== 'function') return;
    const pending = new Set();
    let flushRaf = 0;

    function flush() {
      flushRaf = 0;
      if (!pending.size) return;
      const nodes = Array.from(pending);
      pending.clear();
      for (const node of nodes) {
        if (!node.isConnected) continue;
        for (const fn of dynamicScanners) fn(node);
      }
    }

    new MutationObserver(mutations => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (SKIP_MUTATION_TAGS.has(node.tagName)) continue;
          pending.add(node);
        }
      }
      if (pending.size && !flushRaf) {
        flushRaf = requestAnimationFrame(flush);
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  function initLiquidGlass() {
    if (!root || !document.body) return;
    const scanGlass = (scope = document) => {
      if (scope.matches?.(LIQUID_BUTTON_SELECTOR)) attachLiquidButton(scope);
      if (scope.querySelectorAll) {
        for (const btn of scope.querySelectorAll(LIQUID_BUTTON_SELECTOR)) {
          attachLiquidButton(btn);
        }
      }
    };
    scanGlass(document);
    registerDynamicScanner(scanGlass);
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
        attributeFilter: ['data-skin', 'data-lang'],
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
    phase.textContent = uiText('准备传输', 'Preparing transfer');
    const sub = document.createElement('div');
    sub.className = 'jxm-ring-sub';
    sub.textContent = uiText('校验媒体流与完整性', 'Verifying media stream integrity');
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
      const rawTitle = (titleEl?.textContent || '').trim();
      const activeTitle = rawTitle ? (currentLang === 'en' ? translateText(rawTitle) : rawTitle) : uiText('正在接收视频', 'Receiving video');
      if (!hasVal) {
        box.dataset.indeterminate = 'true';
        box.dataset.complete = 'false';
        fgCircle.style.strokeDasharray = `${(circumference * 0.28).toFixed(2)} ${circumference.toFixed(2)}`;
        bgCircle.style.strokeDasharray = `${circumference.toFixed(2)} ${circumference.toFixed(2)}`;
        roller.setValue('···', false);
        phase.textContent = activeTitle;
        sub.textContent = uiText('流式缓冲中', 'Streaming buffer…');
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
        phase.textContent = uiText('下载校验完成', 'Download verified');
        sub.textContent = uiText('可直接保存或分享到相册', 'Ready to save or share to Photos');
      } else {
        phase.textContent = activeTitle;
        sub.textContent = uiText('实时分段校验中', 'Verifying chunks live…');
      }
    }

    syncProgress();
    onLangChange(syncProgress);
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
        announce(uiText('已恢复默认排序', 'Restored default order'));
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

    function syncHandleLabels() {
      for (const item of getItems()) {
        const handle = item.querySelector(':scope > .jxm-drag-handle');
        if (!handle) continue;
        handle.title = uiText(
          '拖动调整顺序（聚焦后按空格可用方向键排序）',
          'Drag to reorder (press Space + Arrow keys with keyboard)'
        );
        handle.setAttribute(
          'aria-label',
          uiText(`拖动调整 ${getLabel(item)} 顺序`, `Reorder ${getLabel(item)}`)
        );
      }
    }

    function enhanceItems() {
      const items = getItems();
      for (const item of items) {
        item.classList.add('jxm-sort-item');
        if (item.querySelector(':scope > .jxm-drag-handle')) continue;
        const handle = document.createElement('button');
        handle.type = 'button';
        handle.className = 'jxm-drag-handle';
        handle.title = uiText(
          '拖动调整顺序（聚焦后按空格可用方向键排序）',
          'Drag to reorder (press Space + Arrow keys with keyboard)'
        );
        handle.setAttribute(
          'aria-label',
          uiText(`拖动调整 ${getLabel(item)} 顺序`, `Reorder ${getLabel(item)}`)
        );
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
              const pos = getItems().indexOf(item) + 1;
              announce(uiText(
                `已将 ${getLabel(item)} 放到第 ${pos} 位`,
                `Placed ${getLabel(item)} at position ${pos}`
              ));
            } else {
              for (const other of getItems()) delete other.dataset.kbdGrabbed;
              item.dataset.kbdGrabbed = 'true';
              announce(uiText(
                `已抓起 ${getLabel(item)}，按方向键移动，按空格放下`,
                `Picked up ${getLabel(item)}. Use arrow keys to move, Space to drop`
              ));
            }
            return;
          }
          if (event.key === 'Escape' && grabbed) {
            delete item.dataset.kbdGrabbed;
            announce(uiText('已取消排序', 'Reordering canceled'));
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
          announce(uiText(
            `${getLabel(item)} 移至第 ${nextIdx + 1} 位`,
            `Moved ${getLabel(item)} to position ${nextIdx + 1}`
          ));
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
    onLangChange(syncHandleLabels);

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
        const resetLabel = document.createTextNode(uiText('恢复默认顺序', 'Reset order'));
        resetBtn.append(ICONS.reset(), resetLabel);
        onLangChange(() => {
          resetLabel.nodeValue = uiText('恢复默认顺序', 'Reset order');
        });
        bar.append(resetBtn);
      }
      setupSortable(grid, {
        itemSelector: 'li',
        getId: li => li.querySelector('[data-platform]')?.dataset.platform || '',
        getLabel: li => li.querySelector('.site-name')?.textContent?.trim() || uiText('站点', 'Site'),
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
        getLabel: li => li.querySelector('.jxh-title')?.textContent?.trim() || uiText('历史记录', 'History item'),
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

    const hasCoastScript = Boolean(document.querySelector('script[src*="coast.js"]'));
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

    function collectVisibleText(parent) {
      let out = '';
      for (const node of parent.childNodes) {
        if (node.nodeType === 3) {
          out += node.nodeValue || '';
        } else if (node.nodeType === 1) {
          if (node.hidden || node.classList.contains('jxm-btn-ico')) continue;
          if (getComputedStyle(node).display === 'none') continue;
          out += collectVisibleText(node);
        }
      }
      return out;
    }

    let scheduled = false;
    let syncing = false;
    function syncState() {
      if (syncing) return;
      syncing = true;
      try {
        const isRossi = root?.dataset.skin === 'rossi';
        const hasStaticShutter = Boolean(btn.querySelector('.shutter'));
        const usesCoastShutter = isRossi && (hasStaticShutter || hasCoastScript || Boolean(btn.querySelector('.aperture')));
        const existingSlot = btn.querySelector(':scope > .jxm-btn-ico');

        // Never block coast.js's drawShutter() or double up with static .shutter SVGs.
        if (usesCoastShutter) {
          if (existingSlot) existingSlot.remove();
        } else if (!existingSlot && !btn.querySelector('.spinner')) {
          btn.prepend(createSlot());
        }

        // Only call getComputedStyle when nested `.shutter > .busy` spans exist (Xiaohongshu).
        const labelText = (hasStaticShutter ? collectVisibleText(btn) : (btn.textContent || '')).trim();
        const busy = /正在|解析中|验证中|合并中|稍候|parsing|verifying|merging|loading|preparing|fetching/i.test(labelText);
        const nextBusy = busy ? 'true' : 'false';
        if (btn.dataset.jxmBusy !== nextBusy) {
          btn.dataset.jxmBusy = nextBusy;
        }

        if (wasBusy && !busy) {
          const resultEl = document.getElementById('result') || document.getElementById('resultBox');
          const failed = resultEl && (resultEl.classList.contains('err') || resultEl.classList.contains('warn') || resultEl.classList.contains('hidden'));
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

    function scheduleSync() {
      if (scheduled || syncing) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        syncState();
      });
    }

    syncState();
    if (typeof MutationObserver === 'function') {
      new MutationObserver(scheduleSync).observe(btn, {
        attributes: true,
        attributeFilter: ['disabled'],
        childList: true,
      });
      new MutationObserver(scheduleSync).observe(root, {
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
     6. React Bits — Character/Word Hero Entrance & Static Ambient
     ======================================================================== */
  function getHeadingText(el) {
    let out = '';
    for (const child of el.childNodes) {
      if (child.nodeType === 3) out += child.nodeValue || '';
      else if (child.nodeType === 1) {
        if (child.tagName === 'BR') out += ' ';
        else if (child.tagName !== 'SVG') out += getHeadingText(child);
      }
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  function splitTextNodes(node, items, mode = 'char') {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3) {
        const text = child.nodeValue || '';
        if (!text.trim()) continue;
        const frag = document.createDocumentFragment();
        if (mode === 'word') {
          const tokens = text.replace(/[\r\n]+/g, ' ').split(/(\s+)/);
          for (const tok of tokens) {
            if (!tok) continue;
            if (/^\s+$/.test(tok)) {
              frag.append(document.createTextNode(' '));
            } else {
              const span = document.createElement('span');
              span.className = 'jxm-char';
              span.setAttribute('aria-hidden', 'true');
              span.textContent = tok;
              items.push(span);
              frag.append(span);
            }
          }
        } else {
          for (const ch of Array.from(text)) {
            if (ch === '\n' || ch === '\r') continue;
            const span = document.createElement('span');
            span.className = 'jxm-char';
            span.setAttribute('aria-hidden', 'true');
            span.textContent = ch;
            items.push(span);
            frag.append(span);
          }
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName === 'BR') {
        if (mode === 'word') {
          const next = child.nextSibling;
          if (!next || next.nodeType !== 3 || !/^\s/.test(next.nodeValue || '')) {
            child.after(document.createTextNode(' '));
          }
        }
      } else if (child.nodeType === 1 && child.tagName.toLowerCase() !== 'svg' && !child.classList.contains('jxm-char')) {
        splitTextNodes(child, items, mode);
      }
    }
  }

  const heroHeadingEntries = [];
  function playHeroHeadings(instant = false) {
    for (const entry of heroHeadingEntries) {
      if (entry.h1.offsetParent === null) continue;
      const skip = instant || isReduced();
      const stepMs = currentLang === 'en' ? 42 : 26;
      entry.chars.forEach((span, idx) => {
        span.style.setProperty('--jxm-char-delay', skip ? '0ms' : `${Math.min(idx, 18) * stepMs}ms`);
        span.dataset.state = skip ? 'settled' : 'enter';
      });
      if (!skip) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            for (const span of entry.chars) span.dataset.state = 'settled';
          });
        });
      }
    }
  }

  function rebuildHeroHeadings(lang, animate = true) {
    if (!heroHeadingEntries.length) return;
    const mode = lang === 'en' ? 'word' : 'char';
    for (const entry of heroHeadingEntries) {
      const fresh = entry.template.cloneNode(true);
      if (lang === 'en') {
        translateNodeTextOnly(fresh);
      }
      const cleanLabel = getHeadingText(fresh);
      if (cleanLabel) entry.h1.setAttribute('aria-label', cleanLabel);
      const chars = [];
      splitTextNodes(fresh, chars, mode);
      entry.h1.replaceChildren(...Array.from(fresh.childNodes));
      entry.chars = chars;
    }
    playHeroHeadings(!animate);
  }

  function animateHeroHeadings() {
    const headings = Array.from(document.querySelectorAll('h1'));
    if (!headings.length) return;

    for (const h1 of headings) {
      if (h1.dataset.jxmSplit === '1') continue;
      const rawText = getHeadingText(h1);
      if (!rawText) continue;
      const template = h1.cloneNode(true);
      h1.dataset.jxmSplit = '1';
      if (!h1.getAttribute('aria-label')) h1.setAttribute('aria-label', rawText);
      const mode = currentLang === 'en' ? 'word' : 'char';
      if (currentLang === 'en') {
        translateNodeTextOnly(h1);
        const enLabel = getHeadingText(h1);
        if (enLabel) h1.setAttribute('aria-label', enLabel);
      }
      const chars = [];
      splitTextNodes(h1, chars, mode);
      if (chars.length) heroHeadingEntries.push({ h1, template, chars });
    }

    if (isReduced()) {
      playHeroHeadings(true);
      return;
    }

    // Wait briefly for web fonts to avoid layout flash, capped at 320ms.
    let launched = false;
    const go = () => {
      if (launched) return;
      launched = true;
      playHeroHeadings(false);
    };
    const fallback = setTimeout(go, 320);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { clearTimeout(fallback); go(); }).catch(go);
    } else {
      go();
    }

    if (typeof MutationObserver === 'function') {
      new MutationObserver(() => {
        requestAnimationFrame(() => playHeroHeadings(false));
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
  }

  /* ========================================================================
     7. Magic UI — Copy / Paste Micro-Interactions (Zero Card Pointer Jank)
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
      if (scope.matches?.('button[data-act="copy"]')) attachMorphButton(scope, 'copy');
      if (!scope.querySelectorAll) return;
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
    registerDynamicScanner(scanButtons);
  }

  /* ========================================================================
     9. Bilingual i18n Engine (中文 / EN) & Liquid Glass Segmented Switcher
     Zero-overhead when in Chinese; lossless WeakMap restoration on switchback.
     ======================================================================== */
  const LANG_STORAGE_KEY = 'jx-lang-v1';
  const I18N_ATTRS = ['placeholder', 'data-placeholder', 'data-coast-placeholder', 'title', 'aria-label', 'alt'];
  const I18N_SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'CODE', 'PRE', 'KBD', 'SAMP',
  ]);
  const I18N_COUNTER_IDS = new Set([
    'quotaCount', 'quotaLeft', 'jxhCount', 'parseCount',
    'srvPing', 'srvLat', 'srvPing2', 'srvLat2', 'srvRun', 'srvQueue',
  ]);

  const ZH_TO_EN = Object.freeze({
    // Page titles & brand headers
    '解析总入口 · 粘贴链接自动识别平台': 'All-in-One Parser · Auto-Detect Links',
    '抖音无水印解析下载': 'Douyin No-Watermark Downloader',
    '快手无水印解析下载': 'Kuaishou No-Watermark Downloader',
    '小红书无水印解析': 'Xiaohongshu No-Watermark Parser',
    'B站无水印解析下载': 'Bilibili Video Downloader',
    'YouTube 无水印解析下载': 'YouTube Video Downloader',
    'TikTok 无水印解析': 'TikTok No-Watermark Downloader',
    'ins解析下载': 'Instagram Media Downloader',
    'Threads解析下载': 'Threads Media Downloader',
    '保存 Threads': 'Save Threads',
    '帖子、图片和视频': 'Posts, photos & videos',
    '粘贴公开帖子或视频链接，预览并下载视频或图片。': 'Paste a public Threads post or video link to preview and download videos or photos.',
    '在 Threads 里点分享，选复制链接': 'Tap Share → Copy Link in Threads',
    '粘贴Threads链接或分享文字…': 'Paste a Threads link or share text…',
    '粘贴 Threads 分享链接（threads.com / threads.net），或整段分享文字': 'Paste a Threads link (threads.com / threads.net) or full share text',
    '把 App 里复制的分享文字整段粘进来，不用挑链接。抖音、快手、小红书、B站和 YouTube 可在这里解析。微博、TikTok、Instagram、X 和 Threads 会带着链接打开对应的解析站。': 'Paste the full share text straight from any app — no need to isolate the URL. Douyin, Kuaishou, Xiaohongshu, Bilibili & YouTube parse right here; Weibo, TikTok, Instagram, X & Threads open their dedicated parser prefilled.',
    '微博无水印解析下载': 'Weibo Media Downloader',
    'X 视频解析下载': 'X Video Downloader',

    '解析总入口': 'Link Hub',
    '全平台': 'All Platforms',
    '链接解析': 'Link Parser',
    '无水印下载': 'No-Watermark',
    '无水印解析': 'No-Watermark',
    '视频解析': 'Video Parser',
    '图文解析': 'Media Parser',
    '抖音': 'Douyin',
    '抖音解析': 'Douyin Parser',
    '抖音视频': 'Douyin videos',
    '快手': 'Kuaishou',
    '快手解析': 'Kuaishou Parser',
    '快手视频': 'Kuaishou videos',
    '小红书': 'Xiaohongshu',
    '小红书解析': 'Xiaohongshu',
    'B站': 'Bilibili',
    'B站解析': 'Bilibili Parser',
    'B站视频': 'Bilibili videos',
    'YouTube 解析': 'YouTube Parser',
    'YouTube 视频': 'YouTube videos',
    'TikTok 解析': 'TikTok Parser',
    'TikTok 视频': 'TikTok videos',
    '微博': 'Weibo',
    '微博解析': 'Weibo Parser',
    '微博图片': 'Weibo media',
    'X 视频解析': 'X Parser',
    '原图和视频，存进相册': 'Originals & videos straight to Photos',
    '无水印 · 原画质': 'Watermark-Free · Original Quality',
    '无需登录，直接解析': 'No login · Instant parse',
    '无需登录，服务器直接抓取笔记页面': 'No login · Direct note extraction',
    '推文视频下载': 'Tweet video downloads',

    // Hero headings
    '一个框，': 'One box,',
    '解析所有平台': 'every platform',
    '保存无水印的': 'Save watermark-free',
    '把小红书笔记里的原图': 'Save Xiaohongshu originals',
    '无水印存下来': 'without watermarks',
    '保存 Instagram': 'Save Instagram',
    '视频和图片': 'videos & photos',
    '保存 X 视频': 'Save X videos',

    // Rossi feature tags (.coast-sub)
    '自动识别': 'Auto-Detect',
    '分享链接': 'Share Links',
    '独立站点': 'Dedicated Sites',
    '高清图集': 'HD Galleries',
    '作品视频': 'Videos',
    '作品图集': 'Galleries',
    '历史记录': 'History',
    '视频下载': 'Video Save',
    '复制地址': 'Copy URL',
    '高清原图': 'HD Originals',
    '无水印视频': 'No-Watermark',
    '无需登录': 'No Login',
    'BV 号': 'BV IDs',
    '清晰度': 'Quality Picker',
    '音画合并': 'Audio Merge',
    '多图预览': 'Multi-Photo',
    '逐项下载': 'Item Save',
    '超清原图': 'Ultra-HD Photos',
    '实况照片': 'Live Photos',
    '推文链接': 'Tweet Links',
    '保存相册': 'Save to Photos',

    // Header navigation & toolbar buttons
    '快捷操作': 'Quick actions',
    '历史解析': 'History',
    '历史': 'History',
    '站点': 'Sites',
    '切换皮肤': 'Themes',
    '换肤': 'Themes',
    '切换显示皮肤': 'Switch theme',
    '在线对话': 'Support',
    '对话': 'Chat',
    '相册指南': 'Photos Guide',
    '指南': 'Guide',
    '如何复制链接': 'How to copy link',
    '粘贴': 'Paste',
    '清空': 'Clear',
    '开始解析': 'Parse Link',
    '解析': 'Parse',
    '正在解析': 'Parsing',
    '正在解析…': 'Parsing…',
    '正在解析，请稍候…': 'Parsing, please wait…',
    '解析中…': 'Parsing…',
    '重新验证': 'Retry check',
    '再解析': 'Re-parse',
    '重新解析': 'Re-parse',

    // Input labels & placeholders
    '分享文字或链接': 'Share text or link',
    '作品分享链接': 'Post share link',
    '笔记分享链接': 'Note share link',
    '微博分享链接': 'Weibo share link',
    '粘贴抖音分享链接，或整段分享文字': 'Paste a Douyin link or full share message',
    '粘贴快手分享链接，或整段分享文字': 'Paste a Kuaishou link or full share message',
    '粘贴小红书分享链接，或整段分享文字': 'Paste a Xiaohongshu link or full share message',
    '粘贴 B站分享链接，或整段分享文字': 'Paste a Bilibili link or full share message',
    '粘贴 YouTube 分享链接，或整段分享文字': 'Paste a YouTube link or full share message',
    '粘贴 TikTok 分享链接，或整段分享文字': 'Paste a TikTok link or full share message',
    '粘贴 Instagram 分享链接，或整段分享文字': 'Paste an Instagram link or full share message',
    '粘贴微博分享链接，或整段分享文字': 'Paste a Weibo link or full share message',
    '粘贴 X 分享链接，或整段分享文字': 'Paste an X (Twitter) link or full share message',
    '粘贴作品链接或分享文字…': 'Paste a link or share text…',
    '粘贴抖音链接或分享文字…': 'Paste a Douyin link or share text…',
    '粘贴快手链接或分享文字…': 'Paste a Kuaishou link or share text…',
    '粘贴B站链接或分享文字…': 'Paste a Bilibili link or share text…',
    '粘贴YouTube链接或分享文字…': 'Paste a YouTube link or share text…',
    '粘贴TikTok链接或分享文字…': 'Paste a TikTok link or share text…',
    '粘贴Instagram链接或分享文字…': 'Paste an Instagram link or share text…',
    '粘贴微博链接或分享文字…': 'Paste a Weibo link or share text…',
    '粘贴X链接或分享文字…': 'Paste an X link or share text…',
    '粘贴笔记链接或分享文字…': 'Paste a note link or share text…',

    // Copy-link guides & workspace instructions
    '把 App 里复制的分享文字整段粘进来，不用挑链接。抖音、快手、小红书、B站和 YouTube 可在这里解析。微博、TikTok、Instagram 和 X 会带着链接打开对应的解析站。': 'Paste the full share text straight from any app — no need to isolate the URL. Douyin, Kuaishou, Xiaohongshu, Bilibili & YouTube parse right here; Weibo, TikTok, Instagram & X open their dedicated parser prefilled.',
    '复制抖音里的分享链接，粘到下面。公开的视频和图集都会去掉水印，再存到这台设备。': 'Copy a Douyin share link and paste it below. Public videos and photo posts are saved watermark-free to your device.',
    '复制快手里的分享链接，粘到下面。公开的视频和图集都会去掉水印，再存到这台设备。': 'Copy a Kuaishou share link and paste it below. Public videos and galleries are saved watermark-free to your device.',
    '在笔记右上角点「··· → 复制链接」，粘到下面。图片是无损原图，视频本身就没有水印。': 'Tap "··· → Copy Link" on a Xiaohongshu note and paste below. Photos are lossless originals and videos are watermark-free.',
    '复制哔哩哔哩里的分享链接，粘到下面。公开的视频会去掉水印，可以选清晰度，也可以只存音频，再存到这台设备。': 'Copy a Bilibili share link and paste below. Choose video quality or audio-only and save straight to your device.',
    '复制 YouTube 里的分享链接，粘到下面。公开视频可以选清晰度，也能只下音频，再存到这台设备。': 'Copy a YouTube share link and paste below. Pick your resolution or audio-only and save to your device.',
    '复制 TikTok 里的分享链接，粘到下面。公开的视频、图集、封面和音乐都会去掉水印，再存到这台设备。': 'Copy a TikTok share link and paste below. Public videos, photo slideshows, covers, and audio save watermark-free.',
    '粘贴公开帖子或 Reels 链接，预览并下载视频或图片。': 'Paste a public Instagram post or Reels link to preview and save videos or photos.',
    '在微博里点「分享」，再点「复制链接」，把整段文字粘到下面。图片默认无水印，也可以保存超清原图、视频和实况。': 'Tap Share → Copy Link in Weibo and paste below. Save watermark-free photos, ultra-HD originals, videos, and Live Photos.',
    '粘贴公开推文链接，预览视频并保存到相册或文件。': 'Paste a public X (Twitter) link to preview videos and save to Photos or Files.',
    '在抖音 App 点「分享」，再点「复制链接」，把整段文字粘到这里': 'In Douyin, tap Share → Copy Link, then paste the entire text here.',
    '在快手 App 点「分享」，再点「复制链接」，把整段文字粘到这里': 'In Kuaishou, tap Share → Copy Link, then paste the entire text here.',
    '在哔哩哔哩 App 点「分享」，再点「复制链接」，把整段文字粘到这里。b23.tv、bili2233.cn 等短链也可以': 'In Bilibili, tap Share → Copy Link and paste here. Short links like b23.tv and bili2233.cn also work.',
    '在 YouTube App 点「分享」，再点「复制链接」，把链接粘到这里。youtu.be 短链也可以': 'In YouTube, tap Share → Copy Link and paste here. Short youtu.be links also work.',
    '在 TikTok App 点「分享」，再点「Copy link」或「复制链接」，把整段文字粘到这里': 'In TikTok, tap Share → Copy link, then paste the full text here.',
    '在微博 App 点「分享」，再点「复制链接」，把整段文字粘到这里': 'In Weibo, tap Share → Copy Link, then paste the full text here.',
    '打开作品，点击分享按钮，选择「复制链接」，再回到这里粘贴。也可以直接复制浏览器地址栏中的链接。': 'Open the post, tap Share → Copy Link, then paste here — or copy the URL directly from your browser.',
    '打开小红书笔记，点右上角的分享按钮，选择「复制链接」，再回到这里粘贴。整段分享文字也可以直接粘贴。': 'Open the Xiaohongshu note, tap Share → Copy Link in the top-right, and paste the link or full share text here.',
    '支持 v.kuaishou.com / v.kuaishou.cn 短链。只解析公开作品，请勿用于侵权': 'Supports v.kuaishou.com / v.kuaishou.cn short links. Public posts only — please respect copyright.',
    '只解析公开作品，请勿用于侵权': 'Public posts only — please respect copyright.',
    '只解析公开视频，请勿用于侵权': 'Public videos only — please respect copyright.',
    '免费，无需登录 · 平日每天 20 次，间隔 60 秒': 'Free · No login · 20 parses/day (60s cooldown)',
    '需要开启 JavaScript 才能自动识别。也可以直接点上面的站点卡片。': 'Enable JavaScript for auto-detection, or select a platform card above directly.',

    // Counters & quota notes
    '本站已解析': 'Parsed',
    '本站今日剩余成功解析': 'Daily quota left:',
    '今日剩余': 'Left today:',
    '次': '',
    '圣诞活动期间，全站不限次。': 'Unlimited parses during the holiday event.',
    '（此前解析结算未确认，次数仅为快照）': '(Previous parse pending confirmation — count is a snapshot)',
    '（额度可能未同步）': '(Quota may not be synced yet)',

    // Preview placeholders & alljiexi site grid
    '作品预览': 'Media preview',
    '解析后在这里预览': 'Preview appears here after parsing',
    '粘贴链接后在这里预览': 'Preview appears here after pasting a link',
    '全部站点': 'All Platforms',
    '全部解析站': 'All Parsers',
    '视频、图集去水印': 'No-watermark videos & photos',
    '笔记图片、视频、实况': 'Note photos, videos & Live Photos',
    '视频、Shorts 下载': 'Videos & Shorts downloader',
    '图片、实况、视频': 'Photos, Live Photos & videos',
    '帖子、Reels 和图片': 'Posts, Reels & photos',
    '无水印': 'No watermark',
    '说明': 'Notes',
    '使用说明': 'About',
    '识别只在你的浏览器里完成，点击「开始解析」后，本站解析的作品链接会发送给 RedFox。': 'Platform detection runs locally in your browser. Clicking "Parse Link" sends the URL to RedFox.',
    '跳转到独立解析站时，链接会通过网址的': 'When jumping to a dedicated parser, your link is passed via the URL\'s ',
    '部分带过去，在目标站预填。': ' fragment and prefilled automatically.',
    '只支持公开内容。私密、仅好友可见、已删除的作品解析不出来。': 'Public content only. Private, friends-only, or deleted posts cannot be parsed.',
    '直链有时效，解析完尽快下载': 'Direct links expire quickly — download soon after parsing.',
    '下载需要开 VPN，直链走境外': 'A VPN may be required depending on your region.',
    '图片默认下载无水印版；也提供超清原图（作者若开了水印，原图可能带昵称水印）。': 'Photos default to watermark-free; Ultra-HD originals are also available (may include author watermark if enabled).',
    '实况照片会额外提供动态视频（如有）。': 'Live Photos also include their motion video clip when available.',
    '实况照片会额外提供动态视频（如有）': 'Live Photos also include their motion video clip when available.',
    '解析时仅将作品链接提交给 RedFox。': 'Only the post link is sent to RedFox during parsing.',
    '解析时仅向 FxTwitter 提交推文编号。': 'Only the tweet ID is sent to FxTwitter during parsing.',
    '用于防滥用的计数使用 IP 摘要。若启用解析日志，本站会记录去除跟踪参数的作品链接、IP 和解析结果，保留 30 天。': 'Abuse-prevention counters use hashed IPs. If enabled, cleaned links, IPs, and parse outcomes are kept for 30 days.',

    // 3-step guide
    '使用步骤': 'How it works',
    '复制链接': 'Copy link',
    '粘贴解析': 'Paste & parse',
    '保存作品': 'Save media',
    '保存图片': 'Save photos',
    '保存视频': 'Save video',
    '在抖音里点分享，选复制链接': 'Tap Share → Copy Link in Douyin',
    '在快手里点分享，选复制链接': 'Tap Share → Copy Link in Kuaishou',
    '在哔哩哔哩里点分享，选复制链接': 'Tap Share → Copy Link in Bilibili',
    '在 YouTube 里点分享，选复制链接': 'Tap Share → Copy Link in YouTube',
    '在 TikTok 里点分享，选复制链接': 'Tap Share → Copy Link in TikTok',
    '在 Instagram 里点分享，选复制链接': 'Tap Share → Copy Link in Instagram',
    '在微博里点分享，选复制链接': 'Tap Share → Copy Link in Weibo',
    '在 X 里点分享，选复制链接': 'Tap Share → Copy Link in X',
    '笔记里点分享': 'Tap Share on a note',
    '贴到上面的输入框，点开始解析': 'Paste into the box above and tap Parse Link',
    '贴进来点解析': 'Paste it here and tap Parse',
    '点一键下载，存到本地': 'Tap Download to save to your device',
    '点下载无水印视频，存到本地': 'Tap Download to save watermark-free',
    '点下载无水印视频，或长按视频保存到相册': 'Tap Download or long-press the video to save to Photos',
    '点下载视频，在弹层里保存到本地': 'Tap Download Video and save from the dialog',
    '点图片或下载按钮，存到这台设备': 'Tap any photo or Download to save locally',
    '选清晰度或音频，存到本地': 'Pick a resolution or audio track to save',
    '预览作品，点下载按钮保存视频': 'Preview and tap Download to save the video',
    '预览作品，点下载按钮保存视频或图片': 'Preview and tap Download to save videos or photos',

    // Result actions, dialogs & downloads
    '查看大小': 'Check size',
    '先粘贴分享文字或链接。': 'Paste a share message or link first.',
    '删除': 'Delete',
    '刚刚': 'Just now',
    '重试查询': 'Retry',
    '查询中…': 'Checking…',
    '作者': 'By',
    '预览画质': 'Preview quality',
    '视频 · 无水印': 'Video · No watermark',
    '复制视频直链': 'Copy video URL',
    '新页面打开': 'Open in new tab',
    '下载图片': 'Download Photo',
    '下载封面': 'Download Cover',
    '图片预览': 'Photo preview',
    '封面预览': 'Cover preview',
    '到那边链接已经填好，点「解析」并完成人机验证即可。': 'The link is filled in for you. Tap Parse and complete the verification.',
    '请粘贴 Threads 公开帖子或视频的完整链接。': 'Paste a full link to a public Threads post or video.',
    '请粘贴包含 /status/ 的 X 或 Twitter 推文链接。': 'Paste an X or Twitter post link containing /status/.',
    '先粘贴一个快手分享链接吧': 'Paste a Kuaishou share link first.',
    '没在这段文字里找到链接。请在 App 里点「分享」→「复制链接」，再整段粘进来。': 'No link found. In the app, tap Share → Copy link, then paste the entire message here.',
    '你好呀，我是洛茜！解析或保存遇到了问题？把笔记链接和截图发在这里，站长看到后会回复你。': 'Hi, I’m Rossi! Trouble parsing or saving? Send the post link and a screenshot here for the site owner to review.',
    '一键下载': 'Download',
    '下载': 'Download',
    '下载中': 'Downloading',
    '下载中……': 'Downloading…',
    '下载视频': 'Download Video',
    '下载高清视频': 'Download HD Video',
    '下载无水印视频': 'Download Watermark-Free',
    '下载无水印版': 'Download Watermark-Free',
    '下载无水印版（另有实况视频）': 'Download No-Watermark (+ Live Video)',
    '下载超清原图（可能带水印）': 'Download Ultra-HD Original (may have watermark)',
    '下载全部图片': 'Download All Photos',
    '一键保存全部图片': 'Save All Photos',
    '保存无水印视频': 'Save Watermark-Free Video',
    '保存无水印图片': 'Save Watermark-Free Photo',
    '保存无水印文件': 'Save Watermark-Free File',
    '保存这张': 'Save Photo',
    '保存': 'Save',
    '下载文件': 'Download file',
    '下载进度': 'Download progress',
    '准备下载': 'Preparing download',
    '准备下载…': 'Preparing download…',
    '正在准备……': 'Preparing…',
    '正在准备下载…': 'Preparing download…',
    '正在获取…': 'Fetching…',
    '正在获取文件…': 'Fetching file…',
    '正在获取视频…': 'Fetching video…',
    '正在获取图片…': 'Fetching photos…',
    '正在检查文件大小…': 'Checking file size…',
    '开始下载': 'Start Download',
    '暂停下载': 'Pause',
    '继续下载': 'Resume',
    '取消下载': 'Cancel',
    '取消': 'Cancel',
    '关闭': 'Close',
    '知道了': 'Got it',
    '移除': 'Remove',
    '点这里保存': 'Tap to Save',
    '下载完成，点这里保存': 'Ready — Tap to Save',
    '下载完成 100%': 'Download complete 100%',
    '打开原文件': 'Open Original',
    '用浏览器下载': 'Browser Download',
    '使用浏览器下载': 'Browser Download',
    '用浏览器直接下载': 'Direct Browser Download',
    '点此打开视频': 'Open video',
    '，长按画面即可保存到相册': ', then long-press to save to Photos',
    '复制直链': 'Copy URL',
    '封面': 'Cover',
    '音乐': 'Audio',
    '视频': 'Video',
    '图集': 'Gallery',
    '文件大小：': 'File size: ',
    '保存不了？': 'Trouble saving?',
    '如无法保存，请在系统浏览器中打开此页。': 'If saving fails, open this page in your system browser.',
    '下载失败时，点「复制直链」，在系统浏览器中打开视频。': 'If download fails, tap "Copy URL" and open it in your system browser.',
    '已交给浏览器下载，请在浏览器的下载列表里查看进度。': 'Sent to your browser downloads — check your download list for progress.',
    '已交给浏览器下载，请在下载列表查看进度。iPhone 可在「文件」中打开视频，点分享 → 存储视频。': 'Sent to browser downloads. On iPhone, open the file in Files and tap Share → Save Video.',
    '点击下载后 iPhone 会弹出系统下载提示，视频和图片保存在「文件」App 的下载项中。': 'On iPhone, confirm the download prompt — videos and photos save to Downloads in the Files app.',
    'iPhone 下载完成后，在分享菜单中选「存储视频」。若菜单未打开，请点「保存视频」。': 'After downloading on iPhone, pick "Save Video" in the Share sheet (or tap "Save Video").',
    '暂停保留当前页面内已下载的部分；不要刷新或关闭页面。合并处理阶段不能暂停。': 'Pausing keeps downloaded chunks in this tab — do not refresh or close. Merging cannot be paused.',

    // X iOS guide dialog
    '保存到 iPhone 相册': 'Save to iPhone Photos',
    '存到相册或文件': 'Save to Photos or Files',
    '用 Safari 打开本页，粘贴推文链接并开始解析。': 'Open this page in Safari, paste a tweet link, and tap Parse.',
    '点「下载视频」，下载完成后点「保存视频」，在系统分享菜单里选择「存储视频」。': 'Tap "Download Video", then tap "Save Video" and select "Save Video" in the iOS Share sheet.',
    '如果没有这个选项，先保存到「文件」，再打开视频并从分享菜单存储。': 'If that option is missing, save to Files first, then open the video and share to Photos.',

    // YouTube server status & merge UI
    '合并服务器状态': 'Merge Server Status',
    '正在检测…': 'Checking…',
    '检测状态…': 'Checking…',
    '状态未知': 'Status unknown',
    '暂时无法获取服务器状态': 'Unable to reach server status',
    '合并服务未配置': 'Merge service not configured',
    '未配置合并服务': 'Merge service not configured',
    '离线': 'Offline',
    '服务器暂时不可达': 'Server temporarily unreachable',
    '在线 · 正常': 'Online · Healthy',
    '在线 · 排队中': 'Online · Queued',
    '在线 · 高负载': 'Online · High load',
    '在线 · 异常': 'Online · Degraded',
    '在线 · 无详情': 'Online · Basic',
    '在线 · 数据不全': 'Online · Partial data',
    '在线 · 状态鉴权失败': 'Online · Auth mismatch',
    '服务器在线，但状态接口口令不匹配': 'Server is online, but status token mismatch',
    '服务器在线，但状态接口出错': 'Server is online, but status endpoint errored',
    '服务器暂未提供详细状态': 'Server does not report detailed metrics',
    '队列状态未知': 'Queue status unknown',
    '详情': 'Details',
    '收起': 'Hide',
    '内存': 'RAM',
    'CPU 负载': 'CPU Load',
    '硬盘': 'Disk',
    '连接延迟': 'Latency',
    '你': 'You',
    '本站': 'Edge',
    '服务器': 'Server',
    '你→本站': 'You → Edge',
    '本站→服务器': 'Edge → Server',
    '你到本站': 'You to Edge',
    '本站到服务器': 'Edge to Server',
    '合并任务': 'Merge jobs',
    '运行': 'Active',
    '排队': 'Queued',
    '合并清晰度': 'Merge quality',
    '1080P（含声音）': '1080p (with audio)',
    '720P（含声音）': '720p (with audio)',
    '360P（含声音）': '360p (with audio)',
    '1080P 无声': '1080p (video only)',
    '720P 无声': '720p (video only)',
    '服务器合并': 'Server Merge',
    '合并历史（服务器保留 1 小时）': 'Merge History (kept 1 hour)',
    '合并完成': 'Merge complete',
    '正在合并音视频…': 'Merging video & audio…',
    '正在合并音视频（声音转成 AAC）…': 'Merging video & audio (converting to AAC)…',
    '加载合并组件…': 'Loading merge module…',
    '下载合并组件': 'Download merge module',
    '正在提交合并任务…': 'Submitting merge job…',
    '正在下载成品…': 'Downloading merged file…',
    '正在检查成品…': 'Checking merged file…',
    '合并已取消': 'Merge canceled',
    '下载画面和声音': 'Download video & audio',

    // History section
    '最近解析记录': 'Recent History',
    '本机历史': 'Local History',
    '清空历史': 'Clear History',
    '清空记录': 'Clear History',
    '清除本浏览器保存的解析历史': 'Clear parse history saved in this browser',
    '再点一次确认清空': 'Tap again to confirm',
    '历史已清空': 'History cleared',
    '已删除 1 条': 'Deleted 1 item',
    '还没有记录': 'No history yet',
    '暂无历史解析记录，解析成功后会自动记在这里': 'No history yet — parsed links will appear here automatically.',
    '暂无记录，解析记录仅保存在此浏览器。': 'No history yet — saved locally in this browser only.',
    '仅在此设备保存最近 10 条作品链接': 'Keeps the last 10 links locally on this device',
    '清空历史只会删除本浏览器的记录；最多保留 50 条。只记原链接，下载直链会过期，需要时点「重新解析」。': 'Clearing only removes local browser records (max 50). Only original URLs are stored; tap "Re-parse" when direct links expire.',
    '当前浏览器无法使用本地存储（可能是无痕模式或被禁用），历史只在本页有效，刷新后不会保留': 'Local storage is unavailable (private mode or blocked); history will not persist after refresh.',
    '当前浏览器无法使用本地存储（可能是无痕模式或被禁用），历史只在本页有效，刷新后不会保留。': 'Local storage is unavailable (private mode or blocked); history will not persist after refresh.',
    '本地存储已满，历史没能保存': 'Browser storage full — could not save history',
    '打开原链接': 'Open Original',
    '查看原作品': 'View Original',
    '已填入原链接，正在重新解析…': 'Link restored — re-parsing…',
    '（无标题）': '(Untitled)',

    // Story carousel (4 slides)
    '用了这么久我们的解析站': 'Been using our parsers for a while?',
    '花点时间了解一下我们': 'Take a moment to get to know us',
    '（阅读大概两分钟）': '(~2 min read)',
    '左右滑动或按方向键翻页': 'Swipe or use arrow keys to browse slides',
    '上一段': 'Previous slide',
    '下一段': 'Next slide',
    '上一项': 'Previous',
    '下一项': 'Next',
    '左滑下一段': 'Swipe left for next',
    '目前，我们所有的解析站都向大家开放。复制公开作品的分享链接，粘贴到输入框，点击解析按钮就可以了，无需注册或登录。': 'All our parsers are open to everyone. Just copy a public share link, paste it above, and tap Parse — no account or login needed.',
    '每人每天，所有站共享 30 次解析机会': '30 shared daily parses across all sites',
    '平日里，如果你在抖音站用了 8 次，在小红书站用了 2 次，当天就还剩 20 次，可以在任意解析站使用。': 'For example, if you use 8 parses on Douyin and 2 on Xiaohongshu, you still have 20 left that day across any parser.',
    '四款皮肤，随心切换': 'Four themes, switch anytime',
    '喜欢海边的阳光，可以选「洛茜」。想换个氛围，试试「可露希尔」。偏爱简洁的界面？页面下方还有「深色」和「浅色」可选。': 'Love coastal sunshine? Pick "Rossi". Want a tech workshop vibe? Try "Closure". Prefer clean minimalism? "Dark" and "Light" are right below.',
    '下一款皮肤，你想看到什么？': 'What theme should we build next?',
    '想要更多皮肤，欢迎点击「': 'Want more themes? Tap "',
    '我需要反馈': 'Send Feedback',
    '」与我们联系。告诉我们你喜欢的颜色、角色或场景，也可以说说你希望保留哪些细节。': '" to reach us. Tell us the colors, characters, or scenes you\'d love to see next.',

    // Skins, display settings & Closure motion bar
    '洛茜': 'Rossi',
    '可露希尔': 'Closure',
    '深色': 'Dark',
    '浅色': 'Light',
    '洛茜皮肤宣传图': 'Rossi theme artwork',
    '可露希尔皮肤宣传图': 'Closure theme artwork',
    '深色皮肤宣传图': 'Dark theme artwork',
    '浅色皮肤宣传图': 'Light theme artwork',
    '显示桌宠': 'Show mascot',
    '显示节日特效': 'Holiday effects',
    '人物动效': 'Character motion',
    '自然': 'Natural',
    '灵动': 'Lively',
    '静止': 'Still',
    '特写': 'Zoom',
    '返回': 'Back',
    '可露希尔动态特写': 'Closure close-up view',
    '《明日方舟》可露希尔 · 画师 Liyu黎 ↗': 'Arknights Closure · Art by Liyu黎 ↗',

    // Pet chat & feedback widget
    '可露希尔 · 工程部': 'Closure · Engineering',
    '在线反馈': 'Feedback',
    '正在连线…': 'Connecting…',
    '关闭对话': 'Close chat',
    '对话记录': 'Chat history',
    '博士好！我是可露希尔。遇到解析失败、保存不了或还有水印，直接发文字或截图就行。站长在线时会实时回复你，暂离时也可以留言。用同一浏览器回来查看回复吧！': 'Hi Doctor! I\'m Closure. Run into a parse failure, download issue, or leftover watermark? Drop a message or screenshot — the site owner replies live when online, or come back in this browser for replies!',
    '你好呀，我是洛茜！解析或保存遇到了问题？把作品链接和截图发在这里，站长看到后会回复你。': 'Hi there, I\'m Rossi! Trouble parsing or saving? Drop the link and a screenshot here and the site owner will get back to you.',
    'Hello~ 博士，需要在线联系站长排查问题吗？': 'Hello~ Doctor, need to reach the site owner to debug something?',
    '博士，遇到什么问题了吗？': 'Doctor, ran into a snag?',
    '博士，站长回复你啦！快点开看看～': 'Doctor, the site owner replied! Tap to check~',
    '解析卡壳还是保存不了？跟我说说，我帮你接通站长！': 'Parser stuck or download failing? Tell me and I\'ll patch you through!',
    '设备出故障了？点下面直接连线，工程部随时待命！': 'Hit a glitch? Tap below to connect — Engineering is on standby!',
    '需要帮忙吗？我可以帮你联系站长。': 'Need a hand? I can connect you with the site owner.',
    '站长在线 · 可实时回复': 'Owner online · Live replies',
    '站长暂离 · 留言后上线必回': 'Owner away · Leave a message',
    '站长暂离，可以留言': 'Owner away · Leave a message',
    '站长刚刚在线': 'Owner active just now',
    '站长': 'Owner',
    '发送': 'Send',
    '发送中…': 'Sending…',
    '请输入反馈的问题......': 'Feedback…',
    '反馈内容': 'Feedback message',
    '发送图片或视频': 'Attach image or video',
    '发送图片或视频（支持直接粘贴截图）': 'Attach image/video (or paste a screenshot)',
    '发送图片或视频（≤ 20 MB，支持直接粘贴截图）': 'Attach image/video (≤ 20 MB, screenshot paste supported)',
    '+ 附带当前解析链接': '+ Include current link',
    '移除附件': 'Remove attachment',
    '可露希尔提示': 'Closure tip',
    '可露希尔，在线反馈': 'Closure — Online feedback',
    '洛茜，在线反馈': 'Rossi — Online feedback',
    '公告': 'Notice',
    '今日可解析次数：': 'Daily parses left:\u00A0',
    '圣诞快乐！': 'Merry Christmas!',
    '圣诞福利开启，全站用户不限解析次数。': 'Holiday perk active — unlimited parses across all sites!',
    '截至 2027 年 1 月 1 日 23:59（北京时间）': 'Valid through Jan 1, 2027 23:59 (UTC+8)',
    '不再显示': 'Don\'t show again',
    '点我联系站长，拖动可以换位置': 'Tap to message the site owner (drag to move)',
    '点击可露希尔发起在线反馈': 'Tap Closure for online feedback',
    '点击可露希尔在线反馈（可拖拽移动）': 'Tap Closure for feedback (drag to move)',
    '在线反馈（可拖拽移动）': 'Online feedback (drag to move)',
    '收起提示': 'Dismiss tip',
    '遇到问题，点击桌宠在线反馈（可按住拖动）。': 'Have an issue? Tap the mascot for feedback (hold to drag).',
    '解析遇到问题？点击桌宠或': 'Having trouble? Tap the mascot or ',
    '，直接联系站长。': ' to message the site owner.',
    '关闭大图': 'Close image',
    '大图预览': 'Image preview',
    '预览': 'Preview',
    '视频封面': 'Video cover',

    // Footer, privacy & copyright
    '仅供个人学习与收藏使用，请尊重原作者版权': 'For personal study & archiving only — please respect creator copyrights.',
    '仅供个人学习交流，请勿用于商业用途': 'For personal use only — no commercial use.',
    '仅供个人保存自己有权使用的内容，请尊重原作者版权。': 'Save only content you are authorized to use — respect creator copyrights.',
    '本站仅供个人学习与收藏使用，视频版权归原作者所有，请勿用于商业用途。': 'For personal study & archiving only. All copyrights belong to original creators — no commercial use.',
    '仅供个人学习和授权备份，请勿用于商业牟利或侵权传播。本站与 X 无隶属关系。': 'For personal study & authorized backups only. Not affiliated with X.',
    '请仅保存你自己的作品，或已获授权保存的内容。': 'Please save only your own works or content you have permission to save.',
    '请仅保存你自己的作品，或已获授权保存的内容。公开使用音乐前，请核实音乐授权。': 'Save only your own or authorized content. Verify music licenses before public use.',
    '请仅保存自己的作品或已获授权的内容。': 'Save only your own or authorized content.',
    '公开使用音乐前，请核实音乐授权。': 'Verify music licensing before public use.',
    '解析仅供个人学习交流': 'For personal use only',
    '请勿传播他人原创作品': 'Do not redistribute others\' work',
    '请勿用于商用或跨平台搬运': 'No commercial use or re-uploading',
    '隐私说明': 'Privacy Notice',
    '隐私和本机历史': 'Privacy & Local History',
    '版权投诉': 'Copyright Report',
    '联系与版权投诉': 'Contact & Copyright',
    '媒体组件许可': 'Media Licenses',
    '字体来源与许可': 'Font Licenses',
    '上游许可': 'Upstream Licenses',
    '完整许可文本': 'Full License Text',
    'Noto Serif SC Medium（标题字形子集）': 'Noto Serif SC Medium (heading glyph subset)',
    '为防滥用，本站会记录解析链接、IP、归属地和设备标识与特征，保留 30 天。': 'To prevent abuse, parsed links, IP, region, and device signals are logged for 30 days.',
    '服务器使用设备 ID 和根据浏览器及屏幕特征生成的指纹来限制滥用。清空历史仅删除本浏览器保存的解析历史。如需查询或申请删除服务器记录，请点击右下角可露希尔桌宠发起在线反馈并告知站点、解析时间。': 'The server uses a device ID and browser fingerprint to prevent abuse. Clearing history only removes local browser records. To request server log deletion, tap the Closure mascot and provide the site and timestamp.',
    '服务器使用设备 ID 和根据浏览器及屏幕特征生成的指纹来限制滥用。清空历史仅删除本浏览器保存的解析历史。如需查询或申请删除服务器记录，请点击右下角可露希尔进入在线反馈，提供站点、解析时间和说明。': 'The server uses a device ID and browser fingerprint to prevent abuse. Clearing history only removes local browser records. To request server log deletion, tap the Closure mascot and share the site, time, and details.',
    '服务器使用设备 ID 和根据浏览器及屏幕特征生成的指纹来限制滥用。清空历史仅删除本浏览器保存的解析历史。如需查询或申请删除服务器记录，请通过在线对话联系站长并告知站点、解析时间。': 'The server uses a device ID and browser fingerprint to prevent abuse. Clearing history only removes local browser records. To request server log deletion, message the site owner via online chat with the site and time.',
    '请选择涉及的解析站，填写原作品链接、权利说明和回复方式。': 'Select the parser site and provide the original link, rights statement, and your contact details.',

    // Dynamic status, toast, verification, video-save & API messages
    '点击「开始解析」获取媒体链接。': 'Click "Parse Link" to fetch media links.',
    '请先完成人机验证。': 'Please complete the human verification first.',
    '请先完成人机验证': 'Please complete the human verification first',
    '请先完成人机验证后再发送': 'Please complete verification before sending',
    '请先完成输入框上方的人机验证后再发送': 'Please complete the verification above before sending',
    '人机验证中…': 'Verifying…',
    '人机验证加载中…': 'Loading verification…',
    '人机验证未完成': 'Verification incomplete',
    '人机验证未完成，请再点一次': 'Verification incomplete — please tap again',
    '人机验证未通过，请重试': 'Verification failed — please retry',
    '人机验证未通过，请再点一次': 'Verification failed — please tap again',
    '人机验证出错，请再点一次': 'Verification error — please tap again',
    '人机验证已超时，请重试': 'Verification timed out — please retry',
    '人机验证已过期，请重试': 'Verification expired — please retry',
    '人机验证超时，请完成验证后再点一次': 'Verification timed out — complete it and tap again',
    '人机验证组件加载失败，请检查网络后重试': 'Failed to load verification — check your network and retry',
    '人机验证组件加载失败，请刷新页面重试': 'Failed to load verification — refresh and retry',
    '验证未加载': 'Verification not loaded',
    '验证失败，请检查网络后重试。': 'Verification failed — check your network and retry.',
    '验证卡住了？可以重新加载。': 'Verification stuck? Try reloading.',
    '等待重新验证': 'Waiting for re-verification',
    '正在重新验证…': 'Re-verifying…',
    '暂时无法解析': 'Parsing temporarily unavailable',
    '服务尚未配置，请稍后重试。': 'Service not configured yet — please try again later.',
    '请检查网络或浏览器的拦截设置。': 'Please check your network or ad-blocker settings.',
    '已复制': 'Copied',
    '链接已复制': 'Link copied',
    '视频直链已复制': 'Video URL copied',
    '复制失败': 'Copy failed',
    '复制失败，请手动复制': 'Copy failed — please copy manually',
    '当前浏览器不支持复制': 'Clipboard copy not supported here',
    '已粘贴': 'Pasted',
    '剪贴板是空的': 'Clipboard is empty',
    '剪贴板是空的，请先去抖音 App 复制分享链接': 'Clipboard is empty — copy a Douyin link first',
    '剪贴板是空的，请先去 B站 App 复制分享链接': 'Clipboard is empty — copy a Bilibili link first',
    '剪贴板是空的，请先去 YouTube App 复制分享链接': 'Clipboard is empty — copy a YouTube link first',
    '浏览器没允许读取剪贴板，请长按输入框手动粘贴。': 'Clipboard access denied — please paste manually.',
    '当前浏览器不支持一键粘贴，请手动长按粘贴。': 'One-tap paste unsupported — please paste manually.',
    '当前浏览器不支持一键粘贴，请手动长按输入框粘贴': 'One-tap paste unsupported — please paste manually.',
    '无法读取剪贴板，请手动长按粘贴。': 'Cannot read clipboard — please paste manually.',
    '无法读取剪贴板，请手动长按输入框粘贴（iPhone 请允许 Safari 访问剪贴板）': 'Cannot read clipboard — paste manually (allow clipboard in Safari on iPhone).',
    '读取剪贴板失败，请长按输入框粘贴': 'Failed to read clipboard — paste manually.',
    '请在输入框中手动粘贴链接': 'Please paste the link manually into the box',
    '请先粘贴抖音分享链接。': 'Please paste a Douyin share link first.',
    '请先粘贴快手分享链接。': 'Please paste a Kuaishou share link first.',
    '请先粘贴小红书分享链接': 'Please paste a Xiaohongshu share link first',
    '请先粘贴 YouTube 分享链接': 'Please paste a YouTube share link first',
    '请先粘贴 TikTok 分享链接。': 'Please paste a TikTok share link first.',
    '请粘贴 Instagram 公开帖子或 Reels 的完整链接。': 'Please paste a public Instagram post or Reels URL.',
    '没找到有效的链接，请粘贴 YouTube 分享链接': 'No valid link found — please paste a YouTube URL',
    '这不是 YouTube 链接，请检查后重试': 'That does not look like a YouTube link — please check and retry',
    '链接看起来不像 TikTok 分享链接，请检查后重试。': 'That does not look like a TikTok link — please check and retry.',
    '未获取到对应推文，请检查链接。': 'Could not fetch that tweet — please check the link.',
    '解析成功': 'Parsed successfully',
    '解析失败': 'Parse failed',
    '解析失败，请稍后重试。': 'Parse failed — please try again later.',
    '解析失败，请稍后重试': 'Parse failed — please try again later.',
    '解析失败，请检查分享链接或稍后重试': 'Parse failed — check the link or try again later.',
    '解析失败（笔记可能已删除或设为私密）': 'Parse failed (note may be deleted or private)',
    '解析成功但未找到可下载的媒体文件。': 'Parsed, but no downloadable media was found.',
    '没有解析到图片或视频': 'No photos or videos found',
    '这条微博没有找到图片或视频': 'No photos or videos found in this Weibo post',
    '解析到了内容，但没找到可下载的地址': 'Parsed content, but no downloadable URL was returned',
    '解析到了内容，但没找到可下载的视频/图片地址': 'Parsed content, but no media URL was returned',
    '解析服务暂时无法访问，请稍后重试。': 'Parser service temporarily unreachable — try again later.',
    '解析额度确认失败': 'Failed to verify parse quota',
    '解析超时': 'Parse timed out',
    '解析已超时': 'Parse timed out',
    '请求超时，请稍后重试。': 'Request timed out — please retry.',
    '连接超时或网络异常，请稍后重试。': 'Connection timed out or network error — please retry.',
    '网络错误': 'Network error',
    '网络错误，请重试': 'Network error — please retry',
    '服务器返回异常，请稍后重试': 'Unexpected server response — please retry',
    '服务器返回异常，可能是网络被拦截，请稍后重试': 'Unexpected server response (possible network block) — please retry',
    '服务暂时不可用，请稍后重试': 'Service temporarily unavailable — please retry',
    '服务繁忙，请稍后再试': 'Service busy — please try again shortly',
    '服务繁忙，请稍后重试': 'Service busy — please retry shortly',
    '当前排队已满，请稍后再试。': 'Queue is full — please try again shortly.',
    '操作太频繁，请稍后重试': 'Too many requests — please wait a moment',
    '解析太频繁，请稍后再试': 'Parsing too fast — please wait a moment',
    '上游暂时限流，请稍后重试': 'Upstream rate-limited — please retry shortly',
    '上游服务暂不可用': 'Upstream service unavailable',
    '上游解析服务暂不可用，请稍后重试': 'Upstream parser unavailable — please retry later',
    '预览环境不提供解析，请到正式站使用': 'Parsing is disabled on preview deployments — use the production site.',
    '视频下载进度': 'Video Download',
    '视频下载完成': 'Video Ready',
    '正在接收视频': 'Receiving video',
    '正在写入文件': 'Writing file',
    '已写入磁盘': 'Saved to disk',
    '已暂停': 'Paused',
    '已暂停，已下载部分保留在当前页面': 'Paused — downloaded data is kept in this tab',
    '已准备好，点下面按钮保存': 'Ready — tap the button below to save',
    '下载已取消': 'Download canceled',
    '下载超时': 'Download timed out',
    '下载地址无效': 'Invalid download URL',
    '链接已过期，请重新解析。': 'Link expired — please re-parse.',
    '下载链接已过期，请刷新解析结果': 'Download link expired — please refresh',
    '视频下载不完整': 'Incomplete video download',
    '视频下载不完整，请重试': 'Incomplete video download — please retry',
    '视频下载完成。可再次点击保存，无需重新下载。': 'Download complete. Tap Save again anytime without re-downloading.',
    '重试下载': 'Retry Download',
    '重新下载': 'Download Again',
    '暂停并保留': 'Pause & Keep',
    '保存到磁盘（可续传）': 'Save to Disk (Resumable)',
    '大视频保存方式': 'Large Video Save Mode',
    '系统分享': 'System Share',
    '再次保存文件': 'Save File Again',
    '再次保存视频（无需重新下载）': 'Save Video Again (No Re-download)',
    '清除本地分段': 'Clear Local Chunks',
    '重试或继续保存': 'Retry or Resume Save',
    '无法在站内下载': 'Cannot download in-page',
    '保存未完成': 'Save incomplete',
    '存储视频': 'Save Video',
    '存储图像': 'Save Image',
    '已打开系统分享。也可以选择下方的浏览器下载。': 'System Share opened. You can also use Browser Download below.',
    '已调起系统分享': 'System Share opened',
    '已调起系统保存/分享': 'Save/Share dialog opened',
    '已请求浏览器下载': 'Browser download requested',
    '已请求浏览器保存，请查看下载列表': 'Browser download started — check your downloads',
    '已请求浏览器保存，请查看下载列表。': 'Browser download started — check your downloads.',
    '已取消分享。视频仍在本页，可以再次保存。': 'Share canceled. The video is still cached here to save again.',
    '系统分享已返回。请在相册或「文件」中确认是否已保存。': 'Share sheet closed — check Photos or Files to confirm.',
    '点「保存视频」，在系统分享菜单中选择「存储视频」，即可存入相册。': 'Tap "Save Video" and pick "Save Video" in the Share sheet to add to Photos.',
    '点「系统分享」选择保存位置。': 'Tap "System Share" to choose where to save.',
    '在「文件」App 的下载目录中打开视频，点分享，再选「存储视频」。': 'Open the video in Files → Downloads, then tap Share → Save Video.',
    '此浏览器不支持分享该视频。先存到「文件」，再打开视频，点分享 → 存储视频。': 'Sharing is unsupported here. Save to Files first, then open and tap Share → Save Video.',
    '预览加载中…': 'Loading preview…',
    '预览加载超时（超过 20 秒没有响应）。可以点下面重新加载，或直接下载。': 'Preview timed out (20s). Reload below or download directly.',
    '预览加载超时（超过 20 秒没有响应）。可以点下面重新加载，或直接选清晰度下载。': 'Preview timed out (20s). Reload below or pick a resolution directly.',
    '高清查询超时，可使用下方的下载选项': 'HD lookup timed out — use the download options below',
    'iPhone 会逐张弹出下载确认，请依次允许。': 'iPhone will prompt for each photo — allow each one.',
    '识别为': 'Detected:',
    '解析完成': 'Parse complete',
    '原站限制下载时，可前往分站重新解析，查看下载进度并保存视频。': 'If direct download is restricted here, open the dedicated parser to track progress and save.',
    '人机验证未完成，请重新点击「开始解析」。': 'Verification incomplete — please click "Parse Link" again.',
    '未能取得解析结果，请重试或前往分站。': 'Could not fetch media links — retry or open the dedicated parser.',
    '单个文件不能超过 20MB': 'File size limit is 20 MB',
    '只支持发送常见格式的图片和视频': 'Only standard image and video formats are supported',
    '请先输入消息或选择图片/视频': 'Enter a message or attach an image/video first',
  });

  const PLATFORM_EN = Object.freeze({
    '抖音': 'Douyin',
    '快手': 'Kuaishou',
    '小红书': 'Xiaohongshu',
    'B站': 'Bilibili',
    '微博': 'Weibo',
    '抖音站': 'Douyin',
    '快手站': 'Kuaishou',
    '小红书站': 'Xiaohongshu',
    'YouTube站': 'YouTube',
    'TikTok站': 'TikTok',
  });

  const ZH_PATTERNS = [
    // Placeholders containing example URLs (zero literal protocol strings in code)
    [/^粘贴小红书链接，例如\s+(.+)$/, 'Paste a Xiaohongshu link, e.g. $1'],
    [/^例如：7\.43 复制打开抖音，看看【某某的作品】…\s*(.+)$/, 'e.g. Paste a Douyin share message or link… $1'],
    // Story carousel aria-labels & slide counters
    [/^第\s*(\d+)\s*段，共\s*(\d+)\s*段$/, 'Slide $1 of $2'],
    [/^第\s*(\d+)\s*\/\s*(\d+)\s*张\s*·\s*无损 PNG 原图$/, 'Photo $1 / $2 · Lossless PNG'],
    [/^查看图片\s*(\d+)$/, 'View photo $1'],
    // YouTube queue & server status dynamic strings
    [/^当前处理中\s*(\d+(?:\/\d+)?)\s*·\s*排队\s*(\d+)$/, 'Active $1 · Queued $2'],
    [/^最近检测（本地时间）\s*(.+)$/, 'Last checked (local) $1'],
    [/(\d+)\s*核/g, '$1 cores'],
    // alljiexi platform detection & redirect CTA
    [/^前往\s*(.+?)\s*解析站$/, (_, p) => `Open ${PLATFORM_EN[p] || p} Parser`],
    [/^识别为(.+?)，但.+?解析站还没上线，敬请期待。?$/, (_, p) => `Detected ${PLATFORM_EN[p] || p}, but its parser is coming soon.`],
    [/^识别为\s*(.+)$/, (_, rest) => {
      let mapped = rest;
      for (const [zh, en] of Object.entries(PLATFORM_EN)) {
        mapped = mapped.split(zh).join(en);
      }
      return `Detected: ${mapped}`;
    }],
    // Quota & cooldown messages
    [/^(今日额度未知。)?(额度可能未同步。)?(此前解析结算未确认，次数仅为快照。)?$/, (_, unknown, stale, pending) => [
      unknown && 'Daily quota unknown.',
      stale && 'Quota may be out of date.',
      pending && 'The last request is unconfirmed. The count is an estimate.',
    ].filter(Boolean).join(' ')],
    [/^今日解析次数已用完（(\d+)次），明天再来吧$/, 'Daily parse limit reached ($1) — please come back tomorrow.'],
    [/^解析太频繁，请\s*(\d+)\s*秒后再试$/, 'Too many requests — try again in $1s.'],
    // Format labels can have a resolution, duration, and separate audio/video streams.
    [/^下载视频（(.+)）$/, 'Download Video ($1)'],
    [/^图片（(\d+)\s*张）$/, 'Photos ($1)'],
    [/^图文 · (\d+)\s*张无水印$/, 'Gallery · $1 watermark-free photos'],
    [/^保存全部\s*(\d+)\s*张$/, 'Save all photos ($1)'],
    [/^打开(视频|图片|音频|媒体|封面)\s*(\d+)$/, (_, kind, n) => 'Open ' +
      ({ 视频: 'video', 图片: 'photo', 音频: 'audio', 媒体: 'media', 封面: 'cover' })[kind] + ' ' + n],
    [/^(MP4\b.*? · \d+) 秒$/, '$1 s'],
    [/^这个链接不是目前支持的平台。支持：(.+)。$/, (_, platforms) =>
      'Unsupported link. Supported platforms: ' + platforms.split('、').map(p => PLATFORM_EN[p] || p).join(', ') + '.'],
    [/^(?:一键)?下载 (?=(?:\d+[KP]|最高画质|纯音频|视频|[a-z]+ #\d+))/i, 'Download '],
    [/^(Download )?纯音频(?= · |$)/, '$1Audio only'],
    [/^(Download )?视频 #(\d+)/, '$1Video #$2'],
    [/^((?:Download )?\d+[KP]) (高清|超清|流畅|无声)/, (_, res, quality) =>
      res + ' ' + ({ 高清: 'HD', 超清: 'UHD', 流畅: 'SD', 无声: '(no audio)' })[quality]],
    [/^((?:Download )?(?:\d+P|最高画质))（(?:已)?含声音(?:，约 (.+?))?）/, (_, res, size) =>
      res.replace('最高画质', 'best quality') + ' (with audio' + (size ? ', ~' + size : '') + ')'],
    // Download & merge progress messages
    [/^下载完成，点这里保存（(.+)）$/, 'Ready — Tap to Save ($1)'],
    [/^文件已就绪（(.+)）。点上方按钮，再选「(.+)」或「存储到文件」。$/, 'File ready ($1). Tap above, then pick "$2" or "Save to Files".'],
    [/^请在系统菜单中选择「(.+)」，或改用「存储到文件」。$/, 'Choose "$1" in the Share menu, or "Save to Files".'],
    [/^下载中，已接收\s*(.+)$/, 'Downloading · $1 received'],
    [/^已下载\s*(.+)$/, 'Downloaded $1'],
    [/^合并完成（(.+)）$/, 'Merge complete ($1)'],
    [/^合并完成，文件约\s*(.+)$/, 'Merge complete (~$1)'],
    [/^合并完成，文件\s*(.+)$/, 'Merge complete ($1)'],
    [/^开始逐张下载（共\s*(\d+)\s*张）?$/, 'Downloading photos ($1 total)'],
    [/^共\s*(\d+)\s*张图片，点击任意图片即可下载原图$/, '$1 photos — tap any image to save the original'],
    [/^共\s*(\d+)\s*张无水印原图，将一次性调起系统分享，可全部存储到相册。$/, '$1 watermark-free photos — opens Share sheet to save all to Photos.'],
    [/^共\s*(\d+)\s*个版本，选择清晰度下载(.*)$/, (_, n, tail) =>
      `${n} formats available — pick a quality${tail.includes('100 MB') ? ' (files over 100 MB use browser download)' : ''}`],
    // Error wrappers
    [/^无法获取推文（(.+)），请检查链接或稍后重试。?$/, 'Could not fetch tweet ($1) — check the link or retry.'],
    [/^解析失败[：:]\s*(.+)$/, (_, detail) => `Parse failed: ${translateText(detail)}`],
    [/^下载失败（HTTP\s*(\d+)）$/, 'Download failed (HTTP $1)'],
    [/^下载失败[：:]\s*(.+)$/, (_, detail) => `Download failed: ${translateText(detail)}`],
    [/^提交失败[：:]\s*(.+)$/, (_, detail) => `Submission failed: ${translateText(detail)}`],
    [/^服务器异常（HTTP\s*(\d+)）$/, 'Server error (HTTP $1)'],
    // History timestamps and pet chat presence
    [/^(\d+) 分钟前$/, '$1 min ago'],
    [/^今天 (\d{2}:\d{2})$/, 'Today $1'],
    [/^(?:站长 )?(\d+)\s*分钟前在线$/, 'Active $1m ago'],
    [/^(?:站长 )?(\d+)\s*小时前在线$/, 'Active $1h ago'],
    [/^(?:站长 )?(\d+)\s*天前在线$/, 'Active $1d ago'],
    [/^这条链接有问题[：:]\s*(.*)$/, 'Issue with this link: $1'],
    // Lightweight inline fallbacks for partial fragments
    [/^约\s*(.+)$/, '~$1'],
    [/^（约\s*(.+)）$/, '(~$1)'],
  ];

  function translateText(raw) {
    if (raw == null || typeof raw !== 'string') return '';
    if (!/[\u4e00-\u9fff]/.test(raw)) return raw;
    const leadMatch = raw.match(/^\s*/);
    const trailMatch = raw.match(/\s*$/);
    const lead = leadMatch ? leadMatch[0] : '';
    const trail = trailMatch ? trailMatch[0] : '';
    const normalized = raw.trim().replace(/\s+/g, ' ');
    if (Object.prototype.hasOwnProperty.call(ZH_TO_EN, normalized)) {
      const mapped = ZH_TO_EN[normalized];
      return mapped === '' ? '' : `${lead}${mapped}${trail}`;
    }
    let out = normalized;
    for (const [pattern, replacement] of ZH_PATTERNS) {
      if (pattern.test(out)) {
        out = out.replace(pattern, replacement);
        if (!/[\u4e00-\u9fff]/.test(out)) break;
      }
    }
    return out === normalized ? raw : `${lead}${out}${trail}`;
  }

  function translateNodeTextOnly(scope) {
    if (!scope) return;
    for (const child of Array.from(scope.childNodes)) {
      if (child.nodeType === 3) {
        const val = child.nodeValue || '';
        if (/[\u4e00-\u9fff]/.test(val)) {
          const next = translateText(val);
          if (next !== val) child.nodeValue = next;
        }
      } else if (child.nodeType === 1 && !I18N_SKIP_TAGS.has(child.tagName)) {
        translateNodeTextOnly(child);
      }
    }
  }

  // A caption or chat message can itself be a UI word (e.g. “下载”).
  // Mutation observers also deliver text nodes without their parent element.
  const USER_CONTENT = [
    '#resTitle', '#vTitle', '#vAuthor', '#caption', '#resAuthor b',
    '#resAuthorName', '#resAuthorHandle', '#resTweetText', '.jxh-title',
    '#result .note-title', '#result .note-desc', '#result .author', '#result .txt',
    '#result.ok .r-head:not(:first-child)', '.cl-msg.is-user .cl-bub',
    '.cl-msg.is-admin .cl-bub', '.chat-message:not(#welcome)',
  ].join(', ');

  const origText = new WeakMap();
  const origAttrs = new WeakMap();
  let origTitle = '';

  function isSkippedElement(el) {
    if (!el || el.nodeType !== 1) return true;
    if (I18N_SKIP_TAGS.has(el.tagName)) return true;
    if (I18N_COUNTER_IDS.has(el.id)) return true;
    if (el.classList.contains('jxm-nf') || el.classList.contains('jxm-lang-btn')) return true;
    if (el.tagName === 'H1' && el.dataset.jxmSplit === '1') return true;
    return false;
  }

  function translateElementAttrs(el, lang) {
    if (!el || el.nodeType !== 1 || el.classList.contains('jxm-lang-btn')) return;
    if (lang === 'en') {
      let map = origAttrs.get(el);
      for (const attr of I18N_ATTRS) {
        if (!el.hasAttribute(attr)) continue;
        const val = el.getAttribute(attr);
        if (!val || !/[\u4e00-\u9fff]/.test(val)) continue;
        if (!map) {
          map = Object.create(null);
          origAttrs.set(el, map);
        }
        map[attr] = val;
        const translated = translateText(val);
        if (translated !== val) el.setAttribute(attr, translated);
      }
    } else {
      const map = origAttrs.get(el);
      if (!map) return;
      for (const [attr, val] of Object.entries(map)) {
        if (el.getAttribute(attr) !== val) el.setAttribute(attr, val);
      }
    }
  }

  function translateSubtree(scope, lang) {
    if (!scope) return;
    if (scope.nodeType === 3) {
      if (lang === 'en') {
        const val = scope.nodeValue || '';
        if (/[\u4e00-\u9fff]/.test(val)) {
          if (val !== '（无标题）' && scope.parentElement?.closest(USER_CONTENT)) return;
          const next = translateText(val);
          if (next !== val) {
            origText.set(scope, val);
            scope.nodeValue = next;
          }
        }
      } else if (origText.has(scope)) {
        const orig = origText.get(scope);
        if (scope.nodeValue !== orig) scope.nodeValue = orig;
      }
      return;
    }
    if (scope.nodeType === 11) {
      for (const child of Array.from(scope.childNodes)) {
        translateSubtree(child, lang);
      }
      return;
    }
    if (scope.nodeType !== 1) return;
    if (isSkippedElement(scope)) return;

    translateElementAttrs(scope, lang);

    // Do not translate user-editable textarea/input inner text; attributes above already handled placeholder/title.
    if (scope.tagName === 'TEXTAREA' || scope.tagName === 'INPUT') return;

    if (scope.shadowRoot) {
      translateSubtree(scope.shadowRoot, lang);
    }

    for (const child of Array.from(scope.childNodes)) {
      translateSubtree(child, lang);
    }
  }

  function readSavedLang() {
    try {
      const stored = localStorage.getItem(LANG_STORAGE_KEY);
      if (stored === 'en' || stored === 'zh') return stored;
    } catch {}
    return 'zh';
  }

  function syncLangToggleButtons(lang) {
    const isEn = lang === 'en';
    for (const btn of document.querySelectorAll('[data-jxm-lang-toggle="1"]')) {
      btn.dataset.lang = lang;
      btn.setAttribute('aria-pressed', String(isEn));
      btn.setAttribute('aria-label', isEn ? 'Switch to Chinese (中文)' : 'Switch to English');
      btn.title = isEn ? '切换为中文' : 'Switch to English';
      const short = btn.querySelector('.jxm-lang-short');
      if (short) short.textContent = isEn ? '中文' : 'EN';
    }
  }

  let dynamicTextObserver = null;
  const DYNAMIC_TEXT_TARGETS = [
    '#parseBtn', '#btnParse', '#goBtn', '#errorMsg', '#err', '#status', '#hint',
    '#result', '#resultBox', '#toast', '#toastContainer', '#quotaNote', '#srvCard',
    '#queueBadge', '#jx-video-save', '#clChatWrap', '#welcome', '#jxhList',
    '#jxhClear', '#jxhMsg', '#historyNote',
    '#presence', '#promptText', '#clPetPrompt', '#chatError', '#chatSend', '#verificationMessage',
    '#localHistory', '#mergeHistoryPanel', '#tsParseState', '#holiday-slot',
  ].join(', ');

  function syncDynamicTextObserver(enable) {
    if (dynamicTextObserver) {
      dynamicTextObserver.disconnect();
      dynamicTextObserver = null;
    }
    if (!enable || typeof MutationObserver !== 'function' || !document.body) return;

    let pendingNodes = new Set();
    let rafId = 0;
    let applying = false;

    const flush = () => {
      rafId = 0;
      if (currentLang !== 'en' || !pendingNodes.size) {
        pendingNodes.clear();
        return;
      }
      const list = Array.from(pendingNodes);
      pendingNodes.clear();
      applying = true;
      try {
        for (const node of list) {
          if (node.isConnected) translateSubtree(node, 'en');
        }
      } finally {
        applying = false;
      }
    };

    const obs = new MutationObserver(mutations => {
      if (applying || currentLang !== 'en') return;
      for (const m of mutations) {
        if (m.type === 'characterData' && m.target) {
          pendingNodes.add(m.target);
        } else if (m.type === 'childList') {
          for (const added of m.addedNodes) {
            if (added.nodeType === 1 || added.nodeType === 3) pendingNodes.add(added);
          }
        }
      }
      if (pendingNodes.size && !rafId) {
        rafId = requestAnimationFrame(flush);
      }
    });

    for (const target of document.querySelectorAll(DYNAMIC_TEXT_TARGETS)) {
      obs.observe(target, { childList: true, characterData: true, subtree: true });
    }
    dynamicTextObserver = obs;
  }

  function syncDocumentTitle(lang) {
    const rawTitle = (document.title || document.head?.querySelector('title')?.textContent || '').trim();
    if (!origTitle && rawTitle) {
      if (/[\u4e00-\u9fff]/.test(rawTitle)) {
        origTitle = rawTitle;
      } else {
        for (const [zh, en] of Object.entries(ZH_TO_EN)) {
          if (en === rawTitle) {
            origTitle = zh;
            break;
          }
        }
        if (!origTitle) origTitle = rawTitle;
      }
    }
    if (!origTitle) return;
    const nextTitle = lang === 'en' ? translateText(origTitle) : origTitle;
    if (document.title !== nextTitle) {
      document.title = nextTitle;
    }
  }

  function setLang(nextLang, { animate = true, persist = true, skipHero = false } = {}) {
    const lang = nextLang === 'en' ? 'en' : 'zh';
    if (!root || !document.body) {
      currentLang = lang;
      return lang;
    }

    const headerItems = animate
      ? Array.from(document.querySelectorAll('.coast-nav > *, .jx-top > *, header.top > *, header.topbar > *'))
        .filter(el => el.offsetParent !== null)
      : [];
    const headerBefore = headerItems.length ? captureRects(headerItems) : null;

    currentLang = lang;
    root.dataset.lang = lang;
    root.lang = lang === 'en' ? 'en' : 'zh-CN';

    syncDocumentTitle(lang);

    translateSubtree(document.body, lang);
    if (!skipHero) {
      rebuildHeroHeadings(lang, animate);
    }
    syncLangToggleButtons(lang);
    syncDynamicTextObserver(lang === 'en');

    for (const fn of langListeners) {
      try { fn(lang); } catch {}
    }

    if (animate && !isReduced()) {
      if (headerBefore) {
        playFlip(headerBefore, { duration: 280, ease: CSS_CURVES.fluidOut });
      }
      const swapTarget = document.querySelector('.coast-main, .jx-work, .work, main');
      if (swapTarget) {
        swapTarget.classList.remove('jxm-lang-swap');
        void swapTarget.offsetWidth;
        swapTarget.classList.add('jxm-lang-swap');
      }
    }

    if (persist) {
      try { localStorage.setItem(LANG_STORAGE_KEY, lang); } catch {}
    }
    return lang;
  }

  function toggleLang() {
    return setLang(currentLang === 'en' ? 'zh' : 'en', { animate: true, persist: true });
  }

  function createLangButton(extraClass, id) {
    const btn = document.createElement('button');
    btn.type = 'button';
    if (id) btn.id = id;
    btn.className = `jxm-lang-btn ${extraClass}`;
    btn.dataset.jxmLangToggle = '1';
    btn.dataset.lang = currentLang;
    btn.setAttribute('aria-pressed', String(currentLang === 'en'));
    btn.setAttribute('aria-label', currentLang === 'en' ? 'Switch to Chinese (中文)' : 'Switch to English');
    btn.title = currentLang === 'en' ? '切换为中文' : 'Switch to English';

    const globe = ICONS.globe('jxm-lang-globe');
    const track = document.createElement('span');
    track.className = 'jxm-lang-track';
    track.setAttribute('aria-hidden', 'true');
    const thumb = document.createElement('i');
    thumb.className = 'jxm-lang-thumb';
    const zhOpt = document.createElement('span');
    zhOpt.className = 'jxm-lang-opt jxm-lang-opt-zh';
    zhOpt.textContent = '中';
    const enOpt = document.createElement('span');
    enOpt.className = 'jxm-lang-opt jxm-lang-opt-en';
    enOpt.textContent = 'EN';
    track.append(thumb, zhOpt, enOpt);

    const shortLabel = document.createElement('small');
    shortLabel.className = 'jxm-lang-short';
    shortLabel.setAttribute('aria-hidden', 'true');
    shortLabel.textContent = currentLang === 'en' ? '中文' : 'EN';

    btn.append(globe, track, shortLabel);
    btn.addEventListener('click', toggleLang);
    attachLiquidButton(btn);
    return btn;
  }

  function mountLangSwitchers() {
    // 1. Rossi skin navigation bar (present on all 10 sites)
    const coastNav = document.querySelector('.coast-nav');
    if (coastNav && !document.getElementById('coastLang')) {
      coastNav.append(createLangButton('jxm-lang-coast', 'coastLang'));
    }

    // 2. Non-Rossi header (paper / dark / closure)
    const jxTop = document.querySelector('.jx-top');
    const allTop = !jxTop ? document.querySelector('header.top') : null;
    const xhsTopbar = (!jxTop && !allTop) ? document.querySelector('header.topbar') : null;

    if (jxTop && !jxTop.querySelector('[data-jxm-lang-toggle]')) {
      jxTop.append(createLangButton('jxm-lang-top', ''));
    } else if (allTop && !allTop.querySelector('[data-jxm-lang-toggle]')) {
      const themeBtn = allTop.querySelector('#themeBtn');
      const btn = createLangButton('jxm-lang-top', '');
      if (themeBtn) themeBtn.before(btn);
      else allTop.append(btn);
    } else if (xhsTopbar && !xhsTopbar.querySelector('.jxm-lang-top')) {
      xhsTopbar.append(createLangButton('jxm-lang-top coast-hide', ''));
    }
  }

  function initI18n() {
    if (!root || !document.body) return;
    syncDocumentTitle('zh');
    mountLangSwitchers();
    syncLangToggleButtons(currentLang);

    // Translate newly added elements (dialogs, history cards, holiday banner, chat bubbles) when in English.
    registerDynamicScanner(node => {
      if (currentLang === 'en') {
        translateSubtree(node, 'en');
        if (node.id === 'jx-video-save' && dynamicTextObserver) {
          dynamicTextObserver.observe(node, { childList: true, characterData: true, subtree: true });
        }
      }
    });

    // coast.js and pet-chat.js reset placeholder, #welcome, and mascot labels on data-skin switches.
    if (typeof MutationObserver === 'function') {
      new MutationObserver(() => {
        if (currentLang !== 'en') return;
        queueMicrotask(() => {
          if (currentLang !== 'en') return;
          for (const el of document.querySelectorAll('textarea, input[placeholder], #welcome, #clPetBtn, [aria-label*="在线反馈"]')) {
            translateSubtree(el, 'en');
          }
        });
      }).observe(root, { attributes: true, attributeFilter: ['data-skin'] });
    }

    if (currentLang === 'en') {
      setLang('en', { animate: false, persist: false, skipHero: true });
    }
  }

  // Fit the floating chat button in the nearest gap without changing its saved dock.
  function petDockTop(pet, preferred, minTop, form) {
    const left = pet.offsetLeft, right = left + pet.offsetWidth, height = pet.offsetHeight;
    if (!height || right === left) return preferred;
    const blocks = [];
    function avoid(rect, ranges = blocks) {
      if (rect.right > left && rect.left < right && rect.bottom > 0 && rect.top < innerHeight) {
        ranges.push([rect.top - height - 6, rect.bottom + 6]);
      }
    }
    avoid(form);
    // The hub keeps its input above the action row on non-coastal themes.
    for (const field of document.querySelectorAll('#form textarea, #mergeHistoryBtn')) {
      avoid(field.getBoundingClientRect());
    }
    for (const section of document.querySelectorAll('#result, #resultBox, #sites, #jxHist, #historyPanel, #srvCard, #mergeRow, #jxStory')) {
      const box = section.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= innerHeight || box.right <= left || box.left >= right) continue;
      for (const control of section.querySelectorAll('button, a[href], select, summary, video[controls]')) {
        const rect = control.getBoundingClientRect();
        if (control.tagName === 'VIDEO') {
          // Native playback controls sit at the bottom of the preview.
          avoid({ top: Math.max(rect.top, rect.bottom - 54), bottom: rect.bottom, left: rect.left, right: rect.right });
        } else {
          avoid(rect);
        }
      }
    }

    function nearest(ranges) {
      // Each interval rules out a range of top positions. Try both directions.
      ranges.sort((a, b) => a[0] - b[0]);
      let above = preferred, below = preferred;
      for (const [start, end] of ranges) {
        if (below > start && below < end) below = end;
      }
      for (let i = ranges.length - 1; i >= 0; --i) {
        const [start, end] = ranges[i];
        if (above > start && above < end) above = start;
      }
      if (below + height + 8 <= innerHeight &&
          (above < minTop || below - preferred <= preferred - above)) return below;
      return above >= minTop ? above : null;
    }

    // Measure the painted lines, not the full width of a short paragraph.
    // If the screen is packed, keep controls usable before protecting copy.
    const notes = [];
    let lines;
    for (const node of document.querySelectorAll(
      '.hint, #form .muted, .coast-stats, .step, .ins-info, #quotaNote, #errorMsg, ' +
      '.hero > p, .jx-sub, .jx-pills, .jx-copy h1, .hero h1, .coast-hero h1'
    )) {
      const r = node.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight || r.right <= left || r.left >= right) continue;
      lines ??= document.createRange();
      lines.selectNodeContents(node);
      for (const rect of lines.getClientRects()) avoid(rect, notes);
    }
    if (notes.length) {
      const gap = nearest(blocks.concat(notes));
      if (gap !== null) return gap;
    }
    return nearest(blocks) ?? preferred;
  }

  /* ========================================================================
     Public API & Boot
     ======================================================================== */
  const api = {
    version: '4.0.0',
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
    petDockTop,
    i18n: {
      getLang: () => currentLang,
      setLang,
      toggleLang,
      translateText,
    },
  };

  if (typeof globalThis !== 'undefined') {
    globalThis.JxMotion = api;
  }

  function boot() {
    if (!root || !document.body) return;
    currentLang = readSavedLang();
    root.dataset.lang = currentLang;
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
    initI18n();
    startDynamicObserver();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
      boot();
    }
  }
})();
