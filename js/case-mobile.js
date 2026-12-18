// 案例页手机端重排（≤768px）
// 画板是按 1440 宽写的。手机上不再整体缩小，而是：
//   文字、卡片、分节 → 按手机字号重新排成单栏（flow）
//   样机、截图、流程图 → 作为一张图整体缩放到栏宽（figure），太小的可以点开放大
// 桌面端不受影响：所有改动都在切到手机宽度时才写入，切回去会还原。
// 单个元素可以用 data-m 覆盖判断：flow / fig / keep / hide
(() => {
  const MQ = matchMedia('(max-width: 768px)');
  const boards = [...document.querySelectorAll('.boards > .board')];
  if (!boards.length) return;

  const GUTTER = 20;
  const INLINE = new Set(['SPAN', 'B', 'STRONG', 'EM', 'I', 'A', 'BR', 'CODE', 'SUP', 'SUB', 'U', 'SMALL']);
  const MEDIA = new Set(['IMG', 'VIDEO', 'CANVAS', 'PICTURE', 'svg']);
  const flows = [];   // { el, d: 桌面 style, over: 手机端覆盖 }
  const figs = [];    // { el, wrap, w, h }
  let prepared = false;
  let mobile = false;

  const SHADOW_CSS = `
    .cm-fig { display: contents; }
    :host(.cm) { width: auto !important; }
    :host(.cm) .cm-fig { display: flex; justify-content: center; width: 100%; min-width: 0; align-self: stretch; position: relative; box-sizing: border-box; }
    /* 卡片：手机上不画框，只留一条顶线，省下四周的内边距 */
    :host(.cm) .card, :host(.cm) .glass { padding: 10px 0 0; border-width: 1px 0 0; border-style: solid; border-radius: 0; background: none; box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
    :host(.cm) .card > p, :host(.cm) .glass > p { margin-top: 4px !important; }

    /* Senidz 的白卡和标签 */
    :host(.cm) .wc { border-radius: 14px; box-shadow: 0 2px 10px rgba(80,60,20,.05); }
    :host(.cm) .ia { font-size: 13px; padding: 6px 12px; }
    :host(.cm) .ph3 { margin-bottom: 8px; }
    :host(.cm) .tg { font-size: 12px; padding: 4px 10px; margin: 0 4px 6px 0; }
    :host(.cm) .pd { margin-top: 14px; padding-top: 12px; gap: 6px 14px; }

    :host(.cm) .m-alt.msite { margin-top: 4px; display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 12px; }
    :host(.cm) .msite b { display: inline-block; padding: 4px 12px; border-radius: 999px; background: #FFE4D1; color: #9C4E26; font-size: 13px; font-weight: 600; margin-bottom: 4px; }
    :host(.cm) .msite span { display: block; font-size: 14px; line-height: 1.7; color: #555; }
    :host(.cm) .tl3 { border-top: 0 !important; border-left: 2px dashed #F2B48C; gap: 14px !important; margin-top: 14px !important; margin-left: 6px; }
    :host(.cm) .tl3 > div { padding: 0 0 0 18px !important; }
    :host(.cm) .tl3 > div > i { left: -7.5px !important; top: 8px !important; }
    :host(.cm) .tl3 p { margin-top: 6px !important; }

    /* 横向滑动的图 */
    :host(.cm) .cm-fig[data-scroll] { display: block; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
    :host(.cm) .cm-fig[data-scroll]::-webkit-scrollbar { display: none; }

    /* 流程图的手机版（HTML 里手写的 .m-alt，桌面端不显示） */
    .m-alt { display: none; }
    /* .m-alt 在 HTML 里自带 display:none（桌面端不靠脚本也不会露出来），手机端用 !important 打开 */
    :host(.cm) .m-alt { display: block !important; margin-top: 20px; text-align: left; color: #191919; }
    :host(.cm) .mf-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; align-items: start; }
    :host(.cm) .mf-box { border: 1px solid #D6D6D6; border-radius: 10px; padding: 10px 12px; background: #fff; }
    :host(.cm) .mf-box.mf-new { border: 1.5px solid #1D1D1F; }
    :host(.cm) .mflow b { display: block; font-size: 14px; font-weight: 600; line-height: 1.3; }
    :host(.cm) .mflow span { display: block; margin-top: 2px; font-size: 13px; line-height: 1.35; color: #555; }
    :host(.cm) .mflow span + b { margin-top: 10px; padding-top: 10px; border-top: 1px solid #E6E6E6; }
    :host(.cm) .mflow i { display: block; margin-bottom: 2px; font-style: normal; font-size: 12px; color: #8A8A8A; }
    :host(.cm) .mflow--wb i { color: #007A65; }
    :host(.cm) .mf-lane { font-size: 12px; color: #8A8A8A; margin-bottom: 4px; }
    :host(.cm) .mf-steps { list-style: none; margin: 4px 0 4px 16px; padding: 0; border-left: 1px solid #BDBDBD; }
    :host(.cm) .mflow--wb .mf-steps { margin-left: 4px; margin-bottom: 12px; }
    :host(.cm) .mf-steps li { position: relative; padding: 7px 0 7px 16px; }
    :host(.cm) .mf-steps li::before { content: ""; position: absolute; left: -4.5px; top: 12px; width: 8px; height: 8px; box-sizing: border-box; border-radius: 50%; background: #fff; border: 1.5px solid #191919; }

    /* Creamoda 功能脑图：手机上是一份分级清单 */
    :host(.cm) .mmap { display: block !important; margin-top: 4px; }
    :host(.cm) .mmap > div:first-child { width: auto !important; height: auto !important; display: inline-flex !important; padding: 5px 12px; border-radius: 999px !important; font-size: 13px !important; letter-spacing: 0 !important; }
    :host(.cm) .mmap > div:nth-child(2) { display: none; }
    :host(.cm) .mmap .row, :host(.cm) .mmap .br { display: block !important; border: 0; padding: 0; }
    :host(.cm) .mmap .n1 { width: auto; margin-top: 18px; padding: 10px 0 0; border: 0; border-top: 1px solid #1a1a1a; border-radius: 0; background: none; text-align: left; font-size: 16px; font-weight: 600; }
    :host(.cm) .mmap .n2 { width: auto; margin-top: 12px; padding: 0; border: 0; border-radius: 0; background: none; text-align: left; font-size: 13px; font-weight: 600; color: #8A8A8A; }
    :host(.cm) .mmap .n3 { width: auto; margin-top: 8px; padding: 0; border: 0; border-radius: 0; font-size: 15px; font-weight: 500; color: #1a1a1a; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    :host(.cm) .mmap .tg { flex: none; margin: 0; font-size: 11px; padding: 1px 7px; }
    :host(.cm) .mmap .d { max-width: none; margin-top: 2px; font-size: 13px; line-height: 1.4; color: #666; }

    /* Creamoda 旅程图：手机上按阶段竖排 */
    .cm-journey { display: none; }
    :host(.cm) .cm-journey { display: block; margin-top: 20px; color: #1a1a1a; text-align: left; }
    :host(.cm) .jm-curve { display: block; width: 100%; height: auto; background: #FFF1E3; border-radius: 12px; }
    :host(.cm) .jm-stage { margin-top: 18px; padding-top: 10px; border-top: 1px solid #1a1a1a; }
    :host(.cm) .jm-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
    :host(.cm) .jm-head h3 { margin: 0; font-size: 16px; font-weight: 600; line-height: 1.3; }
    :host(.cm) .jm-phase { flex: none; font-size: 12px; color: #A34E00; font-weight: 600; }
    :host(.cm) .jm-emo { margin: 4px 0 0; font-size: 13px; line-height: 1.4; color: #666; }
    :host(.cm) .jm-emo b { color: #1a1a1a; font-weight: 600; }
    :host(.cm) .jm-row { display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 10px; margin-top: 8px; font-size: 14px; line-height: 1.45; color: #555; }
    :host(.cm) .jm-row > span { font-size: 12px; color: #8A8A8A; padding-top: 2px; }
    :host(.cm) .jm-row ol { margin: 0; padding: 0; list-style: none; }
    :host(.cm) .jm-row.opp { margin-top: 10px; padding: 8px 10px; background: #FFF1E3; border-radius: 8px; color: #1a1a1a; grid-template-columns: 66px minmax(0, 1fr); }
    :host(.cm) .jm-row.opp > span { color: #A34E00; }
    /* 封面之后的目录：一眼看到这一页有哪几节 */
    .case-toc { display: none; }
    :host(.cm) .case-toc { display: block; padding: 16px 20px 6px; text-align: left; font-size: 15px; line-height: 1.3; }
    :host(.cm) .case-toc p { margin: 0 0 4px; font-size: 12px; opacity: .6; }
    :host(.cm) .case-toc ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 16px; }
    :host(.cm) .case-toc a { display: flex; align-items: baseline; gap: 10px; min-height: 40px; box-sizing: border-box; padding: 10px 0; color: inherit; text-decoration: none; border-bottom: 1px solid rgba(128,128,128,.25); }
    :host(.cm) .case-toc a span { font-size: 12px; font-weight: 600; opacity: .55; font-variant-numeric: tabular-nums; }

    /* 分节：胶囊靠左，右边一条线；紧跟着的第一句话是这一节的结论，用大一号的深色字 */
    :host(.cm) [class*="pill"] { font-size: 12px; font-weight: 600; padding: 4px 12px; }
    :host(.cm) .cm-sec > span:first-child, :host(.cm) .cm-sec > span:last-child, :host(.cm) .cm-sec > span:nth-child(2) { display: none; }
    :host(.cm) .cm-sec { gap: 10px; }
    :host(.cm) .cm-lead { display: block; margin-bottom: 6px; font-size: 18px; line-height: 1.34; font-weight: 600; letter-spacing: -.01em; color: var(--cm-strong, #191919); }
    :host(.cm) .cm-lead-all { font-size: 18px !important; line-height: 1.34 !important; font-weight: 600; letter-spacing: -.01em; color: var(--cm-strong, #191919) !important; }
    :host(.cm) .cm-haslead { text-align: left !important; }
    :host(.cm) .cm-fig > * { flex: none; }
    :host(.cm) .cm-fig[data-zoomable] { cursor: zoom-in; }
    :host(.cm) .cm-fig[data-zoomable]::after {
      content: ""; position: absolute; right: 6px; bottom: 6px; width: 30px; height: 30px; border-radius: 50%;
      background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23191919' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7'/%3E%3C/svg%3E") center / 14px no-repeat;
      box-shadow: 0 2px 10px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.06);
      pointer-events: none;
    }
    :host(.cm) .cm-hide { display: none !important; }
    .cm-coll, .cm-clip, .cm-shift { display: contents; }
    .cm-notes { display: none; }
    :host(.cm) .cm-coll { display: block; padding: 28px 0 24px; }
    :host(.cm) .cm-coll.cm-textonly { padding-bottom: 8px; }
    :host(.cm) .cm-notes { display: grid; gap: 10px; padding: 0 20px; }
    :host(.cm) .cm-notes p { margin: 0; }
    :host(.cm) .cm-clip { display: block; overflow-x: auto; overflow-y: hidden; margin-top: 16px; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
    :host(.cm) .cm-clip::-webkit-scrollbar { display: none; }
    :host(.cm) .cm-shift { display: block; overflow: hidden; margin: 0 auto; }
    :host(.cm) .cm-hint { display: block; margin: 12px 20px 0; font-size: 13px; color: #8A8A8A; }
    .cm-hint { display: none; }
    :host(.cm) p, :host(.cm) h1, :host(.cm) h2, :host(.cm) h3 { overflow-wrap: break-word; }
  `;

  const num = v => parseFloat(v) || 0;
  const hasPx = v => /px$/.test(v || '');

  function directText(el) {
    let t = '';
    for (const n of el.childNodes) if (n.nodeType === 3) t += n.textContent;
    return t.trim();
  }
  function isTextLeaf(el) {
    if (!el.children.length) return el.textContent.trim().length > 0;
    for (const c of el.children) if (!INLINE.has(c.tagName)) return false;
    return directText(el).length > 0 || /^(P|H[1-6]|LI)$/.test(el.tagName);
  }
  const posCache = new WeakMap();
  function isAbs(el) {
    if (!el.style) return false;
    if (el.style.position) return el.style.position === 'absolute';
    if (!posCache.has(el)) posCache.set(el, getComputedStyle(el).position === 'absolute');
    return posCache.get(el);
  }
  function isStretch(el) {
    const s = el.style;
    return (s.left !== '' && s.right !== '') || s.inset !== '';
  }
  function isSrOnly(el) { return isAbs(el) && num(el.style.width) <= 1 && el.style.width !== ''; }
  function isCanvas(el) {
    // 两个以上按坐标摆放的子元素：流程图、带引线的标注图
    let n = 0, inflow = 0;
    for (const c of el.children) {
      if (c.tagName === 'STYLE' || isSrOnly(c)) continue;
      if (isAbs(c)) { if (!isStretch(c)) n++; }
      else if (c.textContent.trim()) inflow++;
    }
    return n >= 2 || (n === 1 && !inflow);
  }

  function addFig(el, forced) {
    const r = el.getBoundingClientRect();
    let w = el.offsetWidth || r.width;
    const h = el.offsetHeight || r.height;
    if (!w || !h) return;
    // 标注伸到盒子外面的图：按实际占用的宽度缩放，并靠左放
    let spill = false;
    if (el.scrollWidth > w + 8 && getComputedStyle(el).overflowX === 'visible') { w = el.scrollWidth; spill = true; }
    figs.push({ el, w, h, el0w: el.offsetWidth, wrap: null, forced, spill, text: el.textContent.trim().length, video: el.tagName === 'VIDEO' || !!(el.querySelector && el.querySelector('video')) });
  }

  // 拼贴画布（多张手机屏按坐标叠放）：标题和说明抽出来排在前面，其余部分作为一条可横向滑动的图
  const collages = [];
  function addCollage(el, heads, rest) {
    const W = el.offsetWidth, H = el.offsetHeight;
    const base = el.getBoundingClientRect();
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (const c of rest) {
      if (c.dataset.m === 'bg') continue;
      const r = c.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      x0 = Math.min(x0, r.left - base.left); y0 = Math.min(y0, r.top - base.top);
      x1 = Math.max(x1, r.right - base.left); y1 = Math.max(y1, r.bottom - base.top);
    }
    x0 = Math.max(0, x0 - 16); y0 = Math.max(0, y0 - 16); x1 = Math.min(W, x1 + 16); y1 = Math.min(H, y1 + 16);
    heads.sort((a, b) => (a.offsetTop - b.offsetTop) || (a.offsetLeft - b.offsetLeft));
    const alts = [...el.children].filter(c => c.classList.contains('m-alt'));
    collages.push({ el, heads, alts, empty: alts.length > 0 || x1 <= x0 || y1 <= y0, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, W, H });
  }
  function buildCollage(c) {
    const { el } = c;
    c.wrap = document.createElement('div'); c.wrap.className = 'cm-coll';
    c.notes = document.createElement('div'); c.notes.className = 'cm-notes';
    c.clip = document.createElement('div'); c.clip.className = 'cm-clip';
    c.shift = document.createElement('div'); c.shift.className = 'cm-shift';
    for (const h of c.heads) {
      const copy = h.cloneNode(true);
      copy.removeAttribute('class');
      copy.style.cssText += ';position:static;left:auto;top:auto;right:auto;bottom:auto;width:auto;transform:none';
      for (const d of [copy, ...copy.querySelectorAll('*')]) {
        if (d.style.fontSize) d.style.fontSize = mobileFont(num(d.style.fontSize));
        if (hasPx(d.style.width) && num(d.style.width) > 60) d.style.width = 'auto';
        if (hasPx(d.style.maxWidth)) d.style.maxWidth = 'none';
        if (d.style.whiteSpace === 'nowrap' && d.textContent.length > 28) d.style.whiteSpace = 'normal';
      }
      c.notes.appendChild(copy);
    }
    for (const a of c.alts) c.notes.appendChild(a.cloneNode(true));   // 手写的手机版图（代替拼贴）
    el.parentNode.insertBefore(c.wrap, el);
    c.wrap.append(c.notes, c.clip);
    c.clip.appendChild(c.shift);
    c.shift.appendChild(el);
    c.wrap.style.background = el.style.background || '';
  }

  // Creamoda 旅程图：从桌面的 7 列栅格读出每个阶段的内容，生成手机端的竖排版本
  const journeys = [];
  function buildJourney(j) {
    const kids = [...j.el.children];
    const phases = [];
    const rows = {};
    let cur = null;
    for (const k of kids) {
      const gc = k.style.gridColumn;
      if (!cur && gc && k.textContent.trim()) {
        const [a, b] = gc.split('/').map(v => parseInt(v, 10));
        for (let c = a; c < b; c++) phases[c - 2] = k.textContent.trim();
        continue;
      }
      if (k.classList.contains('rl')) { cur = k.textContent.trim(); rows[cur] = []; continue; }
      if (cur) rows[cur].push(k);
    }
    const names = Object.keys(rows);
    const titles = rows[names[0]] || [];
    const n = titles.length;
    const emoBox = (rows.Emotions || [])[0];
    const emo = [];
    if (emoBox) {
      const texts = [...emoBox.children].filter(c => c.tagName === 'DIV' && !c.querySelector('img') && c.textContent.trim());
      const faces = [...emoBox.children].filter(c => c.tagName === 'DIV' && c.querySelector('img'));
      texts.forEach((t, i) => emo.push({ name: t.children[0] ? t.children[0].textContent.trim() : '', quote: t.children[1] ? t.children[1].textContent.trim() : '', y: faces[i] ? parseFloat(faces[i].style.top) : 100 }));
    }
    const box = document.createElement('div');
    box.className = 'cm-journey';
    const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    let html = '';
    if (emo.length === n && n > 1) {
      // 情绪曲线：位置取自原图里每个表情的高度
      const W = 350, H = 84, ys = emo.map(e => e.y), lo = Math.min(...ys), hi = Math.max(...ys);
      const pt = i => [W * (i + 0.5) / n, 18 + (H - 44) * ((ys[i] - lo) / ((hi - lo) || 1))];
      let d = '';
      for (let i = 0; i < n; i++) {
        const [x, y] = pt(i);
        if (!i) d += `M${x.toFixed(1)} ${y.toFixed(1)}`;
        else { const [px, py] = pt(i - 1); const mx = (px + x) / 2; d += ` C${mx.toFixed(1)} ${py.toFixed(1)} ${mx.toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }
      }
      html += `<svg class="jm-curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="Emotion curve across the ${n} stages"><path d="${d}" fill="none" stroke="#F5820D" stroke-width="2.5" stroke-linecap="round"/>`;
      for (let i = 0; i < n; i++) { const [x, y] = pt(i); html += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#fff" stroke="#F5820D" stroke-width="2"/><text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9.5" fill="#A34E00" font-family="Instrument Sans, sans-serif">${esc(emo[i].name)}</text>`; }
      html += '</svg>';
    }
    for (let i = 0; i < n; i++) {
      html += `<div class="jm-stage"><div class="jm-head"><h3>${esc(titles[i].textContent.trim())}</h3><span class="jm-phase">${esc(phases[i] || '')}</span></div>`;
      if (emo[i]) html += `<p class="jm-emo"><b>${esc(emo[i].name)}</b> ${esc(emo[i].quote)}</p>`;
      for (const name of names.slice(1)) {
        if (name === 'Emotions') continue;
        const cell = rows[name][i];
        if (!cell) continue;
        const opp = /^Opportun/.test(name);
        html += `<div class="jm-row${opp ? ' opp' : ''}"><span>${esc(opp ? 'Opportunity' : name)}</span><div>${cell.innerHTML}</div></div>`;
      }
      html += '</div>';
    }
    box.innerHTML = html;
    j.el.parentNode.insertBefore(box, j.el.nextSibling);
    j.box = box;
  }

  // 带标注的画布：一张或几张图（media）+ 按坐标摆放的说明（notes）+ 引线等装饰（decor）
  function allTextish(el) {
    if (el.querySelectorAll('*').length > 10) return false;
    for (const c of el.children) if (!isTextLeaf(c) && !allTextish(c)) return false;
    return true;
  }
  // 有边框或底色的文字块是图里的一个节点（流程图的方框），不是说明文字
  function isBox(el) {
    const cs = getComputedStyle(el);
    return num(cs.borderLeftWidth) > 0 || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent');
  }
  function isHeadNote(el) {
    if (el.dataset.m === 'note') return true;
    if (el.dataset.m === 'in') return false;
    if (el.querySelector('[class*="pill"]')) return true;
    if (el.children.length === 1 && isBox(el.firstElementChild)) return false;   // 图里的色块节点
    if (el.textContent.trim().length >= 80) return true;
    const all = [el, ...el.querySelectorAll('*')];
    const leaves = all.filter(d => isTextLeaf(d)).length;
    // 单独一行的小标签（18px 以内）是图上的标注，留在图里
    for (const d of all) if (/^H[1-6]$/.test(d.tagName) || num(d.style.fontSize) >= 20 || (num(d.style.fontSize) >= 18 && leaves >= 2)) return true;
    return false;
  }
  function fixedBox(el) {
    return hasPx(el.style.width) || MEDIA.has(el.tagName) || (el.children.length === 1 && hasPx(el.firstElementChild.style.width));
  }
  function canvasParts(el) {
    const W = el.offsetWidth;
    const media = [], notes = [], decor = [];
    for (const c of el.children) {
      if (c.tagName === 'STYLE' || isSrOnly(c)) continue;
      if (!isAbs(c) || isStretch(c)) continue;
      const text = c.textContent.trim().length;
      const inBounds = c.offsetLeft >= -8 && c.offsetLeft + c.offsetWidth <= W + 8;
      if (c.dataset.m === 'drop') decor.push(c);
      else if (c.dataset.m === 'note' || (text && !c.querySelector('img,video') && allTextish(c) && !isBox(c))) notes.push(c);
      else if (fixedBox(c) && c.offsetWidth >= 200 && c.offsetHeight >= 100 && inBounds) media.push(c);
      else decor.push(c);
    }
    return { media, notes, decor };
  }

  function walk(el, depth, forced) {
    const tag = el.tagName;
    if (tag === 'STYLE' || tag === 'LINK' || tag === 'SCRIPT' || tag === 'TEMPLATE') return;
    const force = el.dataset ? el.dataset.m : undefined;
    if (force === 'keep') return;
    if (force === 'hide') { flows.push({ el, hide: true }); return; }
    if (force === 'fig' || force === 'scroll') { addFig(el, forced); figs[figs.length - 1].scroll = force === 'scroll'; return; }
    if (force === 'journey') { journeys.push({ el }); return; }
    const cs = getComputedStyle(el);
    if (cs.display === 'none') return;
    if (isSrOnly(el)) return;

    let anno = null;
    if (force !== 'flow' && depth > 1) {
      if (MEDIA.has(tag)) { if ((el.getBoundingClientRect().width || 0) > 160) addFig(el, forced); return; }
      const leaf = isTextLeaf(el);
      if (!forced) {
        if (isAbs(el) && !isStretch(el)) return;                 // 散落的定位元素：不动
        if (isAbs(el) && isStretch(el) && !el.textContent.trim()) return;   // 背景装饰
      }
      if (!leaf) {
        const fixedW = hasPx(el.style.width) && force !== 'canvas';
        const fixedH = hasPx(el.style.height);
        const short = el.textContent.trim().length < 60;
        if (!fixedW && isCanvas(el)) {
          const parts = canvasParts(el);
          const paired = parts.notes.length === parts.media.length;
          const mode = el.dataset.m || (el.classList.contains('band') ? 'collage' : '');
          if (mode !== 'collage' && parts.media.length >= 1 && parts.notes.length >= 2 && (paired || parts.media.length <= 2)) anno = parts;
          else {
            const heads = parts.notes.filter(isHeadNote);
            const rest = [...el.children].filter(c => c.tagName !== 'STYLE' && isAbs(c) && !isStretch(c) && !isSrOnly(c) && !heads.includes(c) && c.dataset.m !== 'drop');
            if (heads.length) { addCollage(el, heads, rest); return; }
          }
        }
        // 图上盖着渐变等装饰层的容器：整体当一张图，装饰跟着一起缩放
        if (!anno && !el.textContent.trim() && el.offsetWidth >= 300 && el.querySelector('img,video') && [...el.children].some(c => isAbs(c))) { addFig(el, forced); return; }
        const note = forced && forced.width === 'auto';
        const textOnly = fixedW && allTextish(el) && !el.querySelector('img,video,svg:not([width="12"])') && el.textContent.trim().length > 0 && !hasPx(el.style.height);
        if (textOnly) { /* 只有文字的定宽块：照常重排 */ }
        else if (!anno && !note && (fixedW || isCanvas(el) || (fixedH && cs.overflow === 'hidden' && short && tag !== 'SECTION'))) {
          if (el.offsetWidth > 160 || isCanvas(el)) addFig(el, forced);
          return;
        }
      }
    }
    const rec = { el, leaf: isTextLeaf(el), cs: snapshot(el, cs), forced };
    flows.push(rec);
    if (rec.leaf) return;
    if (anno) {
      // 手机上拆开：图通栏，说明排在图的后面（成对出现时说明在图前面）
      const paired = anno.notes.length === anno.media.length;
      rec.forced = Object.assign({ height: 'auto', display: 'grid', 'grid-template-columns': 'repeat(2, minmax(0, 1fr))', gap: paired ? '14px' : '18px 16px', 'align-items': 'start' }, forced);
      const pin = { position: 'static', left: 'auto', right: 'auto', top: 'auto', bottom: 'auto', transform: 'none' };
      for (const c of el.children) {
        if (c.tagName === 'STYLE' || isSrOnly(c)) continue;
        const top = Math.round(c.offsetTop);
        if (anno.media.includes(c)) walk(c, depth + 1, Object.assign({ order: String(top * 2 + 1), 'grid-column': '1 / -1', 'margin-bottom': paired ? '22px' : '6px' }, pin));
        else if (anno.notes.includes(c)) {
          walk(c, depth + 1, Object.assign({ order: String(paired ? top * 2 : 100000 + top), 'grid-column': paired ? '1 / -1' : 'auto', width: 'auto', 'text-align': 'left' }, pin));
          for (const r of flows) if (r.el !== c && r.el.style && r.el.style.textAlign && c.contains(r.el)) r.forced = Object.assign(r.forced || {}, { 'text-align': 'left' });
        }
        else if (anno.decor.includes(c)) flows.push({ el: c, hide: true });
        else walk(c, depth + 1, { 'grid-column': '1 / -1' });
      }
      return;
    }
    for (const c of el.children) walk(c, depth + 1);
  }

  // 在 1440 布局下记下需要的计算值（之后布局会变）
  function snapshot(el, cs) {
    const p = el.parentElement;
    const pcs = p ? getComputedStyle(p) : null;
    return {
      pColCenter: !!pcs && pcs.display.includes('flex') && pcs.flexDirection.startsWith('column') && !/stretch|normal/.test(pcs.alignItems),
      pPad: pcs ? num(pcs.paddingLeft) : 0,
      pfs: pcs ? num(pcs.fontSize) : 0,
      display: cs.display, dir: cs.flexDirection, wrap: cs.flexWrap,
      pt: num(cs.paddingTop), pr: num(cs.paddingRight), pb: num(cs.paddingBottom), pl: num(cs.paddingLeft),
      mt: num(cs.marginTop), mb: num(cs.marginBottom),
      rowGap: num(cs.rowGap), colGap: num(cs.columnGap),
      fs: num(cs.fontSize), align: cs.textAlign, ws: cs.whiteSpace,
      w: el.offsetWidth, h: el.offsetHeight,
      text: el.textContent.trim().length,
      kids: [...el.children].filter(c => c.tagName !== 'STYLE' && !isSrOnly(c) && !(isAbs(c) && !c.textContent.trim()))
        .map(c => ({ el: c, w: c.offsetWidth || c.getBoundingClientRect().width, h: c.offsetHeight || c.getBoundingClientRect().height, grow: num(getComputedStyle(c).flexGrow), text: c.textContent.trim().length, media: !!c.querySelector('img,video,svg,canvas') || MEDIA.has(c.tagName) })),
    };
  }

  // 手机端自己的字号阶梯：12 / 13 / 15 / 16 / 17 / 19 / 22 / 封面
  function mobileFont(fs) {
    if (fs >= 100) return 'clamp(38px, 12.5vw, 56px)';
    if (fs >= 40) return Math.round(fs * 0.5) + 'px';
    if (fs >= 30) return '22px';
    if (fs >= 24) return '19px';
    if (fs >= 20) return '17px';
    if (fs >= 17) return '16px';
    if (fs >= 15) return '16px';
    if (fs >= 13) return '13px';
    return '12px';
  }
  // 手机端自己的纵向间距：原稿的大留白收到 20–48
  const vspace = v => (v > 40 ? Math.round(Math.min(48, Math.max(20, v * 0.28))) : v);

  function plan(rec, depth) {
    const { el, cs, leaf } = rec;
    const s = el.style;
    const o = {};
    const figure = figSet.has(el);
    // 尺寸
    if (hasPx(s.width)) o.width = 'auto';
    if (hasPx(s.minWidth)) o['min-width'] = '0';
    if (hasPx(s.height)) o.height = 'auto';
    if (hasPx(s.minHeight)) o['min-height'] = '0';
    if (hasPx(s.flexBasis) || /px/.test(s.flex)) o.flex = '0 1 auto';
    if (s.position === 'relative' && (hasPx(s.left) || hasPx(s.top))) { o.left = 'auto'; o.top = 'auto'; }
    // 贴边摆放的信息条：回到文档流
    if (isAbs(el) && isStretch(el)) {
      o.position = 'static'; o.left = 'auto'; o.right = 'auto'; o.top = 'auto'; o.bottom = 'auto';
      o['margin-top'] = '20px';
      if (cs.pPad <= 24 && num(s.left) > 24) { o['padding-left'] = GUTTER + 'px'; o['padding-right'] = GUTTER + 'px'; }
    }
    if (cs.pColCenter && !leaf) o['align-self'] = 'stretch';
    // 内外边距
    const isCard = /\b(card|glass)\b/.test(typeof el.className === 'string' ? el.className : '');
    if (cs.pl > 24) o['padding-left'] = GUTTER + 'px';
    if (cs.pr > 24) o['padding-right'] = GUTTER + 'px';
    if (cs.pt > 40) o['padding-top'] = vspace(cs.pt) + 'px';
    if (cs.pb > 40) o['padding-bottom'] = vspace(cs.pb) + 'px';
    if (cs.mt > 40 && !o['margin-top']) o['margin-top'] = vspace(cs.mt) + 'px';
    if (cs.mb > 40) o['margin-bottom'] = vspace(cs.mb) + 'px';
    if (hasPx(s.marginLeft) && (num(s.marginLeft) > 24 || num(s.marginLeft) < 0)) o['margin-left'] = '0';
    if (hasPx(s.marginRight) && (num(s.marginRight) > 24 || num(s.marginRight) < 0)) o['margin-right'] = '0';
    // 文字
    if (s.fontSize || (leaf && cs.fs !== cs.pfs && cs.fs >= 12)) o['font-size'] = mobileFont(cs.fs);
    if (leaf && num(s.lineHeight) >= 1.55 && !/px/.test(s.lineHeight)) o['line-height'] = '1.5';
    if (cs.pt > 20 && cs.pt <= 40 && cs.pl >= 20 && cs.pl <= 40 && !/\b(card|glass)\b/.test(el.className)) { o.padding = '16px'; }   // 卡片内边距
    if (leaf && hasPx(s.maxWidth) && cs.align === 'center' && !s.margin && !s.marginLeft) { o['margin-left'] = 'auto'; o['margin-right'] = 'auto'; }
    if (leaf) {
      if (cs.ws === 'nowrap' && cs.text > 28) o['white-space'] = 'normal';
      if (cs.align === 'center' && (cs.text > 60 || /^H[1-6]$/.test(el.tagName)) && cs.fs < 100) o['text-align'] = 'left';
    }
    // 栅格
    if (cs.display === 'grid') {
      const kids = cs.kids;
      const tpl = s.gridTemplateColumns || '';
      const explicit = /\dpx/.test(tpl) && !/repeat/.test(tpl);
      const short = kids.every(k => k.text <= 64);
      let cols = 1;
      if (!explicit && kids.length >= 4 && short) cols = 2;
      // 两三格的小块（数字、短词）保持并排，不拆成一长列
      const nTracks = num((tpl.match(/repeat\((\d+)/) || [])[1]) || (tpl.match(/1fr/g) || []).length;
      if (!explicit && (nTracks === 2 || nTracks === 3) && kids.length <= nTracks * 2 && kids.every(k => k.text <= 70 && k.w <= 420 && !figSet.has(k.el))) cols = nTracks;
      o['grid-template-columns'] = `repeat(${cols}, minmax(0, 1fr))`;
      o.gap = cols > 1 ? '16px 12px' : '14px';
      // 项目信息条（Year / Company / Role…）：手机上排成「标签在左、内容在右」的紧凑列表
      const meta = !explicit && kids.length >= 4 && kids.every(k => !k.media && k.text <= 40 && k.el.children.length === 2 && isTextLeaf(k.el.children[0]) && isTextLeaf(k.el.children[1]) && !isBox(k.el));
      if (meta) {
        o['grid-template-columns'] = '1fr'; o.gap = '0'; o['text-align'] = 'left';
        rec.meta = kids.map(k => k.el);
      }
      // 「一行标签 + 一行图」的两栏栅格：收成单栏时按列读（标签、图、标签、图）
      const n = (tpl.match(/1fr/g) || []).length || num((tpl.match(/repeat\((\d+)/) || [])[1]);
      if (cols === 1 && n > 1 && kids.length === n * 2 && kids.slice(0, n).every(k => k.text && k.text <= 40 && !k.media) && kids.slice(n).every(k => k.h > 80)) {
        rec.reorder = kids.map((k, i) => [k.el, (i % n) * 10 + Math.floor(i / n)]);
      }
      // 「图 + 说明」两栏：手机上说明在前
      if (kids.length === 2 && cols === 1) {
        const [a, b] = kids;
        const aFig = figSet.has(a.el), bFig = figSet.has(b.el);
        if (aFig && !bFig) rec.orderFirst = b.el;
      }
    }
    // 横向弹性盒
    if ((cs.display === 'flex' || cs.display === 'inline-flex') && cs.dir.startsWith('row') && cs.kids.length > 1) {
      const fixed = cs.kids.filter(k => !k.grow);
      const sum = fixed.reduce((a, k) => a + k.w, 0) + cs.colGap * (cs.kids.length - 1);
      if (sum > 330) {
        if (cs.kids.every(k => k.h <= 64 && !figSet.has(k.el))) { o['flex-wrap'] = 'wrap'; o.gap = '8px'; }
        else {
          o['flex-direction'] = 'column'; o['align-items'] = 'stretch'; o.gap = '16px';
          // 横排时卡片之间的箭头，竖排后没有意义
          for (const k of cs.kids) if (!k.text && k.w <= 80) extraHide.push(k.el);
        }
      }
    } else if (cs.display === 'flex' && cs.dir.startsWith('column') && cs.rowGap > 40) {
      o.gap = vspace(cs.rowGap) + 'px';
    }
    if (isCard) {
      // 卡片：不要框和内边距；带图标的卡片，图标放左边，文字在右
      for (const k of ['padding', 'padding-left', 'padding-right', 'padding-bottom']) delete o[k];
      o.padding = '10px 0 0';
      const ks = cs.kids;
      if (ks.length >= 2 && !ks[0].text && ks[0].media && ks[0].w <= 72) {
        o.display = 'grid'; o['grid-template-columns'] = '36px minmax(0, 1fr)'; o['column-gap'] = '12px'; o['text-align'] = 'left';
        rec.icon = ks.map(k => k.el);
      }
    }
    rec.over = Object.assign(o, rec.forced);
  }
  const extraHide = [];

  const figSet = new Set();

  // 每个分节胶囊后面的第一段：第一句标成结论句（只加一个 span / class，桌面端没有对应样式，不受影响）
  function markLeads(root) {
    const rows = [...root.querySelectorAll('[class*="pill"]')].map(p => p.parentElement).filter(r => r && r.querySelector('[class^="ln"]'));
    for (const row of rows) {
      if (row.children.length === 5) row.classList.add('cm-sec');
      let node = row, target = null, steps = 0;
      while (node && steps < 4 && !target) {
        let sib = node.nextElementSibling;
        while (sib && steps < 4 && !target) {
          steps++;
          const cands = isTextLeaf(sib) ? [sib] : [...sib.querySelectorAll('p,h1,h2,h3,div')].filter(isTextLeaf).slice(0, 1);
          const c = cands[0];
          if (c && c.textContent.trim().split(/\s+/).length >= 5 && !c.closest('.m-alt')) target = c;
          else if (sib.querySelector('img,video,svg') || sib.offsetHeight > 240) { steps = 9; }
          sib = sib.nextElementSibling;
        }
        node = node.parentElement && node.parentElement.tagName !== 'SECTION' ? node.parentElement : null;
      }
      if (!target) continue;
      const fs = num(getComputedStyle(target).fontSize);
      if (/^H[1-6]$/.test(target.tagName) || fs >= 19) continue;        // 已经有标题句了
      const c = getComputedStyle(target).color.match(/\d+/g) || [0, 0, 0];
      const light = (+c[0] + +c[1] + +c[2]) / 3 > 140;                  // 深色底上的浅色字
      const strong = light ? '#FFFFFF' : '#191919';
      const first = target.firstChild;
      const m = first && first.nodeType === 3 ? first.textContent.match(/^(\s*.+?[.?!。])(\s+)(?=\S)/) : null;
      target.classList.add('cm-haslead');
      if (m && (target.textContent.length - m[1].length) > 20 && m[1].split(/\s+/).length >= 4) {
        const span = document.createElement('span');
        span.className = 'cm-lead';
        span.style.setProperty('--cm-strong', strong);
        span.textContent = m[1].trim();
        first.textContent = ' ' + first.textContent.slice(m[0].length);   // 留一个空格：桌面端这句话仍接在同一段里
        target.insertBefore(span, first);
      } else {
        target.classList.add('cm-lead-all');
        target.style.setProperty('--cm-strong', strong);
      }
    }
  }

  function prepare() {
    document.documentElement.classList.add('cm-measuring');
    for (const b of boards) {
      const root = b.shadowRoot;
      if (!root) continue;
      const st0 = document.createElement('style');
      st0.textContent = SHADOW_CSS;
      root.appendChild(st0);
    }
    if (placeToc) placeToc();
    for (const b of boards) {
      const root = b.shadowRoot;
      if (!root) continue;
      const st = document.createElement('span'); st.hidden = true;
      const body = root.querySelector('.host-body') || root.firstElementChild;
      markLeads(root);
      const before = flows.length;
      walk(body, 0);
      for (let i = before; i < flows.length; i++) flows[i].board = b;
    }
    for (const f of figs) figSet.add(f.el);
    for (const rec of flows) if (!rec.hide) plan(rec);
    for (const el of extraHide) flows.push({ el, hide: true });
    document.documentElement.classList.remove('cm-measuring');
    prepared = true;
  }

  function applyMobile() {
    for (const rec of flows) {
      const { el } = rec;
      if (rec.hide) { el.classList.add('cm-hide'); continue; }
      rec.d = el.getAttribute('style');
      for (const k in rec.over) el.style.setProperty(k, rec.over[k]);
    }
    // 顺序调整放在最后，写在手机端实际参与排版的那个盒子上
    for (const rec of flows) {
      if (rec.meta) for (const row of rec.meta) {
        touch(row); touch(row.children[0]); touch(row.children[1]);
        row.style.cssText += ';display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:9px 0;border-top:1px solid rgba(128,128,128,.28);text-align:left';
        row.children[0].style.margin = '0';
        row.children[1].style.textAlign = 'right';
      }
      if (rec.icon) rec.icon.forEach((k, i) => {
        touch(k);
        if (!i) k.style.cssText += ';grid-row:1 / span ' + (rec.icon.length - 1) + ';margin:2px 0 0;zoom:.8';
        else { k.style.gridColumn = '2'; k.style.marginTop = i === 1 ? '0' : '2px'; k.style.marginBottom = '0'; }
      });
      if (rec.orderFirst) setOrder(rec.orderFirst, '-1');
      if (rec.reorder) for (const [k, n] of rec.reorder) setOrder(k, String(n));
    }
    for (const f of figs) {
      f.d = f.el.getAttribute('style');
      if (f.forced) for (const k of ['position', 'left', 'right', 'top', 'bottom']) if (f.forced[k]) f.el.style.setProperty(k, f.forced[k]);
      if (!f.wrap) {
        f.wrap = document.createElement('div');
        f.wrap.className = 'cm-fig';
        f.el.parentNode.insertBefore(f.wrap, f.el);
        f.wrap.appendChild(f.el);
        f.autoW = !MEDIA.has(f.el.tagName) && !hasPx(f.el.style.width);
        if (f.forced) for (const k of ['order', 'grid-column', 'margin-bottom']) if (f.forced[k]) f.wrap.style.setProperty(k, f.forced[k]);
        if (f.spill) f.wrap.style.justifyContent = 'flex-start';
        f.wrap.addEventListener('click', () => { if (mobile && f.wrap.hasAttribute('data-zoomable')) openViewer(f); });
      }
    }
    for (const f of figs) {
      if (f.autoW) { f.el.style.width = (f.spill ? f.el0w : f.w) + 'px'; f.el.style.boxSizing = 'border-box'; }
      f.el.style.marginLeft = '0'; f.el.style.marginRight = '0';
      if (f.el.style.position === 'relative') { f.el.style.left = 'auto'; }
    }
    for (const j of journeys) { if (!j.box) buildJourney(j); j.el.classList.add('cm-hide'); }
    for (const c of collages) {
      if (!c.wrap) buildCollage(c);
      c.d = c.el.getAttribute('style');
      for (const h of c.heads) h.classList.add('cm-hide');
      c.wrap.classList.toggle('cm-textonly', c.empty);
      if (c.empty) { c.el.style.display = 'none'; continue; }
      c.el.style.marginLeft = -c.box.x + 'px';
      c.el.style.marginTop = -c.box.y + 'px';
      c.el.style.width = c.W + 'px';
      c.el.style.height = c.H + 'px';
      c.el.style.background = 'none';
    }
    for (const b of boards) b.classList.add('cm');
    document.documentElement.classList.add('cm-on');
    mobile = true;
    fit();
  }

  // 脚本额外改过样式的元素：记下原样，切回桌面时还原
  const touched = new Map();
  function touch(el) { if (!touched.has(el)) touched.set(el, el.getAttribute('style')); return el; }
  const ordered = new Map();
  function setOrder(el, v) {
    const f = figs.find(x => x.el === el);
    const target = f && f.wrap ? f.wrap : el;
    if (!ordered.has(target)) ordered.set(target, target.style.order);
    target.style.order = v;
  }

  function applyDesktop() {
    // 先还原额外改过的元素，再还原重排记录（后者保存的是真正的桌面样式）
    for (const [el, d] of touched) { if (d === null) el.removeAttribute('style'); else el.setAttribute('style', d); }
    touched.clear();
    for (const b of boards) b.classList.remove('cm');
    document.documentElement.classList.remove('cm-on');
    for (const rec of flows) {
      if (rec.hide) { rec.el.classList.remove('cm-hide'); continue; }
      if (rec.d === null || rec.d === undefined) rec.el.removeAttribute('style'); else rec.el.setAttribute('style', rec.d);
    }
    for (const f of figs) {
      if (f.d === null || f.d === undefined) f.el.removeAttribute('style'); else f.el.setAttribute('style', f.d);
      if (f.wrap) { f.wrap.removeAttribute('data-zoomable'); f.wrap.removeAttribute('data-scroll'); f.wrap.style.paddingLeft = ''; f.wrap.style.paddingRight = ''; f.wrap.style.marginLeft = ''; f.wrap.style.width = ''; }
    }
    for (const c of collages) {
      if (c.d === null || c.d === undefined) c.el.removeAttribute('style'); else c.el.setAttribute('style', c.d);
      for (const h of c.heads) h.classList.remove('cm-hide');
      c.shift.style.cssText = '';
    }
    for (const j of journeys) j.el.classList.remove('cm-hide');
    for (const [el, v] of ordered) el.style.order = v;
    ordered.clear();
    mobile = false;
    closeViewer();
  }

  function fit() {
    if (!mobile) return;
    fitCollages();
    for (const f of figs) { f.el.style.zoom = '0.01'; f.wrap.style.paddingLeft = '0'; f.wrap.style.paddingRight = '0'; f.wrap.style.marginLeft = ''; f.wrap.style.width = ''; }   // 先收起，量出栏宽
    const vw = document.documentElement.clientWidth;
    const avail = figs.map(f => {
      const r = f.wrap.getBoundingClientRect();
      // 原稿里通栏的图（1300 以上）继续通栏；其余的图左右至少留出页边距
      if (f.w >= 1300) return r.width;
      const left = Math.max(r.left, GUTTER), right = Math.min(r.right, vw - GUTTER);
      f.wrap.style.paddingLeft = (left - r.left) + 'px';
      f.wrap.style.paddingRight = (r.right - right) + 'px';
      return right - left;
    });
    figs.forEach((f, i) => {
      if (f.scroll) {
        // 流程图：保持能读的比例，横向滑动
        const z = Math.min(1, Math.max((vw - GUTTER * 2) / f.w, Math.min(0.8, 380 / f.h)));
        f.el.style.zoom = z.toFixed(4);
        f.wrap.setAttribute('data-scroll', '');
        f.wrap.style.paddingLeft = '0'; f.wrap.style.paddingRight = '0';
        const r = f.wrap.getBoundingClientRect();
        // 顶到屏幕两边滑动，内容起点仍对齐页边距
        f.wrap.style.marginLeft = -r.left + 'px'; f.wrap.style.width = vw + 'px';
        f.el.style.marginLeft = Math.round(GUTTER / z) + 'px'; f.el.style.marginRight = Math.round(GUTTER / z) + 'px';
        if (!f.hint) { f.hint = document.createElement('span'); f.hint.className = 'cm-hint'; f.hint.textContent = 'Swipe to see more'; f.hint.style.marginLeft = '0'; f.wrap.parentNode.insertBefore(f.hint, f.wrap.nextSibling); }
        return;
      }
      const z = Math.min(1, (avail[i] || 1) / f.w);
      f.el.style.zoom = z === 1 ? '' : z.toFixed(4);
      // 缩得很小、里面又有字的图，可以点开看大图
      if (z < 0.62 && f.w >= 600 && !f.video && (f.text > 20 || f.w < 1300)) f.wrap.setAttribute('data-zoomable', ''); else f.wrap.removeAttribute('data-zoomable');
    });
  }

  function fitCollages() {
    const vw = document.documentElement.clientWidth;
    for (const c of collages) {
      if (c.empty) continue;
      const fitZ = (vw - GUTTER * 2) / c.box.w;
      // 宽的拼贴不硬塞进一屏：保持屏幕截图能看清的比例，横向滑动
      let z = Math.min(1, Math.max(fitZ, Math.min(0.62, 520 / c.box.h)));
      if (c.box.w * z <= (vw - GUTTER * 2) * 1.5) z = Math.min(1, fitZ);   // 只差一点就放得下的，直接放进一屏
      c.shift.style.zoom = z.toFixed(4);
      c.shift.style.width = c.box.w + 'px';
      c.shift.style.height = c.box.h + 'px';
      const scrolls = c.box.w * z > vw - GUTTER * 2 + 1;
      c.shift.style.margin = scrolls ? '0 ' + Math.round(GUTTER / z) + 'px' : '0 auto';
      if (scrolls && !c.hint) {
        c.hint = document.createElement('span'); c.hint.className = 'cm-hint'; c.hint.textContent = 'Swipe to see more';
        c.wrap.appendChild(c.hint);
      }
      if (c.hint) c.hint.style.display = scrolls ? '' : 'none';
    }
  }

  // ---------- 大图查看 ----------
  let viewer = null;
  function openViewer(f) {
    closeViewer();
    const root = f.wrap.getRootNode();
    const bg = getComputedStyle(root.querySelector('.host-body > div') || root.host).backgroundColor;
    viewer = document.createElement('div');
    viewer.setAttribute('role', 'dialog');
    viewer.setAttribute('aria-label', 'Enlarged figure');
    viewer.style.cssText = `position:fixed;inset:0;z-index:999;background:${bg};color:${getComputedStyle(f.wrap).color};display:flex;flex-direction:column;font-family:'Instrument Sans',system-ui,sans-serif;text-align:left`;
    const bar = document.createElement('div');
    bar.style.cssText = 'flex:none;display:flex;justify-content:space-between;align-items:center;padding:10px 12px 10px 20px;background:#fff;border-bottom:1px solid #E9E9E9;color:#6F6F6F;font-size:14px';
    bar.innerHTML = '<span>Drag to look around</span>';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Close';
    close.style.cssText = 'font:500 15px/1 inherit;color:#191919;background:#F2F2F2;border:0;border-radius:999px;padding:10px 16px';
    close.addEventListener('click', closeViewer);
    bar.appendChild(close);
    const pane = document.createElement('div');
    pane.style.cssText = 'flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:24px 20px';
    const copy = f.el.cloneNode(true);
    const z = Math.max(0.5, Math.min(1, 720 / f.w));
    copy.style.zoom = z;
    copy.style.margin = '0';
    pane.appendChild(copy);
    viewer.append(bar, pane);
    root.appendChild(viewer);
    document.documentElement.style.overflow = 'hidden';
    close.focus();
  }
  function closeViewer() {
    if (!viewer) return;
    viewer.remove(); viewer = null;
    document.documentElement.style.overflow = '';
  }
  addEventListener('keydown', e => { if (e.key === 'Escape') closeViewer(); });

  // ---------- 章节导航（手机端）----------
  // 不用横向滑动的章节条：栏里只显示「当前是第几节 + 名字」，点一下展开全部章节；封面之后还有一份完整目录
  let placeToc = null;
  const sideBar = document.querySelector('.case-side');
  const sideNav = document.querySelector('.case-side__nav');
  if (sideBar && sideNav) {
    const links = [...sideNav.querySelectorAll('a')];
    const pad = n => String(n).padStart(2, '0');
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'case-jump'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'case-sheet');
    btn.innerHTML = '<span class="case-jump__n"></span><span class="case-jump__t"></span><span class="case-jump__c"></span><svg aria-hidden="true" viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';
    const sheet = document.createElement('nav');
    sheet.id = 'case-sheet'; sheet.className = 'case-sheet'; sheet.hidden = true; sheet.setAttribute('aria-label', 'Sections');
    const toc = document.createElement('nav');
    toc.className = 'case-toc'; toc.setAttribute('aria-label', 'Contents');
    toc.innerHTML = '<p>Contents</p>';
    const list = document.createElement('ol'), tlist = document.createElement('ol');
    links.forEach((l, i) => {
      for (const ol of [list, tlist]) {
        const li = document.createElement('li'), a = document.createElement('a');
        a.href = l.getAttribute('href');
        a.innerHTML = '<span>' + pad(i + 1) + '</span>';
        a.appendChild(document.createTextNode(l.textContent.trim()));
        li.appendChild(a); ol.appendChild(li);
      }
    });
    sheet.appendChild(list); toc.appendChild(tlist);
    sideBar.appendChild(btn); sideBar.appendChild(sheet);
    // 目录放在第一块画板里、封面的正下方
    const firstRoot = boards[0] && boards[0].shadowRoot && boards[0].shadowRoot.querySelector('.host-body > div');
    const kidsTop = firstRoot ? [...firstRoot.children].filter(c => c.tagName !== 'STYLE') : [];
    // 封面 = 开头到第一张大图为止
    const hasMedia = c => c && (c.querySelector('img,video') || /^(IMG|VIDEO|FIGURE)$/.test(c.tagName));
    let cover = kidsTop[0];
    // 等手机端样式注入之后再插入（见 prepare），桌面端永远不会出现这份目录
    if (cover) {
      toc.dataset.m = 'keep';
      placeToc = () => {
        if (toc.isConnected) return;
        // 第一块只是标题、下一块才是封面大图时，封面算到大图为止（此时还是 1440 的布局）
        if (kidsTop[0].offsetHeight < 420 && hasMedia(kidsTop[1])) cover = kidsTop[1];
        // 封面和正文写在同一个 section 里时：目录放在第一个分节胶囊所在的块之前
        const pill = cover.querySelector('[class*="pill"]');
        let block = pill;
        while (block && block.parentElement !== cover) block = block.parentElement;
        if (block && block.previousElementSibling) cover.insertBefore(toc, block);
        else firstRoot.insertBefore(toc, cover.nextSibling);
      };
    }
    const setOpen = open => { sheet.hidden = !open; btn.setAttribute('aria-expanded', String(open)); sideBar.classList.toggle('is-open', open); };
    btn.addEventListener('click', () => setOpen(sheet.hidden));
    // 点目录：滚到那一节的顶部（停在吸顶栏下面）；上面的图片晚加载把位置顶下去时再校正一次
    const go = id => {
      const t = document.getElementById(id);
      if (!t) return;
      const top = () => Math.round(t.getBoundingClientRect().top + scrollY - sideBar.offsetHeight + 1);
      let last = top();
      scrollTo(0, last);
      for (const ms of [250, 700, 1400]) setTimeout(() => {
        if (Math.abs(scrollY - last) > 6) return;      // 读者自己滚动了，不打扰
        last = top(); scrollTo(0, last);
      }, ms);
      history.replaceState(null, '', '#' + id);
    };
    const onJump = e => {
      const a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || !mobile) return;
      e.preventDefault(); setOpen(false); go(a.getAttribute('href').slice(1));
    };
    sheet.addEventListener('click', onJump);
    toc.addEventListener('click', onJump);
    document.addEventListener('click', e => { if (!sheet.hidden && !sideBar.contains(e.target)) setOpen(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
    const paint = () => {
      const i = Math.max(0, links.findIndex(l => l.hasAttribute('aria-current')));
      btn.querySelector('.case-jump__n').textContent = pad(i + 1);
      btn.querySelector('.case-jump__t').textContent = links[i] ? links[i].textContent.trim() : '';
      btn.querySelector('.case-jump__c').textContent = (i + 1) + ' / ' + links.length;
      [...list.children].forEach((li, k) => { if (k === i) li.firstChild.setAttribute('aria-current', 'location'); else li.firstChild.removeAttribute('aria-current'); });
    };
    new MutationObserver(paint).observe(sideNav, { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
    paint();
  }

  function sync() {
    if (MQ.matches) { if (!prepared) prepare(); if (!mobile) applyMobile(); else fit(); }
    else if (mobile) applyDesktop();
  }
  MQ.addEventListener('change', sync);
  addEventListener('resize', () => { if (mobile) fit(); });
  addEventListener('load', () => { if (mobile) fit(); });
  sync();
})();
