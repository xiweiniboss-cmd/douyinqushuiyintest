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
      report('save');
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
        report('share');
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

  // A size probe is only a hint. Never join bytes across URLs or weak validators.
  const strong = tag => tag && tag.length <= 512 && /^"[\x21\x23-\x7e]+"$/.test(tag);
  // No referrer, cookie, link, file name or user ID is sent with an event.
  function report(kind, ms = 0) {
    if (window.location?.protocol !== 'https:' || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
    try {
      fetch('https://allfeedback.pages.dev/api/media-event', {
        method:'POST', mode:'cors', keepalive:true, credentials:'omit', referrerPolicy:'no-referrer',
        redirect:'error', body:kind + ',' + Math.min(3600000, Math.max(0, Math.round(ms)))
      }).catch(() => {});
    } catch { /* Telemetry cannot block saving. */ }
  }

  async function readVideo(href, signal, progress, options = {}) {
    const started = Date.now();
    try {
      const blob = await fetchVideo(href,signal,progress,options);
      report(blob ? 'ready' : 'native', Date.now()-started);
      return blob;
    } catch (error) {
      if (!signal.aborted) window.JxParseFetch?.invalidate?.();
      report(signal.aborted ? 'cancel' : 'failed', Date.now()-started);
      throw error;
    }
  }

  // One exact input in this document only. No storage, credentials, verification
  // headers, failure receipts or quota responses are replayed.
  let recent;
  function invalidate() { clearTimeout(recent?.timer); recent = undefined; }
  window.addEventListener('pagehide', invalidate);
  function waitForResult(promise, signal) {
    if (!signal) return promise;
    return new Promise((resolve,reject) => {
      const abort = () => reject(signal.reason || new DOMException('Aborted','AbortError'));
      if (signal.aborted) return abort();
      signal.addEventListener('abort',abort,{once:true});
      promise.then(resolve,reject).finally(() => signal.removeEventListener('abort',abort));
    });
  }
  async function parseFetch(url, init = {}) {
    const method = init.method || 'GET';
    const input = method === 'POST' ? JSON.parse(init.body).url : url;
    const key = JSON.stringify([method,url,input]);
    const previous = recent;
    if (previous && previous.key === key && !previous.signal?.aborted &&
        (!previous.expires || previous.expires > Date.now())) {
      const reuse = !!previous.expires;
      const raw = await waitForResult(previous.result,init.signal);
      if (!raw || recent !== previous || Date.now() >= previous.expires) {
        throw new Error('上次解析没有可复用的结果，请重试');
      }
      report(reuse ? 'reuse' : 'joined');
      return new Response(raw,{headers:{'Content-Type':'application/json','X-Jx-Reuse':'1'}});
    }
    invalidate();
    let finish;
    const current = recent = {key,signal:init.signal,result:new Promise(resolve => { finish = resolve; })};
    let saved;
    try {
      const response = await fetch(url,init);
      if (response.status !== 200 || !/application\/json/i.test(response.headers.get('content-type') || '') ||
          Number(response.headers.get('content-length')) > 262144) return response;
      const reader = response.clone().body?.getReader();
      if (!reader) return response;
      let raw = '', size = 0;
      const decoder = new TextDecoder();
      try {
        for (;;) {
          const {done,value} = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 262144) { reader.cancel().catch(() => {}); return response; }
          raw += decoder.decode(value,{stream:true});
        }
        raw += decoder.decode();
        const j = JSON.parse(raw);
        const good = j && !j.error && !j.receipt && !j.client_fallback &&
          (j.ok === true || ([0,200].includes(j.code) && j.data && j.msg !== 'empty') ||
           (j.ok === undefined && Array.isArray(j.items) && j.items.length));
        if (good && recent === current && !init.signal?.aborted) {
          saved = raw;
          current.expires = Date.now() + 20000;
          current.timer = setTimeout(() => { if (recent === current) invalidate(); },20000);
        }
      } catch { /* Keep the original response for site-specific error handling. */ }
      return response;
    } finally {
      if (!saved && recent === current) invalidate();
      finish(saved);
    }
  }
  window.JxParseFetch = Object.assign(parseFetch,{invalidate});

  async function fetchVideo(href, signal, progress, options = {}) {
    const parallel = Number.isSafeInteger(options.size) && options.size >= 12 * 1048576 &&
      options.size <= limit && strong(options.etag) && !navigator.connection?.saveData &&
      new URL(href, location.href).origin === new URL(location.href).origin;
    let total = parallel ? options.size : 0, tag = parallel ? options.etag : null;
    let received = 0, nextPaint = 0, type, resource, stopped = false;
    const active = new Set();
    const stop = () => {
      stopped = true;
      for (const close of active) close();
    };
    signal.addEventListener('abort', stop, {once:true});

    // Each connection owns its idle timeout, including the wait for headers.
    async function open(start, end) {
      if (signal.aborted || stopped) throw new Error('下载已取消');
      const ctrl = new AbortController();
      let res, reader, timer, done = false;
      function close() {
        clearTimeout(timer);
        active.delete(close);
        if (!done && !ctrl.signal.aborted) {
          try { (reader || res?.body)?.cancel()?.catch(()=>{}); } catch {}
        }
        ctrl.abort();
      }
      function arm() {
        clearTimeout(timer);
        timer = setTimeout(close, options.timeout || 45000);
      }
      active.add(close);
      try {
        arm();
        const headers = end ? {Range:'bytes=' + start + '-' + (end-1), 'If-Range':tag} : {};
        res = await fetch(href, {
          headers, signal:ctrl.signal, credentials:'same-origin', referrerPolicy:'no-referrer',
          cache:options.cache || 'default'
        });
        if (ctrl.signal.aborted) throw new Error('下载超时');
        if (res.status === 410) throw new Error('expired');
        if (start && res.url !== resource) throw new Error('视频地址已变化，请重新下载');
        const mime = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (!res.body?.getReader || (mime && !mime.startsWith('video/') &&
            !['application/octet-stream','binary/octet-stream','application/mp4'].includes(mime)) ||
            (options.accept && !options.accept(mime))) throw new Error('返回的不是视频');
        const encoded = (res.headers.get('content-encoding') || 'identity').toLowerCase() !== 'identity';
        const length = encoded ? null : res.headers.get('content-length');
        const etag = res.headers.get('etag');
        if (length !== null && (!/^\d+$/.test(length) || !Number.isSafeInteger(+length) || +length <= 0))
          throw new Error('文件长度无效');
        if (end && res.status === 206) {
          const expected = 'bytes ' + start + '-' + (end-1) + '/' + total;
          if (encoded || res.headers.get('content-range') !== expected || etag !== tag ||
              (length !== null && +length !== end-start) || (type !== undefined && mime !== type))
            throw new Error('视频版本或分段范围已变化，请重新下载');
        } else if (start === 0 && res.status === 200 && !res.headers.has('content-range')) {
          // A server ignoring the initial Range can still deliver one complete body.
          total = Number(length);
          tag = !encoded && strong(etag) && res.headers.get('accept-ranges') !== 'none' ? etag : null;
        } else {
          throw new Error('下载响应不完整（HTTP ' + res.status + '）');
        }
        if (!start) { type = mime; resource = res.url; }
        return {
          ranged:res.status === 206,
          async drain(chunks, from, until) {
            reader = res.body.getReader();
            let pos = from, nextArm = 0;
            try {
              for (;;) {
                let part;
                try { part = await reader.read(); }
                catch (error) {
                  if (stopped || !until || pos === until) throw error;
                  return pos;
                }
                if (stopped) throw new Error('下载已取消');
                if (ctrl.signal.aborted) {
                  if (!until || pos === until) throw new Error('下载超时');
                  return pos;
                }
                if (part.done) { done = true; return pos; }
                const n = part.value.byteLength;
                if (!n) continue;
                if (received + n > limit && res.status === 200) return null;
                if (until && pos + n > until) throw new Error('视频长度超出范围');
                chunks.push(part.value);
                received += n;
                pos += n;
                const now = Date.now();
                if (now >= nextArm) { arm(); nextArm = now + 80; }
                if (now >= nextPaint || received === total) {
                  nextPaint = now + 80;
                  progress(received, total);
                }
              }
            } finally {
              close();
              reader.releaseLock();
            }
          }
        };
      } catch (error) {
        close();
        throw error;
      }
    }

    // Half-open byte intervals. One recovery per interval, only after actual progress.
    async function segment(start, end, connection) {
      const chunks = [];
      const part = connection || await open(start, end);
      const pos = await part.drain(chunks, start, end);
      if (pos === null) return null;
      if (end && pos < end) {
        if (!tag || pos <= start) throw new Error('视频下载不完整');
        report('retry');
        const retry = await open(pos, end);
        if (await retry.drain(chunks, pos, end) !== end) throw new Error('视频续传不完整');
      }
      return chunks;
    }

    try {
      const split = Math.ceil(total / 3);
      const first = await open(0, split);
      if (total > limit) return null;
      progress(0, total);
      const chunks = first.ranged ? (await Promise.all([
        segment(0, split, first), segment(split, 2 * split), segment(2 * split, total)
      ])).flat() : await segment(0, total, first);
      if (!chunks) return null;
      if (received < 1024 || (total && received !== total)) throw new Error('视频下载不完整');
      const blob = new Blob(chunks, {type:type.startsWith('video/') ? type : 'video/mp4'});
      if (/^\s*[<{\[]/.test(await blob.slice(0, 64).text())) throw new Error('返回的不是视频');
      if (signal.aborted) throw new Error('下载已取消');
      return blob;
    } finally {
      signal.removeEventListener('abort', stop);
      stop();
    }
  }

  async function transfer(ui, href, name, options) {
    const blob = await readVideo(href, ui.controller.signal, (n,total)=>paint(ui,n,total), options);
    if (!blob) return null;
    const extension = {'video/webm': '.webm', 'video/quicktime': '.mov'}[blob.type];
    return new File([blob], extension ? name.replace(/\.mp4$/i, extension) : name, {type:blob.type});
  }

  async function run(ui, urls, name, options, key) {
    const original = urls[0];
    if (options.size > limit) {
      report('native');
      return fallback(ui, original, name, true, true);
    }
    for (const url of urls) {
      let file;
      try {
        file = await transfer(ui, url, name, url === original ? options : {});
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

  window.JxVideoSave = {start, present, reopen, reset, readVideo, report};
})();
