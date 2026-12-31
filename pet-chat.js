/* 洛茜、可露希尔桌宠 + 在线反馈共用前端组件（含发送前人机验证与安全加固，各解析站统一引用） */
(function () {
  'use strict';
  if (window.__cl_pet_chat_mounted) return;
  window.__cl_pet_chat_mounted = true;

  var scriptEl = document.currentScript;
  var SITE = (scriptEl && scriptEl.getAttribute('data-site')) || 'site';
  var INPUT_ID = (scriptEl && scriptEl.getAttribute('data-input')) || 'urlInput';
  var SESS_KEY = 'cl_chat_sess_' + SITE + '_v1';
  var POS_KEY = 'cl_pet_pos_' + SITE + '_v1';
  var PET_ASSET_PATH = '/api/pet/';
  var PET_ASSET_VERSION = '?v=3';
  var LINES = [
    '博士，遇到什么问题了吗？',
    '解析卡壳还是保存不了？跟我说说，我帮你接通站长！',
    'Hello~ 博士，需要在线联系站长排查问题吗？',
    '设备出故障了？点下面直接连线，工程部随时待命！',
  ];

  var CSS = [
    '#clPetWrap,#clChatWrap,#clImgZoom,#clToast{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;}',
    '#clPetWrap *,#clChatWrap *,#clImgZoom *{box-sizing:border-box;}',
    '#clPetWrap{position:fixed;right:12px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:42;display:flex;flex-direction:column;align-items:flex-end;pointer-events:none;}',
    '#clPetWrap.is-left{align-items:flex-start;}',
    '#clPetWrap.is-dragging{will-change:transform;}',
    '.cl-prompt{pointer-events:auto;position:relative;width:min(264px,calc(100vw - 28px));margin-bottom:8px;padding:12px 14px;border-radius:16px;border:1px solid var(--jx-line-strong,var(--line-strong,rgba(31,27,22,.22)));background:var(--jx-card,var(--card,#fbf7eb));color:var(--jx-text,var(--text,#1f1b16));box-shadow:0 12px 32px rgba(31,27,22,.16);animation:clPop .22s cubic-bezier(.16,1,.3,1) both;transform-origin:bottom right;}',
    '#clPetWrap.is-left .cl-prompt{transform-origin:bottom left;}',
    '.cl-prompt[hidden]{display:none !important;}',
    '@keyframes clPop{from{opacity:0;transform:translateY(8px) scale(.94);}to{opacity:1;transform:none;}}',
    '.cl-prompt::after{content:"";position:absolute;right:36px;bottom:-6px;width:12px;height:12px;background:var(--jx-card,var(--card,#fbf7eb));border-right:1px solid var(--jx-line-strong,var(--line-strong,rgba(31,27,22,.22)));border-bottom:1px solid var(--jx-line-strong,var(--line-strong,rgba(31,27,22,.22)));transform:rotate(45deg);}',
    '#clPetWrap.is-left .cl-prompt::after{right:auto;left:36px;}',
    '.cl-prompt-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;}',
    '.cl-prompt-name{font-size:12px;font-weight:700;color:var(--jx-accent,var(--brand,#d3123a));letter-spacing:.02em;}',
    '.cl-prompt-x{width:24px;height:24px;border:none;border-radius:50%;background:transparent;color:var(--jx-muted,var(--muted,#8a7f70));display:grid;place-items:center;cursor:pointer;padding:0;font-size:16px;line-height:1;}',
    '.cl-prompt-x:hover{background:var(--jx-raised,var(--raised,#f1e9d5));color:var(--jx-text,var(--text,#1f1b16));}',
    '.cl-prompt-text{margin:0 0 10px;font-size:14px;line-height:21px;color:var(--jx-text,var(--text,#1f1b16));}',
    '.cl-prompt-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;}',
    '.cl-online-tag{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--jx-muted,var(--muted,#8a7f70));}',
    '.cl-online-tag i{width:7px;height:7px;border-radius:50%;background:#c28a2c;flex:none;display:inline-block;}',
    '.cl-online-tag.on{color:#1f6f4a;}',
    '.cl-online-tag.on i{background:#22a06b;box-shadow:0 0 0 3px rgba(34,160,107,.2);}',
    '.cl-prompt-cta{height:32px;padding:0 13px;border:none;border-radius:999px;background:var(--jx-accent,var(--brand,#d3123a));color:#fff;font:600 13px/1 inherit;cursor:pointer;white-space:nowrap;box-shadow:0 4px 12px rgba(211,18,58,.26);transition:transform .12s,opacity .15s;}',
    '.cl-prompt-cta:hover{opacity:.92;}',
    '.cl-prompt-cta:active{transform:scale(.96);}',
    '#clPetBtn{pointer-events:auto;position:relative;padding:0;border:none;background:transparent;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;display:grid;place-items:center;transition:transform .16s;}',
    '#clPetBtn:active{cursor:grabbing;transform:scale(.96);}',
    '.cl-pet-visual{display:block;width:108px;height:auto;max-height:108px;object-fit:contain;pointer-events:none;}',
    '.cl-pet-visual[hidden]{display:none !important;}',
    '#clPetWrap.is-dragging #clPetBtn{transition:none;transform:none;}',
    '#clPetFallback{display:inline-flex;align-items:center;justify-content:center;height:42px;padding:0 16px;border-radius:999px;border:1px solid var(--jx-line-strong,var(--line-strong,rgba(31,27,22,.22)));background:var(--jx-card,var(--card,#fbf7eb));color:var(--jx-text,var(--text,#1f1b16));box-shadow:0 8px 24px rgba(31,27,22,.12);font:600 14px/1 inherit;}',
    '#clPetFallback[hidden]{display:none !important;}',
    '#clPetBadge{position:absolute;top:2px;right:4px;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:#e11d48;color:#fff;font:700 11px/18px ui-monospace,monospace;text-align:center;box-shadow:0 2px 8px rgba(225,29,72,.45);border:2px solid var(--jx-card,var(--card,#fbf7eb));pointer-events:none;}',
    '#clPetBadge[hidden]{display:none !important;}',
    '@media (max-width:560px){.cl-pet-visual{width:86px;max-height:86px;}}',
    '#clChatWrap{display:none;position:fixed;inset:0;z-index:80;}',
    '#clChatWrap.show{display:block;}',
    '#clChatWrap .cl-backdrop{position:absolute;inset:0;background:rgba(31,27,22,.38);}',
    '#clChatWrap .cl-sheet{position:absolute;left:0;right:0;bottom:0;max-width:600px;margin:0 auto;display:flex;flex-direction:column;height:min(640px,88vh);max-height:88vh;overflow:hidden;background:var(--jx-card,var(--card,#fbf7eb));color:var(--jx-text,var(--text,#1f1b16));border-radius:16px 16px 0 0;box-shadow:0 -8px 28px rgba(31,27,22,.16);animation:clChatUp .26s cubic-bezier(.16,1,.3,1) both;}',
    '@keyframes clChatUp{from{transform:translateY(100%);}to{transform:none;}}',
    '.cl-chat-head{display:flex;align-items:center;gap:10px;padding:14px 16px 12px;border-bottom:1px solid var(--jx-line,var(--line,rgba(31,27,22,.12)));background:var(--jx-card,var(--card,#fbf7eb));flex:none;}',
    '.cl-chat-head-info{min-width:0;flex:1;}',
    '.cl-chat-head-info h3{margin:0;font-size:16px;font-weight:600;line-height:22px;color:var(--jx-text,var(--text,#1f1b16));}',
    '.cl-chat-head-sub{margin-top:2px;}',
    '.cl-chat-x{width:36px;height:36px;flex:none;display:grid;place-items:center;border-radius:10px;border:1px solid var(--jx-line,var(--line,rgba(31,27,22,.12)));background:transparent;color:var(--jx-text-2,var(--text-2,#5c5347));padding:0;cursor:pointer;}',
    '.cl-chat-x:hover{background:var(--jx-raised,var(--raised,#f1e9d5));color:var(--jx-text,var(--text,#1f1b16));}',
    '.cl-chat-msgs{flex:1;min-height:0;overflow-y:auto;padding:14px 14px 12px;display:flex;flex-direction:column;gap:10px;background:var(--jx-bg,var(--bg,#f4eedc));}',
    '.cl-msg{display:flex;flex-direction:column;max-width:82%;}',
    '.cl-msg.is-user{align-self:flex-end;align-items:flex-end;}',
    '.cl-msg.is-admin,.cl-msg.is-sys{align-self:flex-start;align-items:flex-start;}',
    '.cl-bub{padding:9px 13px;border-radius:14px;font-size:14px;line-height:21px;white-space:pre-wrap;word-break:break-word;}',
    '.cl-msg.is-user .cl-bub{background:var(--jx-text,var(--text,#1f1b16));color:#f4eedc;border-bottom-right-radius:4px;}',
    '.cl-msg.is-admin .cl-bub,.cl-msg.is-sys .cl-bub{background:var(--jx-card,var(--card,#fbf7eb));color:var(--jx-text,var(--text,#1f1b16));border:1px solid var(--jx-line,var(--line,rgba(31,27,22,.12)));border-bottom-left-radius:4px;}',
    '.cl-msg.is-sys .cl-bub{border-style:dashed;color:var(--jx-text-2,var(--text-2,#5c5347));font-size:13px;}',
    '.cl-c-img,.cl-c-vid{display:block;max-width:210px;max-height:220px;border-radius:9px;margin-top:6px;object-fit:cover;border:1px solid var(--jx-line,var(--line,rgba(31,27,22,.12)));}',
    '.cl-c-img{cursor:zoom-in;}',
    '.cl-c-vid{background:#000;}',
    '.cl-bub .cl-c-img:first-child,.cl-bub .cl-c-vid:first-child{margin-top:0;}',
    '.cl-c-meta{margin-top:3px;font-size:11px;color:var(--jx-muted,var(--muted,#8a7f70));padding:0 4px;}',
    '.cl-chat-quick,.cl-chat-pick{display:flex;align-items:center;gap:8px;padding:8px 14px 0;background:var(--jx-card,var(--card,#fbf7eb));flex:none;}',
    '.cl-chat-quick[hidden],.cl-chat-pick[hidden],.cl-chat-ts[hidden]{display:none !important;}',
    '.cl-chat-ts{padding:8px 14px 2px;background:var(--jx-card,var(--card,#fbf7eb));border-top:1px solid var(--jx-line,var(--line,rgba(31,27,22,.12)));flex:none;display:flex;flex-direction:column;align-items:center;gap:4px;}',
    '.cl-chat-ts-tip{font-size:12px;color:var(--jx-muted,var(--muted,#8a7f70));align-self:flex-start;}',
    '.cl-chat-ts-box{min-height:66px;width:100%;display:flex;justify-content:center;align-items:center;}',
    '.cl-quick-btn{height:28px;padding:0 10px;border-radius:999px;border:1px solid var(--jx-line-strong,var(--line-strong,rgba(31,27,22,.22)));background:var(--jx-bg,var(--bg,#f4eedc));color:var(--jx-text-2,var(--text-2,#5c5347));font-size:12px;cursor:pointer;}',
    '.cl-quick-btn:hover{background:var(--jx-raised,var(--raised,#f1e9d5));}',
    '.cl-chat-pick img{width:40px;height:40px;border-radius:8px;object-fit:cover;border:1px solid var(--jx-line,var(--line,rgba(31,27,22,.12)));}',
    '.cl-chat-pick img[hidden]{display:none !important;}',
    '.cl-chat-pick span{flex:1;min-width:0;font-size:12px;color:var(--jx-muted,var(--muted,#8a7f70));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '.cl-chat-pick button{border:none;background:var(--jx-raised,var(--raised,#f1e9d5));color:var(--jx-text-2,var(--text-2,#5c5347));border-radius:8px;height:26px;padding:0 10px;font-size:12px;cursor:pointer;}',
    '.cl-compose{display:flex;align-items:flex-end;gap:8px;padding:10px 14px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--jx-line,var(--line,rgba(31,27,22,.12)));background:var(--jx-card,var(--card,#fbf7eb));flex:none;}',
    '.cl-img-btn{width:40px;height:40px;flex:none;display:grid;place-items:center;border-radius:10px;border:1px solid var(--jx-line-strong,var(--line-strong,rgba(31,27,22,.22)));background:var(--jx-bg,var(--bg,#f4eedc));color:var(--jx-text-2,var(--text-2,#5c5347));padding:0;cursor:pointer;}',
    '.cl-img-btn:hover{background:var(--jx-raised,var(--raised,#f1e9d5));}',
    '#clChatInput{flex:1;min-height:40px;max-height:112px;padding:9px 12px;border-radius:10px;border:1px solid var(--jx-line-strong,var(--line-strong,rgba(31,27,22,.22)));background:var(--jx-bg,var(--bg,#f4eedc));color:var(--jx-text,var(--text,#1f1b16));font:inherit;font-size:14px;line-height:20px;resize:none;outline:none;}',
    '#clChatInput:focus{border-color:var(--jx-accent,var(--brand,#d3123a));}',
    '#clChatSendBtn{height:40px;padding:0 16px;border:none;border-radius:10px;background:var(--jx-accent,var(--brand,#d3123a));color:#fff;font:600 14px/1 inherit;flex:none;cursor:pointer;}',
    '#clChatSendBtn:disabled{opacity:.6;cursor:not-allowed;}',
    '@media (min-width:720px){#clChatWrap .cl-sheet{left:auto;right:24px;bottom:24px;width:min(410px,calc(100vw - 48px));margin:0;border-radius:18px;box-shadow:0 18px 50px rgba(31,27,22,.18);animation:clChatCard .24s cubic-bezier(.16,1,.3,1) both;}@keyframes clChatCard{from{transform:translateY(24px) scale(.97);opacity:0;}to{transform:none;opacity:1;}}}',
    '@media (prefers-reduced-motion:reduce){#clPetWrap .cl-prompt,#clChatWrap .cl-sheet{animation:none;}#clPetBtn,.cl-prompt-cta{transition:none;}#clPetBtn:active,.cl-prompt-cta:active{transform:none;}}',
    '#clImgZoom{display:none;position:fixed;inset:0;z-index:95;background:rgba(20,18,15,.92);align-items:center;justify-content:center;padding:24px;}',
    '#clImgZoom.show{display:flex;}',
    '#clImgZoom img{max-width:100%;max-height:86vh;object-fit:contain;border-radius:8px;}',
    '#clImgZoom button{position:absolute;top:14px;right:14px;width:40px;height:40px;border:none;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font-size:22px;cursor:pointer;}',
    '#clToast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:#1f1b16;color:#f4eedc;font-size:13px;line-height:20px;padding:8px 16px;border-radius:10px;z-index:99;display:none;max-width:88vw;text-align:center;}',
  ].join('\n');

  function mount() {
    var st = document.createElement('style');
    st.id = 'cl-pet-chat-style';
    st.textContent = CSS;
    document.head.appendChild(st);

    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div id="clPetWrap">' +
        '<div class="cl-prompt" id="clPetPrompt" role="dialog" aria-label="可露希尔提示" aria-describedby="clPromptText" hidden>' +
          '<div class="cl-prompt-top"><span class="cl-prompt-name">可露希尔 · 工程部</span><button type="button" class="cl-prompt-x" id="clPromptClose" aria-label="收起提示">×</button></div>' +
          '<p class="cl-prompt-text" id="clPromptText">博士，遇到什么问题了吗？</p>' +
          '<div class="cl-prompt-foot">' +
            '<span class="cl-online-tag" id="clPromptOnline"><i aria-hidden="true"></i><span>检测状态…</span></span>' +
            '<button type="button" class="cl-prompt-cta" id="clOpenChatBtn" aria-haspopup="dialog" aria-controls="clChatWrap">我需要反馈</button>' +
          '</div>' +
        '</div>' +
        '<button type="button" id="clPetBtn" aria-haspopup="dialog" aria-controls="clPetPrompt" aria-expanded="false" aria-label="点击可露希尔发起在线反馈" title="点击可露希尔在线反馈（可拖拽移动）">' +
          '<img id="clPetImg" class="cl-pet-visual" width="324" height="274" alt="可露希尔">' +
          '<canvas id="clPetStill" class="cl-pet-visual" hidden aria-hidden="true"></canvas>' +
          '<span id="clPetFallback" hidden>在线反馈</span>' +
          '<span id="clPetBadge" hidden>0</span>' +
        '</button>' +
      '</div>' +
      '<div id="clChatWrap">' +
        '<div class="cl-backdrop" id="clChatBackdrop"></div>' +
        '<div class="cl-sheet" role="dialog" aria-modal="true" aria-labelledby="clChatTitle">' +
          '<div class="cl-chat-head">' +
            '<div class="cl-chat-head-info">' +
              '<h3 id="clChatTitle">在线反馈</h3>' +
              '<div class="cl-chat-head-sub"><span class="cl-online-tag" id="clChatOnlineTag"><i aria-hidden="true"></i><span>正在连线…</span></span></div>' +
            '</div>' +
            '<button type="button" class="cl-chat-x" id="clChatCloseBtn" aria-label="关闭对话"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
          '</div>' +
          '<div class="cl-chat-msgs" id="clChatMsgs" aria-live="polite"></div>' +
          '<div class="cl-chat-quick" id="clChatQuick" hidden><button type="button" class="cl-quick-btn" id="clAttachLinkBtn">+ 附带当前解析链接</button></div>' +
          '<div class="cl-chat-pick" id="clChatPick" hidden><img id="clPickImg" alt="待发附件"><span id="clPickName"></span><button type="button" id="clPickClear">移除</button></div>' +
          '<div class="cl-chat-ts" id="clChatTsWrap" hidden>' +
            '<div class="cl-chat-ts-tip" id="clChatTsTip">发送前请完成人机验证</div>' +
            '<div class="cl-chat-ts-box" id="clChatTsBox"></div>' +
          '</div>' +
          '<form class="cl-compose" id="clChatForm" novalidate>' +
            '<button type="button" class="cl-img-btn" id="clImgBtn" aria-label="发送图片或视频" title="发送图片或视频（支持直接粘贴截图）"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg></button>' +
            '<input type="file" id="clImgInput" accept="image/png,image/jpeg,image/gif,image/webp,image/heic,image/heif,image/avif,image/bmp,video/mp4,video/quicktime,video/webm,video/ogg,video/x-matroska,video/x-m4v,video/3gpp" hidden>' +
            '<textarea id="clChatInput" rows="1" maxlength="2000" placeholder="请输入反馈的问题......"></textarea>' +
            '<button type="submit" id="clChatSendBtn">发送</button>' +
          '</form>' +
        '</div>' +
      '</div>' +
      '<div id="clImgZoom"><button type="button" id="clImgZoomClose" aria-label="关闭大图">×</button><img id="clImgZoomPic" alt="大图预览"></div>' +
      '<div id="clToast" role="status"></div>';

    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);

    var $c = function (id) { return document.getElementById(id); };
    var petWrap = $c('clPetWrap');
    var petBtn = $c('clPetBtn');
    var petImg = $c('clPetImg');
    var petStill = $c('clPetStill');
    var petFallback = $c('clPetFallback');
    var petBadge = $c('clPetBadge');
    var promptBox = $c('clPetPrompt');
    var promptText = $c('clPromptText');
    var promptOnline = $c('clPromptOnline');
    var chatWrap = $c('clChatWrap');
    var chatOnlineTag = $c('clChatOnlineTag');
    var chatMsgs = $c('clChatMsgs');
    var chatInput = $c('clChatInput');
    var chatSendBtn = $c('clChatSendBtn');
    var chatPick = $c('clChatPick');
    var chatPickImg = $c('clPickImg');
    var chatPickName = $c('clPickName');
    var chatQuick = $c('clChatQuick');
    var chatTsWrap = $c('clChatTsWrap');
    var chatTsTip = $c('clChatTsTip');
    var chatTsBox = $c('clChatTsBox');
    var imgZoom = $c('clImgZoom');
    var imgZoomPic = $c('clImgZoomPic');
    var toastEl = $c('clToast');

    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.style.display = 'block';
      clearTimeout(toastEl._t);
      toastEl._t = setTimeout(function () { toastEl.style.display = 'none'; }, 3000);
    }

    function getDeviceId() {
      try {
        return localStorage.getItem('jx_device_uuid') || localStorage.getItem('device_id') || localStorage.getItem('ks_device') || '';
      } catch (e) { return ''; }
    }

    function getCurrentUrlInput() {
      var el = document.getElementById(INPUT_ID) || document.getElementById('urlInput') || document.getElementById('linkInput');
      return (el && el.value || '').trim();
    }

    var sess = null;
    try {
      var raw = JSON.parse(localStorage.getItem(SESS_KEY) || 'null');
      if (raw && typeof raw.sessionId === 'string' && typeof raw.token === 'string') sess = raw;
    } catch (e) {}

    var lineIdx = 0;
    var chatOpen = false;
    var petOpenedChat = false;
    var humanRequired = true;
    var humanVerified = false;
    var lastMsgId = 0;
    var renderedIds = {};
    var pollTimer = null;
    var statusTimer = null;
    var petClipTimer = null;
    var petClipRequest = 0;
    var sending = false;
    var pickFile = null;
    var pickUrl = '';
    var petMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var idlePetUrl;
    var petClips = Object.create(null);

    /* ---------- Cloudflare Turnstile 人机验证（发消息前） ---------- */
    var tsKeyP = null;
    var tsScriptP = null;
    var tsWid = null;
    var tsToken = '';
    var tsWaiters = [];

    function flushTsWaiters(ok, val) {
      var list = tsWaiters;
      tsWaiters = [];
      list.forEach(function (pair) { ok ? pair[0](val) : pair[1](val); });
    }

    function fetchTurnstileKey() {
      if (!tsKeyP) {
        tsKeyP = fetch('/api/turnstile-key', { cache: 'no-store' })
          .then(function (r) { return r.json(); })
          .then(function (j) { return (j && j.ok && j.siteKey) ? String(j.siteKey).trim() : ''; })
          .catch(function () { tsKeyP = null; return ''; });
      }
      return tsKeyP;
    }

    function loadTurnstileScript() {
      if (window.turnstile && typeof window.turnstile.render === 'function') return Promise.resolve();
      if (!tsScriptP) {
        tsScriptP = new Promise(function (resolve, reject) {
          var existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
          if (existing) {
            var waited = 0;
            var iv = setInterval(function () {
              if (window.turnstile && typeof window.turnstile.render === 'function') { clearInterval(iv); resolve(); return; }
              waited += 150;
              if (waited >= 15000) { clearInterval(iv); tsScriptP = null; reject(new Error('人机验证组件加载超时，请刷新重试')); }
            }, 150);
            return;
          }
          var s = document.createElement('script');
          s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
          s.async = true;
          s.onload = function () { resolve(); };
          s.onerror = function () { tsScriptP = null; reject(new Error('人机验证组件加载失败，请检查网络后重试')); };
          document.head.appendChild(s);
        });
      }
      return tsScriptP;
    }

    function hideTurnstileBox() {
      chatTsWrap.hidden = true;
    }

    function ensureTurnstileWidget() {
      return fetchTurnstileKey().then(function (key) {
        if (!key) return '';
        chatTsWrap.hidden = false;
        return loadTurnstileScript().then(function () {
          if (tsWid === null) {
            tsToken = '';
            chatTsTip.textContent = '发送前请完成人机验证';
            tsWid = window.turnstile.render(chatTsBox, {
              sitekey: key,
              theme: ['paper','rossi'].includes(document.documentElement.dataset.skin) ? 'light' : 'dark',
              language: 'zh-cn',
              callback: function (t) {
                tsToken = t || '';
                chatTsTip.textContent = '人机验证已通过，可以发送消息';
                flushTsWaiters(true, tsToken);
              },
              'error-callback': function () {
                tsToken = '';
                chatTsTip.textContent = '人机验证出错，请点下方重试';
                flushTsWaiters(false, new Error('人机验证未通过，请重新勾选后再发'));
                return true;
              },
              'expired-callback': function () {
                tsToken = '';
                chatTsTip.textContent = '验证已过期，请重新完成人机验证';
                try { window.turnstile.reset(tsWid); } catch (e) {}
              },
            });
          }
          return key;
        });
      });
    }

    function resetTurnstileWidget() {
      tsToken = '';
      if (tsWid !== null && window.turnstile) {
        try { window.turnstile.reset(tsWid); } catch (e) {}
      }
    }

    function getTurnstileToken() {
      return ensureTurnstileWidget().then(function (key) {
        if (!key) return '';
        var cur = tsToken;
        if (!cur && tsWid !== null && window.turnstile) {
          try { cur = window.turnstile.getResponse(tsWid) || ''; } catch (e) {}
        }
        if (cur) return cur;
        return new Promise(function (resolve, reject) {
          var timer = setTimeout(function () {
            reject(new Error('请先完成输入框上方的人机验证后再发送'));
          }, 90000);
          tsWaiters.push([
            function (v) { clearTimeout(timer); resolve(v); },
            function (err) { clearTimeout(timer); reject(err); },
          ]);
        });
      });
    }

    function saveSess(s) {
      sess = s;
      try {
        if (s) localStorage.setItem(SESS_KEY, JSON.stringify(s));
        else localStorage.removeItem(SESS_KEY);
      } catch (e) {}
    }

    petImg.addEventListener('error', function () {
      if (petImg.getAttribute('src') !== idlePetUrl) {
        petImg.src = idlePetUrl;
        return;
      }
      petImg.hidden = true;
      petStill.hidden = true;
      petFallback.hidden = false;
    });

    function updatePetMotion() {
      if (!petImg.naturalWidth || petImg.getAttribute('src') !== idlePetUrl) return;
      if (petMotion.matches) {
        var context = petStill.getContext('2d');
        if (context) {
          petStill.width = petImg.naturalWidth;
          petStill.height = petImg.naturalHeight;
          // Canvas uses the default frame of an animated image.
          context.drawImage(petImg, 0, 0);
          petStill.hidden = false;
          petImg.hidden = true;
          return;
        }
      }
      petImg.hidden = false;
      petStill.hidden = true;
    }
    petImg.addEventListener('load', function () {
      petFallback.hidden = true;
      updatePetMotion();
    });
    function showIdlePet() {
      if (petImg.getAttribute('src') !== idlePetUrl) petImg.src = idlePetUrl;
      else updatePetMotion();
    }
    function resetPetClip() {
      petClipRequest++;
      clearTimeout(petClipTimer);
      showIdlePet();
    }
    if (petMotion.addEventListener) petMotion.addEventListener('change', resetPetClip);
    else petMotion.addListener(resetPetClip);

    function loadPetClip(clip) {
      if (!petClips[clip]) {
        petClips[clip] = new Promise(function (resolve, reject) {
          var img = new Image();
          img.onload = function () { resolve(img); };
          img.onerror = reject;
          img.src = PET_ASSET_PATH + clip + PET_ASSET_VERSION;
        }).catch(function () {
          delete petClips[clip];
        });
      }
      return petClips[clip];
    }

    function isRossi() {
      return document.documentElement.dataset.skin === 'rossi';
    }

    // Keep the same button, drag position and feedback session across skins.
    function syncPet() {
      var coast = isRossi();
      var chatButton = $c('coastChat');
      if (chatButton) (coast ? chatButton : petBtn).appendChild(petBadge);
      closePrompt();
      var welcome = chatMsgs.querySelector('.cl-welcome');
      if (welcome) welcome.textContent = welcomeText();
      var name = coast ? '洛茜' : '可露希尔';
      petBtn.title = '点击' + name + '在线反馈（可拖拽移动）';
      promptBox.setAttribute('aria-label', name + '提示');
      promptBox.querySelector('.cl-prompt-name').textContent = coast ? '洛茜' : '可露希尔 · 工程部';
      $c('clOpenChatBtn').textContent = coast ? '在线反馈' : '我需要反馈';
      petImg.alt = name;
      updatePetLabel();
      // Keep idle rendering static. Interaction clips are fetched on demand.
      var url = coast ? '/rossi-pet.svg?v=3' : '/closure-pet.webp';
      if (url !== idlePetUrl) {
        // Invalidate late WebP preloads and interaction timers before changing characters.
        petImg.hidden = petStill.hidden = petFallback.hidden = true;
        idlePetUrl = url;
        resetPetClip();
      }
      avoidControls();
    }
    var showPet = $c('showPet');
    if (showPet) {
      var visibleKey = 'cl_pet_visible_' + SITE + '_v1';
      function setPetVisible(visible) {
        showPet.checked = visible;
        petWrap.style.display = visible ? '' : 'none';
        if (visible) avoidControls();
        else closePrompt();
      }
      var visible = true;
      try { visible = localStorage.getItem(visibleKey) !== 'off'; } catch (e) {}
      setPetVisible(visible);
      showPet.onchange = function () {
        setPetVisible(showPet.checked);
        try { localStorage.setItem(visibleKey, showPet.checked ? 'on' : 'off'); } catch (e) {}
      };
      $c('petSetting').hidden = false;
    }
    syncPet();
    new MutationObserver(syncPet).observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin'] });

    function playPetClip(clip, ms) {
      if (isRossi() || petMotion.matches || document.hidden) return;
      var request = ++petClipRequest;
      loadPetClip(clip).then(function (img) {
        if (!img || request !== petClipRequest || document.hidden) return;
        clearTimeout(petClipTimer);
        petImg.src = img.getAttribute('src');
        petClipTimer = setTimeout(showIdlePet, ms);
      });
    }

    function formatLastSeen(minutes) {
      if (minutes < 1) return '站长刚刚在线';
      if (minutes < 60) return '站长 ' + minutes + ' 分钟前在线';
      if (minutes < 1440) return '站长 ' + Math.floor(minutes / 60) + ' 小时前在线';
      return '站长 ' + Math.floor(minutes / 1440) + ' 天前在线';
    }

    function paintOnline(status) {
      var on = !!status.adminOnline;
      var minutes = status.adminLastSeenMinutesAgo;
      var label = '站长暂离 · 留言后上线必回';
      if (on) label = '站长在线 · 可实时回复';
      else if (Number.isFinite(minutes) && minutes >= 0) label = formatLastSeen(minutes);
      [promptOnline, chatOnlineTag].forEach(function (el) {
        if (!el) return;
        el.classList.toggle('on', on);
        var sp = el.querySelector('span');
        var shortAway = el === promptOnline && isRossi() && !on && !Number.isFinite(minutes);
        var text = shortAway ? '站长暂离，可以留言' : label;
        if (sp && sp.textContent !== text) sp.textContent = text;
      });
    }

    function updatePetLabel() {
      var name = isRossi() ? '洛茜' : '可露希尔';
      petBtn.setAttribute('aria-label', name + '，在线反馈' + (petBadge.hidden ? '' : '，有新回复'));
    }

    function setUnreadBadge(n) {
      if (n > 0 && !chatOpen) {
        petBadge.textContent = n > 99 ? '99+' : String(n);
        petBadge.hidden = false;
        petBtn.dataset.unread = petBadge.textContent;
      } else {
        petBadge.hidden = true;
        delete petBtn.dataset.unread;
      }
      updatePetLabel();
    }

    function fmtChatTime(ms) {
      if (!ms) return '';
      try {
        var d = new Date(ms);
        var p = function (n) { return n < 10 ? '0' + n : String(n); };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
      } catch (e) { return ''; }
    }

    function welcomeText() {
      return document.documentElement.dataset.skin === 'rossi'
        ? '你好呀，我是洛茜！解析或保存遇到了问题？把' + (SITE === 'xhs' ? '笔记' : '作品') + '链接和截图发在这里，站长看到后会回复你。'
        : '博士好！我是可露希尔。遇到解析失败、保存不了或还有水印，直接发文字或截图就行——站长在线时会实时回复你，暂离时也会保存为留言，回头上线就能看到回复！';
    }

    function addWelcome() {
      if (chatMsgs.querySelector('.is-sys')) return;
      var row = document.createElement('div');
      row.className = 'cl-msg is-sys';
      var bub = document.createElement('div');
      bub.className = 'cl-bub';
      bub.classList.add('cl-welcome');
      bub.textContent = welcomeText();
      row.appendChild(bub);
      chatMsgs.appendChild(row);
    }

    // 不再在图片/视频 URL 中拼接明文 token，由服务端下发的 HttpOnly 同源 Cookie 鉴权
    function fileUrl(attKey) {
      if (!sess || !attKey) return '';
      return '/api/chat/file?key=' + encodeURIComponent(attKey) + '&sid=' + encodeURIComponent(sess.sessionId);
    }

    function appendMsg(m) {
      if (renderedIds[m.id]) return false;
      renderedIds[m.id] = 1;
      if (m.id > lastMsgId) lastMsgId = m.id;
      var isAdmin = m.sender === 'admin';
      var row = document.createElement('div');
      row.className = 'cl-msg ' + (isAdmin ? 'is-admin' : 'is-user');
      var bub = document.createElement('div');
      bub.className = 'cl-bub';
      if (m.body) {
        var t = document.createElement('div');
        t.textContent = m.body;
        bub.appendChild(t);
      }
      if (m.attKey) {
        var src = fileUrl(m.attKey);
        if (/^video\//i.test(m.attType || '')) {
          var vid = document.createElement('video');
          vid.className = 'cl-c-vid';
          vid.src = src;
          vid.controls = true;
          vid.preload = 'metadata';
          vid.setAttribute('playsinline', '');
          bub.appendChild(vid);
        } else {
          var img = document.createElement('img');
          img.className = 'cl-c-img';
          img.src = src;
          img.alt = m.attName || '截图';
          img.loading = 'lazy';
          img.addEventListener('click', function () {
            imgZoomPic.src = src;
            imgZoom.classList.add('show');
          });
          bub.appendChild(img);
        }
      }
      row.appendChild(bub);
      var meta = document.createElement('div');
      meta.className = 'cl-c-meta';
      meta.textContent = (isAdmin ? '站长' : '我') + (m.createdAt ? ' · ' + fmtChatTime(m.createdAt) : '');
      row.appendChild(meta);
      chatMsgs.appendChild(row);
      return true;
    }

    function scrollBottom(force) {
      var near = chatMsgs.scrollHeight - chatMsgs.scrollTop - chatMsgs.clientHeight < 120;
      if (force || near) chatMsgs.scrollTop = chatMsgs.scrollHeight;
    }

    function clearPick() {
      if (pickUrl) { try { URL.revokeObjectURL(pickUrl); } catch (e) {} }
      pickFile = null;
      pickUrl = '';
      $c('clImgInput').value = '';
      chatPick.hidden = true;
      chatPickImg.removeAttribute('src');
    }

    function setPick(file) {
      if (!file) return;
      var t = String(file.type || '').toLowerCase().split(';')[0].trim();
      var isImg = /^image\/(png|jpe?g|pjpeg|gif|webp|heic|heif|avif|bmp)$/.test(t);
      var isVid = /^video\/(mp4|quicktime|webm|ogg|x-matroska|x-m4v|3gpp2?)$/.test(t);
      if (!isImg && !isVid) { showToast('只支持发送常见格式的图片和视频'); return; }
      if (file.size > 20 * 1024 * 1024) { showToast('单个文件不能超过 20MB'); return; }
      clearPick();
      pickFile = file;
      pickUrl = URL.createObjectURL(file);
      chatPickImg.hidden = isVid;
      if (!isVid) chatPickImg.src = pickUrl;
      chatPickName.textContent = (file.name || (isVid ? '视频' : '截图')) + ' (' + Math.max(1, Math.round(file.size / 1024)) + ' KB)';
      chatPick.hidden = false;
    }

    async function refreshStatus(announce) {
      try {
        var u = '/api/chat/status' + (sess ? '?sessionId=' + encodeURIComponent(sess.sessionId) : '');
        var hdr = sess ? { 'X-Chat-Token': sess.token } : {};
        var r = await fetch(u, { headers: hdr, cache: 'no-store', credentials: 'same-origin' });
        var j = await r.json().catch(function () { return null; });
        if (!j || !j.ok) return;
        paintOnline(j);
        if (typeof j.humanRequired === 'boolean') humanRequired = j.humanRequired;
        if (typeof j.humanVerified === 'boolean') humanVerified = j.humanVerified;
        if (chatOpen) {
          if (humanRequired && !humanVerified) ensureTurnstileWidget().catch(function () {});
          else hideTurnstileBox();
        }
        if (sess && j.exists === false) {
          saveSess(null); lastMsgId = 0; renderedIds = {}; humanVerified = !humanRequired; setUnreadBadge(0); return;
        }
        var unread = Number(j.unreadUser) || 0;
        setUnreadBadge(unread);
        if (unread > 0 && !chatOpen && announce && document.documentElement.dataset.skin !== 'rossi') {
          showPrompt('博士，站长回复你啦！快点开看看～');
          playPetClip('happy.webp', 3000);
        }
      } catch (e) {}
    }

    async function pollMessages(initial) {
      if (!sess) { refreshStatus(false); return; }
      try {
        var r = await fetch('/api/chat/messages?sessionId=' + encodeURIComponent(sess.sessionId) + '&afterId=' + lastMsgId, {
          headers: { 'X-Chat-Token': sess.token },
          cache: 'no-store',
          credentials: 'same-origin',
        });
        var j = await r.json().catch(function () { return null; });
        if (!j || !j.ok) {
          if (r.status === 403) { saveSess(null); lastMsgId = 0; renderedIds = {}; humanVerified = false; }
          return;
        }
        paintOnline(j);
        if (j.exists === false) { saveSess(null); lastMsgId = 0; renderedIds = {}; humanVerified = false; return; }
        var gotAdmin = false, added = false;
        (j.messages || []).forEach(function (m) {
          if (appendMsg(m)) { added = true; if (m.sender === 'admin') gotAdmin = true; }
        });
        setUnreadBadge(0);
        if (added) {
          scrollBottom(initial);
          if (!initial && gotAdmin) playPetClip('happy.webp', 2800);
        }
      } catch (e) {}
    }

    function startChatPoll() {
      clearTimeout(pollTimer);
      if (!chatOpen) return;
      pollTimer = setTimeout(async function () {
        if (chatOpen && !document.hidden) await pollMessages(false);
        startChatPoll();
      }, 2500);
    }

    function openChat(prefill) {
      closePrompt();
      chatOpen = true;
      setUnreadBadge(0);
      addWelcome();
      chatQuick.hidden = !/https?:\/\//i.test(getCurrentUrlInput());
      if (prefill && !chatInput.value.trim()) chatInput.value = prefill;
      chatWrap.classList.add('show');
      document.body.style.overflow = 'hidden';
      refreshStatus(false);
      if (sess) pollMessages(true);
      if (humanRequired && !humanVerified) {
        ensureTurnstileWidget().catch(function () {});
      }
      startChatPoll();
      setTimeout(function () { chatInput.focus(); }, 60);
    }

    function closeChat() {
      chatOpen = false;
      clearTimeout(pollTimer);
      chatWrap.classList.remove('show');
      document.body.style.overflow = '';
      if (petOpenedChat) petBtn.focus({ preventScroll: true });
      petOpenedChat = false;
    }

    async function sendMsg() {
      if (sending) return;
      var text = chatInput.value.trim();
      if (!text && !pickFile) { chatInput.focus(); return; }
      sending = true;
      chatSendBtn.disabled = true;
      var usedTs = false;
      try {
        var turnstileToken = '';
        if (humanRequired && !humanVerified) {
          chatSendBtn.textContent = '验证中…';
          try {
            turnstileToken = await getTurnstileToken();
            usedTs = !!turnstileToken;
          } catch (ve) {
            showToast((ve && ve.message) || '请先完成人机验证后再发送');
            return;
          }
        }
        chatSendBtn.textContent = '发送中…';
        var headers = {};
        if (sess) headers['X-Chat-Token'] = sess.token;
        if (turnstileToken) headers['X-Turnstile-Token'] = turnstileToken;
        if (typeof window.jxParseHeaders === 'function') {
          var extra = window.jxParseHeaders();
          if (extra && extra['X-Device-Fp']) headers['X-Device-Fp'] = extra['X-Device-Fp'];
        }
        var dev = getDeviceId();
        var init = { method: 'POST', headers: headers, credentials: 'same-origin' };
        if (pickFile) {
          var fd = new FormData();
          if (sess) { fd.append('sessionId', sess.sessionId); fd.append('token', sess.token); }
          fd.append('body', text);
          fd.append('page', location.href);
          if (dev) fd.append('deviceId', dev);
          if (turnstileToken) fd.append('cf-turnstile-response', turnstileToken);
          fd.append('image', pickFile, pickFile.name || 'file');
          init.body = fd;
        } else {
          headers['Content-Type'] = 'application/json';
          init.body = JSON.stringify({
            sessionId: sess ? sess.sessionId : '',
            token: sess ? sess.token : '',
            body: text,
            page: location.href,
            deviceId: dev,
            turnstile: turnstileToken,
          });
        }
        var r = await fetch('/api/chat/send', init);
        var j = await r.json().catch(function () { return null; });
        if (usedTs) resetTurnstileWidget();
        if (!j || !j.ok) {
          if (j && (j.code === 'HUMAN_REQUIRED' || j.code === 'HUMAN_FAILED')) {
            humanVerified = false;
            ensureTurnstileWidget().then(function () { resetTurnstileWidget(); }).catch(function () {});
          }
          showToast('发送失败：' + ((j && j.error) || ('HTTP ' + r.status)));
          return;
        }
        if (j.sessionId && j.token) saveSess({ sessionId: j.sessionId, token: j.token });
        if (j.humanVerified) { humanVerified = true; hideTurnstileBox(); }
        paintOnline(j);
        chatInput.value = '';
        clearPick();
        if (j.message) { appendMsg(j.message); scrollBottom(true); }
      } catch (e) {
        if (usedTs) resetTurnstileWidget();
        showToast('网络错误，请稍后重试');
      } finally {
        sending = false;
        chatSendBtn.disabled = false;
        chatSendBtn.textContent = '发送';
      }
    }

    function positionPrompt(delta = 0) {
      if (promptBox.hidden || !isRossi()) return;
      var bounds = petBtn.getBoundingClientRect();
      var rect = {top:bounds.top + delta,bottom:bounds.bottom + delta};
      var height = promptBox.offsetHeight;
      var below = rect.top < height + 18 && innerHeight - rect.bottom > rect.top;
      promptBox.classList.toggle('below', below);
      var top = below ? rect.bottom + 8 : rect.top - height - 8;
      var offset = Math.max(10 - top, Math.min(0, innerHeight - top - height - 10));
      promptBox.style.translate = '0 ' + offset + 'px';
    }

    function showPrompt(text) {
      promptText.textContent = text;
      promptBox.hidden = false;
      petBtn.setAttribute('aria-expanded', 'true');
      positionPrompt();
      if (isRossi()) $c('clOpenChatBtn').focus({ preventScroll: true });
    }

    function closePrompt() {
      if (promptBox.hidden) return;
      promptBox.hidden = true;
      promptBox.classList.remove('below');
      promptBox.style.translate = '';
      petBtn.setAttribute('aria-expanded', 'false');
    }

    $c('clPromptClose').onclick = function () {
      closePrompt();
      petBtn.focus({ preventScroll: true });
    };
    $c('clOpenChatBtn').onclick = function () {
      petOpenedChat = true;
      openChat();
    };
    function dismissOutside(e) {
      if (!promptBox.hidden && isRossi() && !petWrap.contains(e.target)) closePrompt();
    }
    // WebKit may omit click events when tapping non-interactive content.
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('click', dismissOutside);
    $c('clChatBackdrop').onclick = closeChat;
    $c('clChatCloseBtn').onclick = closeChat;
    $c('clImgZoomClose').onclick = function () { imgZoom.classList.remove('show'); };
    imgZoom.addEventListener('click', function (e) { if (e.target === imgZoom) imgZoom.classList.remove('show'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (imgZoom.classList.contains('show')) imgZoom.classList.remove('show');
        else if (chatOpen) closeChat();
        else if (!promptBox.hidden) $c('clPromptClose').click();
      }
    });
    $c('clChatForm').addEventListener('submit', function (e) { e.preventDefault(); sendMsg(); });
    chatInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.innerWidth >= 720) { e.preventDefault(); sendMsg(); }
    });
    chatInput.addEventListener('paste', function (e) {
      var items = (e.clipboardData && e.clipboardData.items) || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].kind === 'file' && items[i].type && items[i].type.indexOf('image/') === 0) {
          var f = items[i].getAsFile();
          if (f) { setPick(f); e.preventDefault(); break; }
        }
      }
    });
    $c('clImgBtn').onclick = function () { $c('clImgInput').click(); };
    $c('clImgInput').onchange = function () { if ($c('clImgInput').files && $c('clImgInput').files[0]) setPick($c('clImgInput').files[0]); };
    $c('clPickClear').onclick = clearPick;
    $c('clAttachLinkBtn').onclick = function () {
      var raw = getCurrentUrlInput().slice(0, 500);
      if (!raw) return;
      chatInput.value = chatInput.value.trim() ? (chatInput.value.trim() + '\n' + raw) : ('这条链接有问题：' + raw + '\n');
      chatQuick.hidden = true;
      chatInput.focus();
    };

    // Shift only the visible position. Scrolling past the form restores the saved dock.
    var placementFrame = 0;
    function avoidControls() {
      if (!placementFrame) placementFrame = requestAnimationFrame(placePet);
    }
    function placePet() {
      placementFrame = 0;
      if (drag) return;
      // Switching themes moves the original controls out of .work-card.
      var coast = isRossi();
      var label = coast ? document.querySelector('.work-card .coast-label') : $c(INPUT_ID);
      var parse = $c('parseBtn') || $c('btnParse');
      if (!label || !parse) return;
      var control = parse.getBoundingClientRect();
      var start = label.getBoundingClientRect().top;
      var top = petWrap.offsetTop;
      var height = petWrap.offsetHeight;
      var left = petWrap.offsetLeft;
      var header = document.querySelector(coast ? '.coast-scene .topbar' : '.jx-top, header.topbar');
      var minTop = header ? Math.max(8, header.getBoundingClientRect().bottom + 6) : 8;
      var y = Math.max(top, minTop);
      if (left < control.right && left + petWrap.offsetWidth > control.left &&
          y < control.bottom + 6 && y + height > start - 6) {
        var below = control.bottom + 6;
        var above = start - 6 - height;
        y = below + height + 8 <= innerHeight ? below : Math.max(minTop, above);
      }
      if (window.JxMotion && window.JxMotion.petDockTop) {
        y = window.JxMotion.petDockTop(petWrap, y, minTop, {
          top: start, bottom: control.bottom, left: control.left, right: control.right
        });
      }
      var current = parseFloat((petWrap.style.translate || '').split(' ')[1]) || 0;
      positionPrompt(y - top - current);
      var shift = y === top ? '' : '0 ' + (y - top) + 'px';
      if (petWrap.style.translate !== shift) petWrap.style.translate = shift;
    }
    window.addEventListener('resize', avoidControls);
    window.addEventListener('scroll', avoidControls, { passive: true });
    if (window.ResizeObserver) {
      var placement = new ResizeObserver(avoidControls);
      placement.observe(petBtn);
      placement.observe(promptBox);
      document.querySelectorAll('.work-card, .jx-work, #result, #resultBox').forEach(function (node) {
        placement.observe(node);
      });
    }

    function applyPetPos(side, bottom) {
      petWrap.style.top = 'auto';
      petWrap.style.bottom = 'clamp(12px, ' + bottom + 'px, 100% - 120px)';
      if (side === 'left') {
        petWrap.classList.add('is-left');
        petWrap.style.left = '12px';
        petWrap.style.right = 'auto';
      } else {
        petWrap.classList.remove('is-left');
        petWrap.style.right = '12px';
        petWrap.style.left = 'auto';
      }
      avoidControls();
    }
    try {
      var savedPos = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
      if (savedPos && (savedPos.side === 'left' || savedPos.side === 'right') && typeof savedPos.bottom === 'number') {
        applyPetPos(savedPos.side, savedPos.bottom);
      }
    } catch (e) {}

    var drag = null;
    var dragFrame = null;
    var moved = false;
    // WebKit can start dragging a link below the pet even with pointer capture.
    document.addEventListener('dragstart', function (e) {
      if (drag) e.preventDefault();
    });
    petBtn.addEventListener('pointerdown', function (e) {
      if (drag || e.button !== 0) return;
      moved = false;
      var r = petBtn.getBoundingClientRect();
      var width = petBtn.offsetWidth;
      var height = petBtn.offsetHeight;
      var left = r.left + (r.width - width) / 2;
      var top = r.top + (r.height - height) / 2;
      drag = {
        pointerId: e.pointerId,
        startX: e.clientX, startY: e.clientY,
        left: left, top: top, width: width, height: height,
        x: left, y: top,
      };
      try { petBtn.setPointerCapture(e.pointerId); } catch (err) {}
    });
    function movePet(e) {
      if (!drag || e.pointerId !== drag.pointerId) return;
      var dx = e.clientX - drag.startX;
      var dy = e.clientY - drag.startY;
      if (!moved) {
        if (Math.abs(dx) + Math.abs(dy) <= 6) return;
        moved = true;
        closePrompt();
        petWrap.classList.add('is-dragging');
      }
      drag.x = Math.max(8, Math.min(drag.left + dx, window.innerWidth - drag.width - 8));
      drag.y = Math.max(12, Math.min(drag.top + dy, window.innerHeight - drag.height - 12));
      if (dragFrame !== null) return;
      dragFrame = requestAnimationFrame(function () {
        dragFrame = null;
        petWrap.style.transform = 'translate(' + (drag.x - drag.left) + 'px,' + (drag.y - drag.top) + 'px)';
      });
    }
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.pointerId) return;
      if (e.type === 'pointerup' && moved) movePet(e);
      var position = drag;
      drag = null;
      if (dragFrame !== null) {
        cancelAnimationFrame(dragFrame);
        dragFrame = null;
      }
      if (!moved) return;
      var side = (position.x + position.width / 2 < window.innerWidth / 2) ? 'left' : 'right';
      var bottom = Math.max(12, window.innerHeight - position.y - position.height);
      petWrap.style.transform = '';
      petWrap.classList.remove('is-dragging');
      applyPetPos(side, bottom);
      try { localStorage.setItem(POS_KEY, JSON.stringify({ side: side, bottom: Math.round(bottom) })); } catch (e) {}
    }
    petBtn.addEventListener('pointermove', movePet);
    petBtn.addEventListener('pointerup', endDrag);
    petBtn.addEventListener('pointercancel', endDrag);
    petBtn.addEventListener('lostpointercapture', endDrag);
    petBtn.addEventListener('click', function (e) {
      if (moved && e.detail !== 0) { moved = false; return; }
      if (!promptBox.hidden) return closePrompt();
      if (isRossi()) {
        showPrompt('需要帮忙吗？我可以帮你联系站长。');
      } else {
        playPetClip('interact.webp', 2600);
        showPrompt(LINES[lineIdx++ % LINES.length]);
      }
      refreshStatus(false);
      startStatusPoll();
    });

    window.__clOpenChat = openChat;
    window.ClPetChat = {
      open: function (opts) { openChat(opts && typeof opts === 'object' ? opts.prefill : opts); },
    };

    var rcBtn = document.getElementById('rightsComplaint');
    function openCopyrightChat() {
      openChat('【版权投诉】\n原作品链接：\n与作品的权利关系：\n联系方式：');
    }
    if (rcBtn && !rcBtn.__clBound) {
      rcBtn.__clBound = true;
      rcBtn.addEventListener('click', openCopyrightChat);
    }
    if (new URLSearchParams(location.search).get('feedback') === 'copyright') openCopyrightChat();

    function startStatusPoll() {
      clearTimeout(statusTimer);
      if (!sess && promptBox.hidden) return;
      statusTimer = setTimeout(async function () {
        if (!document.hidden && !chatOpen && (sess || !promptBox.hidden)) await refreshStatus(true);
        startStatusPoll();
      }, 25000);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) resetPetClip();
      if (!document.hidden) {
        if (chatOpen) pollMessages(false);
        else if (sess || !promptBox.hidden) refreshStatus(true);
      }
    });
    refreshStatus(true);
    startStatusPoll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
