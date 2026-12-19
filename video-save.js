// Video downloads only. Each site keeps its own parser, signed URLs and media policy.
(() => {
  'use strict';
  if (window.JxVideoSave || !window.File || !window.AbortController) return;
  // Load after HTML parsing so the download UI never blocks the first render.
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = '/video-save.css?v=1';
  document.head.append(sheet);
  const apple = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const limit = 100 * 1024 * 1024;
  const bytes = n => n < 1048576 ? Math.ceil(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
  let current;

  function link(href, name) {
    const a = document.createElement('a');
    a.href = href;
    a.download = name;
    a.rel = 'noopener noreferrer';
    if (a.protocol !== 'blob:' && a.origin !== location.origin) a.target = '_blank';
    document.body.append(a);
    a.click();
    a.remove();
  }

  function dialog() {
    const box = document.createElement('dialog');
    box.id = 'jx-video-save';
    box.setAttribute('aria-labelledby', 'jx-video-title');
    box.setAttribute('aria-describedby', 'jx-video-info');
    box.innerHTML = `
      <div class="jx-line">
        <strong id="jx-video-title">正在下载视频</strong>
        <span class="jx-pct"></span>
      </div>
      <progress aria-label="视频下载进度" max="100"></progress>
      <div class="jx-size"></div>
      <div id="jx-video-info" role="status">正在连接视频源…</div>
      <button type="button" class="jx-share" hidden>保存视频</button>
      <button type="button" class="jx-file" hidden>存储到文件</button>
      <button type="button" class="jx-close">取消下载</button>`;
    const get = selector => box.querySelector(selector);
    const ui = {
      box, title: get('strong'), pct: get('.jx-pct'), meter: get('progress'),
      size: get('.jx-size'), info: get('#jx-video-info'), share: get('.jx-share'),
      file: get('.jx-file'), close: get('.jx-close'), controller: new AbortController()
    };
    function dismiss() {
      if (current !== ui) return;
      current = null;
      ui.controller.abort();
      if (box.open && box.close) box.close();
      box.remove();
      // Safari can still be consuming the URL when the sheet is dismissed.
      const url = ui.objectURL;
      if (url) setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    ui.close.onclick = dismiss;
    box.oncancel = event => { event.preventDefault(); dismiss(); };
    box.onclose = dismiss;
    current = ui;
    document.body.append(box);
    if (box.showModal) box.showModal();
    else box.setAttribute('open', '');
    return ui;
  }

  function paint(ui, n, total) {
    if (total > 0) {
      const pct = Math.min(99, Math.floor(n * 100 / total));
      ui.meter.value = pct;
      ui.pct.textContent = pct + '%';
    } else {
      ui.meter.removeAttribute('value');
      ui.pct.textContent = '';
    }
    ui.size.textContent = '已接收 ' + bytes(n) + (total ? ' / ' + bytes(total) : '');
    ui.info.textContent = total ? '请保持此页面打开。' : '正在接收视频，来源未提供文件大小。';
  }

  function ready(ui, file, shareRequested) {
    ui.title.textContent = '视频下载完成';
    ui.meter.value = 100;
    ui.pct.textContent = '100%';
    ui.size.textContent = bytes(file.size) + ' · ' + file.name;
    ui.close.textContent = '关闭';
    ui.file.hidden = false;
    ui.file.onclick = () => {
      if (!ui.objectURL) ui.objectURL = URL.createObjectURL(file);
      link(ui.objectURL, file.name);
      ui.info.textContent = apple
        ? '在「文件」App 的下载目录中打开视频，点分享，再选「存储视频」。'
        : '已请求浏览器保存，请查看下载列表。';
    };
    let canShare = false;
    try {
      canShare = (apple || shareRequested) && !!navigator.share &&
        (!navigator.canShare || navigator.canShare({files: [file]}));
    } catch {}
    if (!canShare) {
      if (apple) {
        ui.info.textContent = '此浏览器不支持分享该视频。先存到「文件」，再打开视频，点分享 → 存储视频。';
      } else {
        ui.file.textContent = '再次保存文件';
        ui.file.click();
      }
      return;
    }
    ui.share.hidden = false;
    if (!apple) ui.share.textContent = '系统分享';
    ui.info.textContent = apple
      ? '点「保存视频」，在系统分享菜单中选择「存储视频」，即可存入相册。'
      : '点「系统分享」选择保存位置。';
    ui.share.onclick = async () => {
      if (ui.share.disabled) return;
      ui.share.disabled = true;
      try {
        // No async work before share(): Safari requires a fresh user gesture.
        await navigator.share({files: [file]});
        ui.info.textContent = '已打开系统分享。请在相册或「文件」中确认是否已保存。';
      } catch (error) {
        ui.info.textContent = error.name === 'AbortError'
          ? '已取消分享。视频仍在本页，可以再次保存。'
          : '请再点一次「' + ui.share.textContent + '」，或改用「存储到文件」。';
      } finally {
        ui.share.disabled = false;
      }
    };
    // Short transfers can finish within the original tap's activation window.
    ui.share.focus();
    if (navigator.userActivation?.isActive) ui.share.click();
  }

  // Integrate with sites that already handle progress, retries or resumable downloads.
  function present(file) {
    if (!apple || current || !file?.size || !file.type.startsWith('video/')) return false;
    ready(dialog(), file, true);
    return true;
  }

  function fallback(ui, href, name, large, requested) {
    ui.title.textContent = large ? '使用浏览器下载' : '无法在站内下载';
    ui.meter.hidden = true;
    ui.pct.textContent = '';
    ui.size.textContent = large ? '视频超过 100 MB，改用浏览器以节省内存。' : '无法读取完整视频，可重试或打开原链接。';
    ui.info.textContent = (requested ? '已请求下载。' : '') + '请在浏览器下载列表查看进度。' +
      (apple ? '下载完成后，在「文件」中打开视频，点分享 → 存储视频。' : '');
    ui.close.textContent = '关闭';
    ui.file.hidden = false;
    ui.file.textContent = requested ? '重新打开链接' : '用浏览器打开';
    ui.file.onclick = () => link(href, name);
    if (requested) ui.file.click();
  }

  async function transfer(ui, href, name) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    const signal = ui.controller.signal;
    signal.addEventListener('abort', abort, {once: true});
    let timer, nextPaint = 0;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(abort, 45000);
    };
    try {
      arm();
      const res = await fetch(href, {
        signal: controller.signal, credentials: 'same-origin', referrerPolicy: 'no-referrer'
      });
      const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (res.status !== 200 || res.headers.has('content-range') || !res.body?.getReader ||
          (type && !type.startsWith('video/') && !['application/octet-stream','binary/octet-stream','application/mp4'].includes(type))) {
        throw new Error('Invalid response');
      }
      const encoding = res.headers.get('content-encoding');
      const total = encoding && encoding !== 'identity' ? 0 : Number(res.headers.get('content-length')) || 0;
      if (total > limit) return null;
      paint(ui, 0, total);
      const reader = res.body.getReader();
      const chunks = [];
      let received = 0;
      for (;;) {
        const {value, done} = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > limit) return null;
        if (total && received > total) throw new Error('Length mismatch');
        chunks.push(value);
        if (Date.now() >= nextPaint) {
          arm();
          nextPaint = Date.now() + 80;
          paint(ui, received, total);
        }
      }
      if (received < 1024 || (total && received !== total)) throw new Error('Incomplete');
      const mime = type.startsWith('video/') ? type : 'video/mp4';
      const extension = {'video/webm': '.webm', 'video/quicktime': '.mov'}[mime];
      const file = new File(chunks, extension ? name.replace(/\.mp4$/i, extension) : name, {type: mime});
      if (/^\s*[<{\[]/.test(await file.slice(0, 64).text())) throw new Error('Invalid media');
      return file;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      abort();
    }
  }

  async function run(ui, urls, name, options) {
    const original = urls[0];
    if (options.size > limit) return fallback(ui, original, name, true, true);
    for (const url of urls) {
      let file;
      try {
        file = await transfer(ui, url, name);
      } catch {
        if (current !== ui) return;
        continue;
      }
      if (current !== ui) return;
      if (!file) return fallback(ui, original, name, true, false);
      return ready(ui, file, options.share);
    }
    fallback(ui, original, name, false, false);
    ui.share.hidden = false;
    ui.share.textContent = '重试下载';
    ui.share.onclick = () => { ui.close.click(); start(urls, name, options); };
  }

  function start(input, name, options = {}) {
    const urls = Array.isArray(input) ? input : [input];
    if (current) return true;
    if (!urls.length || !urls.every(value => {
      try {
        if (typeof value !== 'string' || !value.trim()) return false;
        const url = new URL(value, location.href);
        return (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === location.origin)) &&
          !url.username && !url.password;
      } catch { return false; }
    })) return false;
    run(dialog(), urls, name, options);
    return true;
  }

  window.JxVideoSave = {start, present};
})();
