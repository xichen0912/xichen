// 顶部导航：下滑收起成小胶囊，继续下滑淡出，往上滑重新出现
(() => {
  const nav = document.querySelector('.topnav');
  const right = nav.querySelector('.topnav__right');
  const more = nav.querySelector('.topnav__more');
  let lastY = scrollY;
  const setOpen = open => { nav.classList.toggle('is-open', open); more.setAttribute('aria-expanded', open); };
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle('is-scrolled', y > 60);
    if (y <= 120) nav.classList.remove('is-hidden');
    else if (y > lastY + 4) { nav.classList.add('is-hidden'); setOpen(false); }
    else if (y < lastY - 4) nav.classList.remove('is-hidden');
    lastY = y;
  };
  const hover = matchMedia('(hover: hover) and (min-width: 901px)');
  right.addEventListener('mouseenter', () => hover.matches && setOpen(true));
  right.addEventListener('mouseleave', () => hover.matches && setOpen(false));
  more.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  requestAnimationFrame(() => requestAnimationFrame(() => nav.classList.add('is-ready')));
})();
