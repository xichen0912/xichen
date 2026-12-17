// Mobile disclosure for the normal, in-flow site header.
(() => {
  const nav = document.querySelector('.topnav');
  const menu = nav?.querySelector('.topnav__more');
  if (!menu) return;

  function setOpen(open) {
    nav.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
  }

  nav.classList.add('is-enhanced');
  menu.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));

  document.addEventListener('click', event => {
    if (!nav.contains(event.target) || event.target.closest('.topnav__links a')) {
      setOpen(false);
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      menu.focus();
    }
  });

  matchMedia('(max-width: 900px)').addEventListener('change', () => setOpen(false));
})();
