// Keep the original form, validation, result areas and event listeners across palette changes.
(() => {
    const root = document.documentElement;
    const select = selector => document.querySelector(selector);
    const work = select('.jx-work, #form, main.wrap > .card, .page > .box, .wrap > .card');
    const input = work.querySelector('textarea');
    const paste = work.querySelector('#pasteBtn,#btnPaste,#paste-btn,#paste');
    const parse = work.querySelector('#parseBtn,#btnParse,#goBtn,#parse-btn,#go');
    // Some parsers replace the button text while resolving a link.
    function drawShutter() {
      if (root.dataset.skin === 'rossi' && !parse.querySelector('svg')) {
        parse.insertAdjacentHTML('afterbegin', `<svg class="ico aperture" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10"/>
          <path d="M13.2 2.1 7.4 12m13.7-4.1H9.7m10.2 10.2L14.3 8m-3.5 13.9 5.8-9.9M2.9 16h11.4M4.1 5.9 9.7 16"/>
        </svg>`);
      }
    }
    new MutationObserver(drawShutter).observe(parse, {childList:true});
    const clear = work.querySelector('#btnClear,#clearBtn');
    const placeholder = input.placeholder;
    const welcome = select('#welcome');
    const greeting = welcome?.textContent;
    const main = select('.coast-main');
    const header = document.createElement('div');
    header.innerHTML = `        <div class="coast-label">
          <label class="link-label" for="linkInput"><span class="coast-only"><svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="m10 13 4-4m-6 1-3 3a4.3 4.3 0 0 0 6 6l3-3m-4-8 3-3a4.3 4.3 0 0 1 6 6l-3 3"/></svg></span>作品分享链接</label>
          <button class="coast-only" id="coastHelp" type="button" aria-controls="coastGuide" aria-expanded="false">如何复制链接<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1.5 1-1.5 1.5-1.5 2.5m0 3v.1"/></svg></button>
        </div>
        <p id="coastGuide" class="coast-only" hidden>打开作品，点击分享按钮，选择「复制链接」，再回到这里粘贴。也可以直接复制浏览器地址栏中的链接。</p>
`;
    header.querySelector('label').htmlFor = input.id;
    const instructions = work.querySelector('.coast-instructions');
    if (instructions) header.querySelector('#coastGuide').textContent = instructions.textContent.trim();
    const shell = document.createElement('div');
    shell.className = 'input-shell';
    const tools = document.createElement('div');
    tools.className = 'input-tools';
    shell.append(tools);
    header.append(shell);
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.id = 'coastClear';
    reset.textContent = '清空';
    reset.onclick = () => {
      input.value = '';
      input.dispatchEvent(new Event('input', {bubbles:true}));
      input.focus();
    };
    const stats = document.createElement('div');
    stats.className = 'coast-stats';
    const counters = ['.jx-count','.jx-quota','#quotaNote','header .ver'].map(select).filter(Boolean);
    const restore = [];
    function place(node, parent, before = null) {
      const mark = document.createComment('original position');
      node.before(mark);
      // Preserve active verification frames in browsers with state-preserving moves.
      if (parent.moveBefore) parent.moveBefore(node, before);
      else parent.insertBefore(node, before);
      restore.push(() => {
        if (mark.parentNode.moveBefore) mark.parentNode.moveBefore(node, mark);
        else mark.before(node);
        mark.remove();
      });
    }
    function layout() {
      const active = root.dataset.skin === 'rossi';
      if (welcome) welcome.textContent = active ? '你好呀，我是洛茜！解析或保存遇到了问题？把作品链接和截图发在这里，站长看到后会回复你。' : greeting;
      if (active === work.classList.contains('work-card')) return;
      work.classList.toggle('work-card', active);
      input.classList.toggle('coast-entry', active);
      parse.classList.toggle('coast-go', active);
      if (!active) {
        restore.reverse().forEach(undo => undo());
        restore.length = 0;
        parse.querySelector('.aperture')?.remove();
        header.remove();
        stats.remove();
        input.placeholder = placeholder;
        return;
      }
      input.placeholder = '粘贴抖音链接或分享文字…';
      drawShutter();
      place(work, main);
      work.prepend(header);
      place(input, shell, tools);
      if (clear) place(clear, tools);
      else tools.append(reset);
      place(paste, tools);
      place(parse, work, header.nextSibling);
      if (counters.length) {
        work.append(stats);
        counters.forEach(node => place(node, stats));
      }
    }
    layout();
    const scene = select('.coast-scene');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const portrait = select('#coastPortrait');
    const film = portrait.parentElement;
    // 首屏先用静态图。省流量或弱网时不下载装饰视频。
    let filmReady = false;
    function scheduleFilm() {
      setTimeout(() => {
        filmReady = true;
        syncFilm();
      }, 3000);
    }
    if (document.readyState === 'complete') scheduleFilm();
    else window.addEventListener('load', scheduleFilm, { once: true });
    const canAnimate = () => {
      const net = navigator.connection;
      return !net || (!net.saveData && !['slow-2g', '2g', '3g'].includes(net.effectiveType));
    };
    const shouldPlay = () => filmReady && canAnimate() && root.dataset.skin === 'rossi' &&
      scene.classList.contains('has-breeze') &&
      !scene.classList.contains('out-of-view') && !document.hidden;
    function syncFilm() {
      if (!shouldPlay()) {
        portrait.pause();
        return;
      }
      // Avoid fetching the movie for static themes and reduced-motion visits.
      if (!portrait.hasAttribute('src')) {
        // 用户已经开始处理链接时，先让出带宽，清空后再播放。
        if (input.value.trim()) return;
        portrait.muted = true;
        portrait.src = matchMedia('(max-width: 850px)').matches
          ? portrait.dataset.mobileSrc : portrait.dataset.src;
      }
      if (!portrait.paused || portrait.error) return;
      portrait.play().catch(error => {
        if (error.name === 'NotAllowedError') {
          document.addEventListener('pointerup', syncFilm, { once: true });
        }
      });
    }
    portrait.addEventListener('playing', () => film.classList.add('is-ready'));
    portrait.addEventListener('error', () => film.classList.remove('is-ready'));
    document.addEventListener('visibilitychange', syncFilm);
    input.addEventListener('input', () => {
      if (!input.value && !portrait.hasAttribute('src')) syncFilm();
    });
    function syncMotionPreference() {
      scene.classList.toggle('has-breeze', !reduce.matches);
      syncFilm();
    }
    syncMotionPreference();
    reduce.addEventListener?.('change', syncMotionPreference);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        scene.classList.toggle('out-of-view', !entry.isIntersecting);
        syncFilm();
      }).observe(film);
    }

    new MutationObserver(() => {
      layout();
      syncFilm();
    }).observe(root, { attributes: true, attributeFilter: ['data-skin'] });
    header.querySelector('#coastHelp').onclick = event => {
      const guide = header.querySelector('#coastGuide');
      guide.hidden = !guide.hidden;
      event.currentTarget.setAttribute('aria-expanded', String(!guide.hidden));
    };
    const shortcut = select('#coastHistory');
    if (shortcut) shortcut.onclick = () => {
      const target = document.getElementById(shortcut.getAttribute('aria-controls'));
      if (target.matches('button')) return target.click();
      const toggle = select('#jxhToggle');
      if (toggle && toggle.getAttribute('aria-expanded') !== 'true') toggle.click();
      toggle?.focus({ preventScroll: true });
      target.scrollIntoView({block:'start'});
    };
    select('#coastSkins').onclick = () => {
      select('#skins :checked')?.focus({ preventScroll: true });
      select('#skins').scrollIntoView({ block:'center' });
    };
    const chat = select('#coastChat');
    if (chat) chat.onclick = () => {
      if (select('#openFeedback')) select('#openFeedback').click();
      else window.__clOpenChat();
    };

})();
