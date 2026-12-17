// 原生案例页：左侧章节进度高亮 + 选择器演示
(() => {
  // ---------- 章节进度 ----------
  const links = [...document.querySelectorAll('.case-side__nav a')];
  const targets = links.map(a => document.getElementById(a.hash.slice(1)));
  const mark = () => {
    const line = innerHeight * 0.35;
    const current = Math.max(0, targets.findLastIndex(s => s.getBoundingClientRect().top <= line));
    links.forEach((a, i) => i === current ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
  };
  let pending = false;
  addEventListener('scroll', () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; mark(); });
  }, { passive: true });
  addEventListener('resize', mark);
  mark();

  // ---------- 选择器演示 ----------
  const demo = document.querySelector('.demo');
  if (!demo) return;
  const picker = demo.querySelector('.picker');
  const toast = demo.querySelector('.toast');
  const ctrl = demo.querySelector('.demo__ctrl');
  const check = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#079D55" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  let toastTimer;

  const setExpanded = (chev, open) => {
    chev.setAttribute('aria-expanded', String(open));
    chev.setAttribute('aria-label', (open ? 'Hide' : 'Show') + ' folders in ' + chev.dataset.base);
    document.getElementById(chev.getAttribute('aria-controls')).hidden = !open;
  };
  const clearPick = () => {
    picker.querySelectorAll('.picker__mark').forEach(m => m.innerHTML = '');
    picker.querySelectorAll('.is-picked').forEach(r => r.classList.remove('is-picked'));
    picker.querySelectorAll('.picker__pick').forEach(b => b.setAttribute('aria-pressed', 'false'));
  };
  const pick = btn => {
    clearPick();
    const row = btn.closest('.picker__row');
    btn.setAttribute('aria-pressed', 'true');
    if (row.classList.contains('picker__row--folder')) {
      // 选文件夹：文件夹加圆点，所属知识库保持打勾
      row.classList.add('is-picked');
      row.querySelector('.picker__mark').innerHTML = '<span class="picker__dot"></span>';
      const baseRow = picker.querySelector('[data-base-row="' + row.dataset.parent + '"]');
      baseRow.querySelector('.picker__mark').innerHTML = check;
    } else {
      row.querySelector('.picker__mark').innerHTML = check;
    }
    toast.textContent = 'Saved to ' + btn.dataset.name;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2600);
  };
  const reset = () => {
    clearPick();
    picker.querySelectorAll('.picker__chev').forEach(c => setExpanded(c, false));
    picker.querySelectorAll('.is-hint').forEach(r => r.classList.remove('is-hint'));
    toast.classList.remove('is-on');
  };

  picker.addEventListener('click', e => {
    const chev = e.target.closest('.picker__chev');
    if (chev) return setExpanded(chev, chev.getAttribute('aria-expanded') !== 'true');
    const btn = e.target.closest('.picker__pick');
    if (btn) pick(btn);
  });

  // 自动演示一遍流程并循环；用户一操作就停。减少动态效果时不自动播放。
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const firstChev = picker.querySelector('.picker__chev');
  const firstFolder = picker.querySelector('.picker__row--folder .picker__pick');
  const steps = [
    [900, () => firstChev.closest('.picker__row').classList.add('is-hint')],
    [900, () => setExpanded(firstChev, true)],
    [1100, () => pick(firstFolder)],
    [3000, reset],
  ];
  let playing = false, timer, i = 0;
  const tick = () => {
    const [wait, run] = steps[i];
    timer = setTimeout(() => { run(); i = (i + 1) % steps.length; if (playing) tick(); }, wait);
  };
  const setPlaying = on => {
    playing = on;
    clearTimeout(timer);
    ctrl.textContent = on ? 'Pause demo' : 'Play demo';
    if (on) { reset(); i = 0; tick(); }
  };
  ctrl.addEventListener('click', () => setPlaying(!playing));
  const stop = () => { if (playing) setPlaying(false); };
  picker.addEventListener('pointerdown', stop);
  picker.addEventListener('keydown', stop);
  if (!reduce) setPlaying(true); else ctrl.textContent = 'Play demo';
})();
