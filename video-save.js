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
  let current, pending;

  function reset() {
    current?.dismiss();
    if (pending?.button) {
      pending.button.onclick = null;
      pending.button.remove();
    }
    pending = null;
  }
  window.addEventListener('pagehide', reset);

  // start() owns a single file. present() leaves ownership with the page.
  function remember(key, file, options) {
    const entry = {key, file, share: options.share};
    pending = entry;
    if (!options.trigger) return;
    const button = entry.button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn';
    button.textContent = '再次保存视频（无需重新下载）';
    button.onclick = () => {
      if (pending === entry && !current) ready(dialog(), entry.file, entry.share, reset);
    };
    options.trigger.after(button);
  }

  // Keep the URL usable for Safari for one minute after the most recent tap.
  function fileURL(ui, file) {
    const url = ui.objectURL || (ui.objectURL = URL.createObjectURL(file));
    clearTimeout(ui.revoke);
    ui.revoke = setTimeout(() => {
      URL.revokeObjectURL(url);
      ui.objectURL = null;
    }, 60000);
    return url;
  }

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
      <button type="button" class="jx-discard" hidden>丢弃已下载文件</button>
      <button type="button" class="jx-close">取消下载</button>`;
    const get = selector => box.querySelector(selector);
    const ui = {
      box, title: get('strong'), pct: get('.jx-pct'), meter: get('progress'),
      size: get('.jx-size'), info: get('#jx-video-info'), share: get('.jx-share'),
      file: get('.jx-file'), discard: get('.jx-discard'), close: get('.jx-close'), controller: new AbortController()
    };
    function dismiss() {
      if (current !== ui) return;
      current = null;
      ui.controller.abort();
      if (box.open && box.close) box.close();
      box.remove();
      ui.file.onclick = ui.share.onclick = ui.discard.onclick = null;
    }
    ui.dismiss = dismiss;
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

  function ready(ui, file, shareRequested, discard) {
    if (discard) {
      ui.discard.hidden = false;
      ui.discard.onclick = () => {
        if (current !== ui) return;
        ui.dismiss();
        discard();
      };
    }
    ui.title.textContent = '视频下载完成';
    ui.meter.value = 100;
    ui.pct.textContent = '100%';
    ui.size.textContent = bytes(file.size) + ' · ' + file.name;
    ui.close.textContent = '关闭';
    ui.file.hidden = false;
    ui.file.onclick = () => {
      if (current !== ui) return;
      link(fileURL(ui, file), file.name);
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
      if (current !== ui || ui.share.disabled) return;
      ui.share.disabled = true;
      try {
        // No async work before share(): Safari requires a fresh user gesture.
        await navigator.share({files: [file]});
        if (current !== ui) return;
        ui.info.textContent = '系统分享已返回。请在相册或「文件」中确认是否已保存。';
      } catch (error) {
        if (current !== ui) return;
        ui.info.textContent = error?.name === 'AbortError'
          ? '已取消分享。视频仍在本页，可以再次保存。'
          : '请再点一次「' + ui.share.textContent + '」，或改用「存储到文件」。';
      } finally {
        if (current === ui) ui.share.disabled = false;
      }
    };
    // Short transfers can finish within the original tap's activation window.
    ui.share.focus();
    if (navigator.userActivation?.isActive) ui.share.click();
  }

  // Integrate with sites that already handle progress, retries or resumable downloads.
  function present(file, discard) {
    if (!apple || current || !file?.size || !file.type.startsWith('video/')) return false;
    reset();
    ready(dialog(), file, true, discard);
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
    let reader, res, doneReading = false;
    const abort = () => {
      if (controller.signal.aborted) return;
      if (!doneReading) {
        try { (reader || res?.body)?.cancel()?.catch(() => {}); } catch {}
      }
      controller.abort();
    };
    const signal = ui.controller.signal;
    signal.addEventListener('abort', abort, {once: true});
    let timer, nextPaint = 0;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(abort, 45000);
    };
    try {
      arm();
      res = await fetch(href, {
        signal: controller.signal, credentials: 'same-origin', referrerPolicy: 'no-referrer'
      });
      if (controller.signal.aborted) throw new Error('Cancelled');
      const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (res.status !== 200 || res.headers.has('content-range') || !res.body?.getReader ||
          (type && !type.startsWith('video/') && !['application/octet-stream','binary/octet-stream','application/mp4'].includes(type))) {
        throw new Error('Invalid response');
      }
      const encoding = res.headers.get('content-encoding');
      const length = encoding && encoding !== 'identity' ? null : res.headers.get('content-length');
      const total = Number(length);
      if (length !== null && !(total > 0)) throw new Error('Invalid length');
      if (total > limit) return null;
      paint(ui, 0, total);
      reader = res.body.getReader();
      const chunks = [];
      let received = 0;
      for (;;) {
        const {value, done} = await reader.read();
        if (controller.signal.aborted) throw new Error('Cancelled');
        if (done) { doneReading = true; break; }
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
      if (controller.signal.aborted) throw new Error('Cancelled');
      return file;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      abort();
      reader?.releaseLock();
    }
  }

  async function run(ui, urls, name, options, key) {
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
      if (!file) return fallback(ui, url, name, true, false);
      remember(key, file, options);
      return ready(ui, file, options.share, reset);
    }
    fallback(ui, original, name, false, false);
    ui.share.hidden = false;
    ui.share.textContent = '重试下载';
    ui.share.onclick = () => {
      if (current !== ui) return;
      ui.dismiss();
      start(urls, name, options);
    };
  }

  // A probe can finish after the first click and change the page's download route.
  function reopen(input, name) {
    if (!pending) return false;
    const urls = Array.isArray(input) ? input : [input];
    if (pending.key !== JSON.stringify([urls, name])) return false;
    if (!current) ready(dialog(), pending.file, pending.share, reset);
    return true;
  }

  function start(input, name, options = {}) {
    const urls = Array.isArray(input) ? input.slice() : [input];
    if (!urls.length || !urls.every(value => {
      try {
        if (typeof value !== 'string' || !value.trim()) return false;
        const url = new URL(value, location.href);
        return (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === location.origin)) &&
          !url.username && !url.password;
      } catch { return false; }
    })) return false;
    if (reopen(urls, name)) return true;
    const key = JSON.stringify([urls, name]);
    if (current?.key === key) return true;
    reset();
    const ui = dialog();
    ui.key = key;
    run(ui, urls, name, options, key);
    return true;
  }

  window.JxVideoSave = {start, present, reopen, reset};
})();
