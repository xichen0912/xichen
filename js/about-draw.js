// About 页的蜡笔圈注：先把头像画出来，蜡笔躺在她脚边。
// 用户自己往下滚时，蜡笔只在亮点上画圈，最后圈住 Get in touch；没有连线。
// 不自动滚屏；系统开了“减少动态效果”时直接显示画好的样子。
(() => {
  const svg = document.querySelector('.draw');
  const avatar = document.querySelector('.avatar');
  if (!svg || !avatar) return;
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 文档坐标下的位置
  const box = el => {
    const r = el.getBoundingClientRect();
    return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, r: r.right + scrollX, b: r.bottom + scrollY };
  };
  // 固定的伪随机：同一个位置每次抖动一样，重算时线不会跳
  const rnd = seed => { const x = Math.sin(seed * 127.1) * 43758.5453; return x - Math.floor(x); };

  // 把一串点连成平滑曲线（Catmull-Rom 转贝塞尔）
  const smooth = pts => {
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const seg = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      // 控制柄不超过这一段长度的 40%，急转弯时不会甩出一个小尖钩
      const handle = (vx, vy) => { const l = Math.hypot(vx, vy) || 1, k = Math.min(1, seg * .4 / l); return [vx * k, vy * k]; };
      const h1 = handle((p2[0] - p0[0]) / 6, (p2[1] - p0[1]) / 6), h2 = handle((p3[0] - p1[0]) / 6, (p3[1] - p1[1]) / 6);
      d += ` C${(p1[0] + h1[0]).toFixed(1)} ${(p1[1] + h1[1]).toFixed(1)} ${(p2[0] - h2[0]).toFixed(1)} ${(p2[1] - h2[1]).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
  };
  // 手画的圈：不太圆，首尾错开一点
  const loop = (cx, cy, rx, ry, seed, turns = 1.12, from = -2.4) => {
    const pts = [], n = Math.round(22 * turns);
    for (let i = 0; i <= n; i++) {
      const t = from + (i / n) * turns * Math.PI * 2;
      const k = 1 + (rnd(seed + i) - .5) * .1 + (i / n) * .06;
      pts.push([cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k]);
    }
    return pts;
  };

  const mk = (cls, d) => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('class', cls); p.setAttribute('d', d);
    svg.append(p);
    const len = p.getTotalLength();
    p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
    return { p, len, t: 0, want: 0 };
  };

  let rings = [], ready = reduce, raf = 0, crayon = null, angle = 0, home = [0, 0], rest = [0, 0];
  let key = 'home', shownKey = '', arriveAt = 0, last = 0;
  const DUR = 450;                                   // 一个圈画多久（毫秒）
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  function build() {
    svg.replaceChildren();
    const docH = document.documentElement.scrollHeight, W = document.documentElement.clientWidth;
    svg.setAttribute('width', W); svg.setAttribute('height', docH);
    svg.style.height = docH + 'px';
    const old = rings; rings = [];

    // 亮点上的圈
    document.querySelectorAll('[data-ring]').forEach((el, i) => {
      const b = box(el);
      const ring = mk('draw__ring', smooth(loop(b.x + b.w / 2, b.y + b.h / 2, b.w / 2 + 14, b.h / 2 + 9, i * 31 + 7)));
      ring.at = b.y + b.h / 2 + 20;
      rings.push(ring);
    });
    // 最后一个：Get in touch
    const g = box(document.querySelector('.getintouch strong'));
    const pad = Math.min(30, Math.max(8, (W - g.w) / 2 - 10));          // 窄屏上圈不能出屏
    const gry = g.h / 2 + 14;
    const fin = mk('draw__ring', smooth(loop(g.x + g.w / 2, g.y + g.h / 2, g.w / 2 + pad, gry, 99)));
    fin.at = g.y + g.h / 2;
    rings.push(fin);
    // 重算（改窗口大小、字体加载完）时保留已经画好的圈
    rings.forEach((r, i) => { if (old[i]) { r.t = old[i].t; r.want = old[i].want; } });

    // 蜡笔：笔尖在原点，笔身朝 +x 方向
    crayon = document.createElementNS(NS, 'g');
    crayon.setAttribute('class', 'draw__crayon');
    crayon.innerHTML = '<path class="draw__crayon-tip" d="M0 0 L11 -6 L11 6 Z"/><rect class="draw__crayon-body" x="11" y="-6" height="12" rx="2"/><rect class="draw__crayon-wrap" y="-6" height="12"/>';
    svg.append(crayon);
    const a = box(avatar);
    home = [Math.min(a.x + a.w * 1.04, W - 60), a.y + a.h * .9];        // 躺在她脚边的地上
    // 画完后躺在 Get in touch 旁边；右边放不下就放到圈的下面
    rest = g.r + pad + 80 < W ? [g.r + pad + 22, g.y + g.h / 2 + gry * .7] : [g.x + g.w / 2 - 20, g.y + g.h / 2 + gry + 22];
    shownKey = '';
    update();
  }

  // 圈的触发线在视口 85% 处：词刚进入视野就开始画；滚到底时全部画上
  function update() {
    const tip = scrollY + innerHeight * .85;
    const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    rings.forEach(r => { r.want = reduce || (ready && (tip >= r.at || atBottom)) ? 1 : 0; if (reduce) r.t = 1; });
    if (!raf) raf = requestAnimationFrame(step);
  }

  function step(now) {
    raf = 0;
    const dt = Math.min(50, now - (last || now)); last = now;
    // 一次只画一个圈，按从上到下的顺序；排队的多就画快一点
    const queue = rings.filter(r => r.want && r.t < 1);
    const cur = queue[0];
    const done = rings.filter(r => r.t >= 1).length;
    key = cur ? 'r' + rings.indexOf(cur) : !rings.some(r => r.t > 0) ? 'home' : rings[rings.length - 1].t >= 1 ? 'rest' : 'away';
    let busy = false;
    // 蜡笔换地方：先淡出，再到新位置淡入，不在文字上飞来飞去
    if (key !== shownKey) {
      if (!arriveAt) { arriveAt = now + (shownKey && shownKey !== 'away' && !reduce ? 90 : 0); crayon.classList.remove('is-on'); }
      if (now >= arriveAt) { shownKey = key; arriveAt = 0; angle = key[0] === 'r' ? -20 : 0; }
      busy = true;
    }
    const arrived = shownKey === key;
    rings.forEach(r => {
      if (r.want && r === cur && arrived) { r.t = Math.min(1, r.t + dt / (queue.length > 1 ? DUR * .5 : DUR)); busy = true; }
      else if (!r.want && r.t > 0) { r.t = Math.max(0, r.t - dt / 250); busy = true; }      // 往回滚：圈收回去
      r.p.style.strokeDashoffset = r.len * (1 - ease(r.t));
    });
    if (arrived) {
      let p = home, want = 0;
      if (cur) {
        const l = cur.len * ease(cur.t), a = cur.p.getPointAtLength(l), b = cur.p.getPointAtLength(Math.max(0, l - 3));
        p = [a.x, a.y]; want = -58 + Math.max(-1, Math.min(1, (a.x - b.x) / 3)) * 16;    // 画的时候立起来，随方向稍微倾斜
      } else if (key === 'rest') p = rest;
      angle += (want - angle) * .22;
      if (Math.abs(want - angle) > .5) busy = true;
      const len = Math.max(20, 42 - done * 4);                                           // 每画一个圈短一点
      crayon.querySelector('.draw__crayon-body').setAttribute('width', len);
      const wrap = crayon.querySelector('.draw__crayon-wrap');
      wrap.setAttribute('x', (11 + len * .3).toFixed(1)); wrap.setAttribute('width', (len * .5).toFixed(1));
      crayon.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)}) rotate(${angle.toFixed(1)})`);
      crayon.classList.toggle('is-on', key !== 'away');
    }
    if (busy) raf = requestAnimationFrame(step);
  }

  // 鼠标移到被圈的词上：蜡笔回来重描一遍
  document.querySelectorAll('[data-ring]').forEach((el, i) => {
    el.addEventListener('pointerenter', () => {
      const r = rings[i];
      if (!r || r.t < 1 || reduce) return;
      r.t = 0;
      if (!raf) raf = requestAnimationFrame(step);
    });
  });

  let pending = false;
  addEventListener('scroll', () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; update(); });
  }, { passive: true });
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(build, 150); });

  // 头像画完（约 2.4 秒）之后，蜡笔才开始工作
  const start = () => { ready = true; update(); };
  if (reduce) avatar.classList.add('is-done');
  else setTimeout(start, 2500);
  (document.fonts?.ready || Promise.resolve()).then(() => requestAnimationFrame(build));
  addEventListener('load', build);
})();
