// Christmas 2026 • Beijing time, through the end of New Year's Day.
(() => {
  const start = Date.parse('2026-12-25T00:00:00+08:00');
  const end = Date.parse('2027-01-02T00:00:00+08:00');
  const key = 'christmas-2026:hide';
  let timer, host, dialog;
  // Keep the quota icon separate. Only the dialog draws a trail of dots.
  function prepareInk(svg, dialog) {
    const path = svg.querySelector('path');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const count = 288;
    let frame, dots, lights;
    function circle(radius) {
      const node = document.createElementNS(svg.namespaceURI, 'circle');
      node.setAttribute('r', radius);
      svg.appendChild(node);
      return node;
    }
    function place(node, x, y) {
      node.setAttribute('cx', x);
      node.setAttribute('cy', y);
    }
    function build() {
      // Sample once at equal arc lengths. Both passes use this same closed path.
      const step = path.getTotalLength() / count;
      const points = Array.from({length: count}, (_, i) => path.getPointAtLength(step * i));
      dots = points.map(({x, y}, i) => {
        const next = points[(i + 1) % count];
        const nx = (y - next.y) / step, ny = (next.x - x) / step;
        const angle = i * 2.4;
        const radius = Math.sqrt(((i * 101) % count + 1) / count);
        // Stagger three rows across the stroke, varying the edges slightly.
        const lane = i % 3 - 1;
        const offset = lane * 1.02 + 0.22 * Math.sin(i * 7.7);
        const node = circle((lane ? 0.35 : 0.46) + 0.09 * Math.cos(i * 4.7));
        return {node, x, y, nx, ny, offset,
          dx: Math.cos(angle) * radius, dy: Math.sin(angle) * radius};
      });
      lights = Array.from({length: 54}, (_, i) => {
        const tail = i / 54;
        const node = circle((0.67 - 0.31 * tail) * (1 + 0.18 * Math.cos(i * 4)));
        node.setAttribute('fill', '#fff');
        return {node, lag: 0.19 * tail, offset: Math.sin(i * 2.4) * (0.65 + tail)};
      });
    }
    function trace(turns) {
      for (const light of lights) {
        const t = turns - light.lag;
        if (t < 0) continue;
        if (!light.active) {
          light.node.removeAttribute('visibility');
          light.active = true;
        }
        const index = (t % 1) * count;
        const i = Math.floor(index);
        const a = dots[i], b = dots[(i + 1) % count];
        const offset = light.offset + 0.24 * Math.sin(12 * Math.PI * t);
        const mix = index - i;
        place(light.node, a.x + (b.x - a.x) * mix + (a.nx + (b.nx - a.nx) * mix) * offset,
                          a.y + (b.y - a.y) * mix + (a.ny + (b.ny - a.ny) * mix) * offset);
      }
    }
    dialog.addEventListener('close', () => {
      if (!dialog.open) cancelAnimationFrame(frame);
    });
    return () => {
      dialog.showModal();
      cancelAnimationFrame(frame);
      if (!dots) build();
      for (const light of lights) {
        light.active = false;
        light.node.setAttribute('visibility', 'hidden');
      }
      const startTime = performance.now();
      let settled = 0;
      function draw(now) {
        if (!dialog.open) return;
        const elapsed = now - startTime;
        if (reduced.matches) {
          for (const light of lights) light.node.setAttribute('visibility', 'hidden');
          for (const d of dots) place(d.node, d.x + d.nx * d.offset, d.y + d.ny * d.offset);
          return;
        }
        if (settled < count) {
          const spread = Math.max(0, 1 - elapsed / 760) ** 2;
          const progress = (elapsed - 760) / 1540;
          const pen = dots[Math.floor(Math.max(0, progress) * count) % count];
          for (let i = settled; i < count; i++) {
            const d = dots[i];
            if (i / count <= progress) {
              place(d.node, d.x + d.nx * d.offset, d.y + d.ny * d.offset);
              settled++;
            } else {
              place(d.node, pen.x + d.dx * (37 * spread + 1.72),
                            pen.y + d.dy * (12 * spread + 1.72));
            }
          }
        }
        if (elapsed >= 2300) trace((elapsed - 2300) / 2400);
        frame = requestAnimationFrame(draw);
      }
      draw(startTime);
    };
  }

  function mount() {
    document.documentElement.classList.add('holiday-active');
    host = document.createElement('div');
    host.id = 'christmas-2026';
    const root = host.attachShadow({mode:'open'});
    const curve = 'M22 12C17 5 14 3 10 3C-1 3 -1 21 10 21C18 21 26 3 34 3C45 3 45 21 34 21C30 21 27 19 22 12Z';
    const loop = `<svg class="loop" aria-hidden="true" viewBox="0 0 44 24"><path pathLength="100" d="${curve}"/><path class="glint" pathLength="100" d="${curve}"/></svg>`;
    root.innerHTML = `
      <style>
        :host{all:initial;display:block;position:relative;z-index:40;font:14px/1.5 system-ui,sans-serif;color:#352657}
        *{box-sizing:border-box}
        .bar{background:#f4efff;border-bottom:1px solid #ded3fa;padding:env(safe-area-inset-top) 14px 0}
        .inner,button,label,.quota{display:flex;align-items:center}
        .inner{max-width:1040px;margin:auto;justify-content:space-between;min-height:48px;gap:6px}
        button{font:inherit;font-weight:600;cursor:pointer;justify-content:center;border:0;color:inherit;min-height:44px;background:none;padding:0;gap:6px}
        button:focus-visible,input:focus-visible{outline:3px solid #9670ed;outline-offset:2px}
        .quota{white-space:nowrap;font-weight:550;font-size:clamp(13px,3.7vw,15px)}
        .loop{width:35px;fill:none;stroke:#b294fa;stroke-width:4;stroke-linecap:round}
        .glint{stroke:#faf5ff;stroke-width:2.2;stroke-dasharray:12 88;animation:holiday-flow 2.4s linear infinite}
        @keyframes holiday-flow{from{stroke-dashoffset:0}to{stroke-dashoffset:-100}}
        @media(prefers-reduced-motion:reduce){.glint{display:none}}
        .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
        dialog{margin:auto;padding:0;width:min(360px,92vw);max-height:90dvh;border:0;border-radius:24px;text-align:center;background:#fff;color:#31244a;box-shadow:0 18px 72px #140c3640}
        dialog::backdrop{background:#18132c85;backdrop-filter:blur(4px)}
        .art{position:relative;padding:28px 0 16px;background:radial-gradient(ellipse at top,#dfd2ff,transparent 76%)}
        .ink{width:min(112px,35vw);overflow:visible;fill:#ae8df6}
        .art:before,.art:after{content:"✦";color:#9871e7;display:inline-block;vertical-align:top;margin:0 13px;font-size:18px}
        .art:after{margin-top:24px;font-size:13px}
        h2{font-size:23px;line-height:1.35;margin:0 0 11px}
        p{margin:4px 20px;font-size:15px}
        .date{font-size:13px;color:#6a627b}
        label{min-height:46px;justify-content:center;gap:6px;cursor:pointer;margin-top:8px}
        input{accent-color:#7550ca;width:17px;height:17px;margin:0}
        .ok{background:#7046c2;color:white;border-radius:14px;width:calc(100% - 44px);margin:0 auto 22px;font-size:16px;min-height:48px}
        @media(max-height:400px){
          .art{padding:8px 0 4px}
          .ink{width:58px}
          .art:after{margin-top:10px}
          h2{font-size:20px;margin-bottom:6px}
          label{margin-top:2px}
          .ok{margin-bottom:10px}
        }
        @media(prefers-color-scheme:dark){
          .bar,dialog{background:#251e37;color:#f5f0ff;border-color:#403452}
          .art{background:radial-gradient(ellipse at top,#50387a,transparent 76%)}
          .date{color:#d1c4e9}
          .loop{stroke:#c5a8ff}
          .ink{fill:#c5a8ff}
        }
      </style>
      <div class="bar"><div class="inner">
        <button type="button" aria-haspopup="dialog"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h5l12-5v16L8 15H3zM8 9v6m-3 0 2 6h4l-2-6"/></svg>公告</button>
        <span class="quota">今日可解析次数：<span class="sr">∞</span>${loop}</span>
      </div></div>
      <dialog aria-labelledby="title" aria-describedby="benefit deadline">
        <div class="art" aria-hidden="true">
          <svg class="ink" viewBox="0 0 44 24"><path fill="none" d="${curve}"/></svg>
        </div>
        <h2 id="title">圣诞快乐！</h2>
        <p id="benefit">圣诞福利开启，全站用户不限解析次数。</p>
        <p id="deadline" class="date">截至 2027 年 1 月 1 日 23:59（北京时间）</p>
        <label><input type="checkbox">不再显示</label>
        <button type="button" class="ok">知道了</button>
      </dialog>`;
    dialog = root.querySelector('dialog');
    const check = root.querySelector('input');
    const open = root.querySelector('button');
    const show = prepareInk(root.querySelector('.ink'), dialog);
    open.onclick = show;
    root.querySelector('.ok').onclick = () => dialog.close();
    try { check.checked = localStorage.getItem(key) === '1'; } catch {}
    check.onchange = () => {
      try {
        if (check.checked) localStorage.setItem(key, '1');
        else localStorage.removeItem(key);
      } catch {}
    };
    document.getElementById('holiday-slot').appendChild(host);
    if (!check.checked) show();
  }
  function sync() {
    clearTimeout(timer);
    const now = Date.now();
    if (now >= start && now < end) {
      if (!host) mount();
    } else if (host) {
      dialog.close();
      host.remove();
      document.documentElement.classList.remove('holiday-active');
      host = null;
    }
    if (now < end) timer = setTimeout(sync, Math.min(2147483647, (now < start ? start : end) - now));
  }
  addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
})();
