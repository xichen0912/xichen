const caseBoards = document.querySelector('.boards');
const caseContents = caseBoards.querySelector('.case-contents');
const caseLinks = [...caseContents.querySelectorAll('a')];
const caseTargets = caseLinks.map(link => document.getElementById(link.hash.slice(1)));
const cover = caseTargets[0];
const sidebar = caseContents.classList.contains('case-contents--sidebar');

function updateCaseContents() {
  const current = caseTargets.findLastIndex(section => section.getBoundingClientRect().top <= 96);
  caseLinks.forEach((link, index) => {
    if (index === Math.max(0, current)) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  });
  if (sidebar) {
    caseContents.classList.toggle('is-visible', cover.getBoundingClientRect().bottom <= 96);
  }
}

function fitCaseBoards() {
  const scale = Math.min(1, document.documentElement.clientWidth / 1440);
  caseBoards.style.setProperty('--board-scale', scale);
  updateCaseContents();
}

let pendingCaseUpdate = false;
window.addEventListener('scroll', () => {
  if (pendingCaseUpdate) return;
  pendingCaseUpdate = true;
  requestAnimationFrame(() => {
    pendingCaseUpdate = false;
    updateCaseContents();
  });
}, { passive: true });

window.addEventListener('resize', fitCaseBoards);
fitCaseBoards();
