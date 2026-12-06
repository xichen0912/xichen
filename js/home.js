// 首页：开场加载动画 + 作品卡滚动进入
(() => {
  const root = document.documentElement;
  const body = document.body;
  const loader = document.querySelector('.loader');
  const cards = [...document.querySelectorAll('.projects .proj')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const reveal = () => { body.classList.add('is-ready'); autoScroll(); };

  // ---------- 首屏停留几秒后自动往下滑到作品 ----------
  // 每个标签页只自动滑一次；用户在等待或滑动过程中有任何操作（滚轮、触摸、按键、点击）就立刻取消
  const READ_MS = 5500;   // 首屏文字入场约 1.5s + 阅读约 4s
  const autoScroll = () => {
    const work = document.getElementById('work');
    if (!work || reduce || location.hash || scrollY > 10) return;
    try {
      if (sessionStorage.getItem('xc-auto') === '1') return;
      sessionStorage.setItem('xc-auto', '1');
    } catch {}

    let timer, raf, done = false;
    const events = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    const stop = () => {
      done = true;
      clearTimeout(timer); cancelAnimationFrame(raf);
      root.style.scrollBehavior = '';
      events.forEach(e => removeEventListener(e, stop));
    };
    events.forEach(e => addEventListener(e, stop, { passive: true }));

    timer = setTimeout(() => {
      if (done || scrollY > 10) return stop();
      const from = scrollY;
      const to = work.getBoundingClientRect().top + scrollY - 88;   // 让出顶部导航
      const D = 1400;
      let start;
      root.style.scrollBehavior = 'auto';   // 由下面的动画控制速度，避免和 CSS 平滑滚动叠加
      const step = now => {
        if (done) return;
        start ??= now;
        const p = Math.min((now - start) / D, 1);
        scrollTo(0, from + (to - from) * ease(p));
        if (p < 1) raf = requestAnimationFrame(step); else stop();
      };
      raf = requestAnimationFrame(step);
    }, READ_MS);
  };

  // ---------- 开场 ----------
  let seen = false;
  try { seen = sessionStorage.getItem('xc-intro') === '1'; } catch {}

  const covers = cards
    .map(card => card.querySelector('.proj__visual img')?.parentElement)
    .filter(Boolean);

  if (!loader || reduce || seen || !covers.length) {
    loader?.remove();
    requestAnimationFrame(reveal);
  } else {
    try { sessionStorage.setItem('xc-intro', '1'); } catch {}
    root.style.overflow = 'hidden';

    // Reuse the project thumbnails and their crop styles in the opening strip.
    const strip = loader.querySelector('.loader__strip');
    const frameCount = 15;
    const mid = Math.floor(frameCount / 2);
    const frames = Array.from({ length: frameCount }, (_, index) => {
      const coverIndex = ((index - mid) % covers.length + covers.length) % covers.length;
      const frame = document.createElement('figure');
      frame.className = 'loader__frame';
      frame.append(covers[coverIndex].cloneNode(true));
      return frame;
    });
    // 最后停在正中间的那张：用首屏画面，开场结束后正好接上首页
    const heroShot = document.createElement('div');
    heroShot.className = 'ph';
    heroShot.innerHTML = '<img src="assets/intro-hero.jpg?v=bella" alt="" style="width:100%;height:100%;object-fit:cover;display:block">';
    frames[mid].replaceChildren(heroShot);
    strip.replaceChildren(...frames);

    const pct = loader.querySelector('.loader__pct');
    const D = 2800;
    let start;
    const tick = now => {
      start ??= now;
      const p = Math.min((now - start) / D, 1);
      const e = ease(p);
      if (p > 0) loader.classList.add('is-sliding');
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
        loader.classList.add('is-full');               // 照片淡出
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
