// Keep the original form, validation, result areas and event listeners across palette changes.
(() => {
    const root = document.documentElement;
    const coastPlaceholder = document.currentScript?.dataset.coastPlaceholder;
    const select = selector => document.querySelector(selector);
    const work = select('.coast-main > .work-card');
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
    const shutter = new MutationObserver(drawShutter);
    const clear = work.querySelector('#btnClear,#clearBtn');
    const placeholder = input.placeholder;
    const welcome = select('#welcome');
    const greeting = welcome?.textContent;
    const header = work.querySelector('[data-coast-head]');
    const guide = header.querySelector('#coastGuide');
    const instructions = work.querySelector('.coast-instructions');
    if (instructions) guide.textContent = instructions.textContent.trim();
    const reset = work.querySelector('#coastClear');
    if (reset) reset.onclick = () => {
      input.value = '';
      input.dispatchEvent(new Event('input', {bubbles:true}));
      input.focus();
    };

    // The default layout is already in the HTML. Only change parents when
    // switching palettes. Preserve the live input, challenge and result nodes.
    const parts = { work, input, clear, paste, parse, count:select('.jx-count'),
      challenge:select('#tsParseWidget'), challengeStatus:select('#tsParseState'),
      quota:select('.jx-quota'), note:select('#quotaNote'), version:select('.coast-stats .ver') };
    const slots = Array.from(document.querySelectorAll('template[data-coast-home]'), home => {
      const node = parts[home.dataset.coastHome];
      return {home,node,origin:null};
    }).filter(slot => slot.node);
    function move(node, before) {
      const parent = before.parentNode;
      if (parent.moveBefore) parent.moveBefore(node, before);
      else parent.insertBefore(node, before);
    }
    let mounted = true;
    function layout() {
      const active = root.dataset.skin === 'rossi';
      if (welcome) welcome.textContent = active ? '你好呀，我是洛茜！解析或保存遇到了问题？把作品链接和截图发在这里，站长看到后会回复你。' : greeting;
      if (active !== mounted) {
        for (const slot of slots) {
          if (!slot.origin) {
            slot.origin = document.createComment('coast');
            slot.node.before(slot.origin);
          }
          move(slot.node, active ? slot.origin : slot.home);
        }
        work.classList.toggle('work-card', active);
        input.classList.toggle('coast-entry', active);
        parse.classList.toggle('coast-go', active);
        mounted = active;
      }
      if (active) {
        input.placeholder = coastPlaceholder || placeholder;
        shutter.observe(parse, {childList:true});
        drawShutter();
      } else {
        shutter.disconnect();
        parse.querySelector('.aperture')?.remove();
        input.placeholder = placeholder;
      }
    }
    layout();
    new MutationObserver(layout).observe(root, {attributes:true, attributeFilter:['data-skin']});
    header.querySelector('#coastHelp').onclick = event => {
      guide.hidden = !guide.hidden;
      event.currentTarget.setAttribute('aria-expanded', String(!guide.hidden));
    };
    const shortcut = select('#coastHistory');
    if (shortcut) shortcut.onclick = () => {
      const target = document.getElementById(shortcut.getAttribute('aria-controls'));
      if (!target) return;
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
      else window.__clOpenChat?.();
    };

})();
