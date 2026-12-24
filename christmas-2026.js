// Christmas 2026 • Beijing time, through the end of New Year's Day.
(() => {
  const start = Date.parse('2026-12-25T00:00:00+08:00');
  const end = Date.parse('2027-01-02T00:00:00+08:00');
  const key = 'christmas-2026:hide';
  let timer, host, dialog, style;
  function mount() {
    host = document.createElement('div');
    host.id = 'christmas-2026';
    const root = host.attachShadow({mode:'open'});
    style = document.createElement('style');
    style.textContent = '.jx-quota, .quota-chip, #quotaNote {display:none!important}';
    document.head.append(style);
    const loop = '<svg class="loop" aria-hidden="true" viewBox="0 0 44 24"><path pathLength="100" d="M22 12C17 5 14 3 10 3C-1 3 -1 21 10 21C18 21 26 3 34 3C45 3 45 21 34 21C30 21 27 19 22 12Z"/><path class="glint" pathLength="100" d="M22 12C17 5 14 3 10 3C-1 3 -1 21 10 21C18 21 26 3 34 3C45 3 45 21 34 21C30 21 27 19 22 12Z"/></svg>';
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
        .loop{width:35px;fill:none;stroke:#b294fa;stroke-width:4;stroke-linecap:round;filter:drop-shadow(0 1px 2px #8857ec40)}
        .glint{stroke:#e8dbff;stroke-dasharray:12 88;animation:orbit 2.4s linear infinite}
        @keyframes orbit{to{stroke-dashoffset:-100}}
        @media(prefers-reduced-motion:reduce){.glint{display:none}}
        .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
        dialog{margin:auto;padding:0;width:min(360px,92vw);max-height:90dvh;border:0;border-radius:24px;text-align:center;background:#fff;color:#31244a;box-shadow:0 18px 72px #140c3640}
        dialog::backdrop{background:#18132c85;backdrop-filter:blur(4px)}
        .art{position:relative;padding:28px 0 16px;background:radial-gradient(ellipse at top,#dfd2ff,transparent 76%)}
        .art .loop{width:90px;stroke:#ae8df6;stroke-width:3.3}
        .art:before,.art:after{content:"✦";color:#9871e7;display:inline-block;vertical-align:top;margin:0 13px;font-size:18px}
        .art:after{margin-top:24px;font-size:13px}
        h2{font-size:23px;line-height:1.35;margin:0 0 11px}
        p{margin:4px 20px;font-size:15px}
        .date{font-size:13px;color:#6a627b}
        label{min-height:46px;justify-content:center;gap:6px;cursor:pointer;margin-top:8px}
        input{accent-color:#7550ca;width:17px;height:17px;margin:0}
        .ok{background:#7046c2;color:white;border-radius:14px;width:calc(100% - 44px);margin:0 auto 22px;font-size:16px;min-height:48px}
        @media(prefers-color-scheme:dark){
          .bar,dialog{background:#251e37;color:#f5f0ff;border-color:#403452}
          .art{background:radial-gradient(ellipse at top,#50387a,transparent 76%)}
          .date{color:#d1c4e9}
          .loop,.art .loop{stroke:#c5a8ff}
        }
      </style>
      <div class="bar"><div class="inner">
        <button type="button" aria-haspopup="dialog"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h5l12-5v16L8 15H3zM8 9v6m-3 0 2 6h4l-2-6"/></svg>公告</button>
        <span class="quota">今日可解析次数：<span class="sr">∞</span>${loop}</span>
      </div></div>
      <dialog aria-labelledby="title" aria-describedby="benefit deadline">
        <div class="art">${loop}</div>
        <h2 id="title">圣诞快乐！</h2>
        <p id="benefit">圣诞福利开启，全站用户不限解析次数。</p>
        <p id="deadline" class="date">截至 2027 年 1 月 1 日 23:59（北京时间）</p>
        <label><input type="checkbox">不再显示</label>
        <button type="button" class="ok">知道了</button>
      </dialog>`;
    dialog = root.querySelector('dialog');
    const check = root.querySelector('input');
    const open = root.querySelector('button');
    open.onclick = () => dialog.showModal();
    root.querySelector('.ok').onclick = () => dialog.close();
    try { check.checked = localStorage.getItem(key) === '1'; } catch {}
    check.onchange = () => {
      try {
        if (check.checked) localStorage.setItem(key, '1');
        else localStorage.removeItem(key);
      } catch {}
    };
    document.body.prepend(host);
    if (!check.checked) dialog.showModal();
  }
  function sync() {
    clearTimeout(timer);
    const now = Date.now();
    if (now >= start && now < end) {
      if (!host) mount();
    } else if (host) {
      dialog.close();
      host.remove();
      style.remove();
      host = null;
    }
    if (now < end) timer = setTimeout(sync, Math.min(2147483647, (now < start ? start : end) - now));
  }
  addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
})();
