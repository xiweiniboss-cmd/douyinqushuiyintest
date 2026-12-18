// Apply the saved palette before the first paint, even when storage is blocked.
(() => {
  const key = 'jx-skin-v1';
  const root = document.documentElement;
  const colors = new Map([['rossi', '#eaf6ff'], ['closure', '#0b0c19'], ['dark', '#121519'], ['paper', '#f4eedc']]);
  const theme = document.querySelector('meta[name="theme-color"]');
  function apply(value) {
    root.dataset.skin = colors.has(value) ? value : 'rossi';
    theme.content = colors.get(root.dataset.skin);
    const control = document.querySelector('#skins input[value="' + root.dataset.skin + '"]');
    if (control) control.checked = true;
  }
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  apply(saved);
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
