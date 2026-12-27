(() => {
  const story = document.getElementById('jxStory');
  const track = story.querySelector('.story-track');
  const pages = [...track.children];
  const [prev, next] = story.querySelectorAll('.story-arrow');
  const count = story.querySelector('.story-count');
  const hint = story.querySelector('.story-hint');
  const last = pages.length - 1;
  let index = -1;

  function sync() {
    const current = Math.round(track.scrollLeft / (track.clientWidth || 1));
    if (current === index || !pages[current]) return;
    index = current;
    prev.disabled = index === 0;
    next.disabled = index === last;
    count.textContent = (index + 1) + ' / ' + pages.length;
    hint.textContent = index === last ? '右滑回看' : '左滑下一段';
    pages.forEach((page, i) => { page.inert = i !== index; });
  }
  function move(step) {
    track.scrollTo({
      left: (index + step) * track.clientWidth,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  story.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });
  track.addEventListener('scroll', sync, { passive: true });
  sync();

  story.querySelector('.story-feedback').onclick = () => {
    if (window.__clOpenChat) window.__clOpenChat();
    else document.getElementById('openFeedback')?.click();
  };
})();
