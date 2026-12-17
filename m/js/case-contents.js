// 案例页：画板缩放到内容栏宽度 + 左侧章节进度高亮
const caseBoards = document.querySelector('.boards');
const caseLinks = [...document.querySelectorAll('.case-side__nav a')];
const caseTargets = caseLinks.map(link => document.getElementById(link.hash.slice(1)));

function updateCaseSide() {
  // 当前章节：顶部已经越过视口上三分之一处的最后一个画板
  const line = innerHeight * 0.35;
  const current = Math.max(0, caseTargets.findLastIndex(section => section.getBoundingClientRect().top <= line));
  caseLinks.forEach((link, index) => {
    if (index === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

function fitCaseBoards() {
  const scale = Math.min(1, caseBoards.clientWidth / 1440);
  caseBoards.style.setProperty('--board-scale', scale);
  updateCaseSide();
}

let pendingCaseUpdate = false;
window.addEventListener('scroll', () => {
  if (pendingCaseUpdate) return;
  pendingCaseUpdate = true;
  requestAnimationFrame(() => { pendingCaseUpdate = false; updateCaseSide(); });
}, { passive: true });

window.addEventListener('resize', fitCaseBoards);
fitCaseBoards();
