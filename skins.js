// BEGIN seasonal banner
(() => {
  const root = document.documentElement;
  const now = Date.now();
  if (root.dataset.holiday !== '2026' || now >= Date.parse('2027-01-02T00:00:00+08:00')) return;
  if (now >= Date.parse('2026-12-25T00:00:00+08:00')) root.classList.add('holiday-active');
  document.addEventListener('DOMContentLoaded', () => {
    const script = document.createElement('script');
    script.src = '/christmas-2026.js?v=4';
    script.onerror = () => root.classList.remove('holiday-active');
    document.head.appendChild(script);
  }, {once:true});
})();
// END seasonal banner
// Apply the saved palette before the first paint, even when storage is blocked.
(() => {
  const key = 'jx-skin-v1';
  const root = document.documentElement;
  const colors = new Map([['rossi', '#eaf6ff'], ['closure', '#0b0c19'], ['dark', '#121519'], ['paper', '#f4eedc']]);
  const theme = document.querySelector('meta[name="theme-color"]');
  // 只有切换到可露希尔主题时才初始化其画布和动效控件。
  let motion, greeting;
  function apply(value) {
    root.dataset.skin = colors.has(value) ? value : 'rossi';
    theme.content = colors.get(root.dataset.skin);
    if (root.dataset.skin === 'closure' && document.readyState !== 'loading' && !motion) {
      motion = document.createElement('script');
      motion.src = '/closure-motion.js?v=pixel2-touch';
      motion.onerror = () => { motion.remove(); motion = null; };
      document.head.appendChild(motion);
    }
    if (root.dataset.skin === 'rossi' && document.readyState !== 'loading' && !greeting) {
      greeting = document.createElement('script');
      greeting.src = '/rossi-click.js?v=2';
      greeting.fetchPriority = 'low';
      greeting.onerror = () => { greeting.remove(); greeting = null; };
      document.head.appendChild(greeting);
    }
    const control = document.querySelector('#skins input[value="' + root.dataset.skin + '"]');
    if (control) control.checked = true;
  }
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  apply(saved);
  // 仅默认皮肤提前请求首屏主图，避免其他主题浪费流量。
  if (root.dataset.skin === 'rossi') {
    const poster = document.createElement('link');
    poster.rel = 'preload';
    poster.as = 'image';
    poster.href = '/rossi-coast.webp';
    poster.fetchPriority = 'high';
    document.head.appendChild(poster);
  }
  document.addEventListener('DOMContentLoaded', () => {
    apply(root.dataset.skin);
    document.getElementById('skins').addEventListener('change', event => {
      apply(event.target.value);
      try { localStorage.setItem(key, root.dataset.skin); } catch {}
    });
  });
  window.addEventListener('storage', event => {
    if (event.key === key) apply(event.newValue);
  });
})();
