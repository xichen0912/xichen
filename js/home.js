// 首页：开场加载动画 + 作品卡滚动进入
(() => {
  const root = document.documentElement;
  const body = document.body;
  const loader = document.querySelector('.loader');
  const cards = [...document.querySelectorAll('.projects .proj')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const reveal = () => body.classList.add('is-ready');

  // ---------- 开场 ----------
  let seen = false;
  try { seen = sessionStorage.getItem('xc-intro') === '1'; } catch {}

  if (!loader || reduce || seen) {
    loader?.remove();
    requestAnimationFrame(reveal);
  } else {
    try { sessionStorage.setItem('xc-intro', '1'); } catch {}
    root.style.overflow = 'hidden';

    // 用作品卡重复铺成一整行照片（奇数张，保证有正中间那张），不带标题
    const strip = loader.querySelector('.loader__strip');
    const N = 15, mid = Math.floor(N / 2);
    strip.innerHTML = Array.from({ length: N }, (_, i) => {
      const k = ((i - mid) % cards.length + cards.length) % cards.length;   // 让 01 正好落在中间
      const num = cards[k].dataset.num;
      return `<figure class="loader__frame"><div class="ph mono">${num}</div></figure>`;
    }).join('');
    const frames = [...strip.children];

    const pct = loader.querySelector('.loader__pct');
    const D = 2800;
    let start;
    const tick = now => {
      start ??= now;
      const p = Math.min((now - start) / D, 1);
      const e = ease(p);
      // 整行从屏幕右侧进入，停下时正中间那张对准屏幕中线
      const f = frames[mid];
      const from = innerWidth;
      const to = innerWidth / 2 - (f.offsetLeft + f.offsetWidth / 2);
      strip.style.transform = `translate(${from + (to - from) * e}px, -50%)`;
      pct.textContent = String(Math.round(e * 100)).padStart(3, '0');
      if (p < 1) return requestAnimationFrame(tick);

      // 停住：中间那张放大，其余变暗；稍作停留再散开
      strip.classList.add('is-settled');
      f.classList.add('is-center');
      setTimeout(() => {
        loader.classList.add('is-full');               // 标签向两侧散开，照片淡出
        setTimeout(() => {
          loader.classList.add('is-leaving');          // 整屏向左滑出
          root.style.overflow = '';
          setTimeout(reveal, 250);                     // 首页内容随之从右侧滑入
          setTimeout(() => loader.remove(), 1100);
        }, 750);
      }, 900);
    };
    requestAnimationFrame(tick);
  }

  // ---------- 下滑提示：开始往下滑后淡出，回到顶部再出现 ----------
  const cue = document.querySelector('.scroll-cue');
  if (cue) {
    const onCue = () => cue.classList.toggle('is-gone', scrollY > 40);
    addEventListener('scroll', onCue, { passive: true });
    onCue();
  }

  // ---------- 作品卡：滚动到时从右侧依次滑入 ----------
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  cards.forEach(c => io.observe(c));
})();
