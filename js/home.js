// 首页：首屏文字入场 + 作品卡滚动进入
(() => {
  const body = document.body;
  const cards = [...document.querySelectorAll('.projects .proj')];
  requestAnimationFrame(() => body.classList.add('is-ready'));

  // 下滑提示：开始往下滑后淡出，回到顶部再出现
  const cue = document.querySelector('.scroll-cue');
  if (cue) {
    const onCue = () => cue.classList.toggle('is-gone', scrollY > 40);
    addEventListener('scroll', onCue, { passive: true });
    onCue();
  }

  // 作品卡：滚动到时依次滑入
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  cards.forEach(c => io.observe(c));
})();
