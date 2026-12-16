// About 页的蜡笔线：先把头像画出来，再跟着用户自己的滚动一路往下画，
// 路过时把几处亮点圈起来，最后圈住 Get in touch。
// 不自动滚屏；系统开了“减少动态效果”时直接显示画好的样子。
(() => {
  const svg = document.querySelector('.draw');
  const avatar = document.querySelector('.avatar');
  if (!svg || !avatar) return;
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = () => innerWidth >= 900;       // 窄屏不画连线，只留头像和圈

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
    return { p, len };
  };

  let main = null, rings = [], samples = [], shown = 0, target = 0, ready = reduce, raf = 0, crayon = null, angle = 0;

  function build() {
    svg.replaceChildren();
    const docH = document.documentElement.scrollHeight;
    svg.setAttribute('width', document.documentElement.clientWidth);
    svg.setAttribute('height', docH);
    svg.style.height = docH + 'px';
    main = null; rings = []; samples = []; crayon = null;

    // 圈住亮点
    document.querySelectorAll('[data-ring]').forEach((el, i) => {
      const b = box(el);
      const ring = mk('draw__ring', smooth(loop(b.x + b.w / 2, b.y + b.h / 2, b.w / 2 + 14, b.h / 2 + 9, i * 31 + 7)));
      ring.at = b.y + b.h / 2; ring.on = false;
      rings.push(ring);
    });

    if (!wide()) {
      // 窄屏没有连线，Get in touch 也用一个圈
      const g = box(document.querySelector('.getintouch strong'));
      const ring = mk('draw__ring', smooth(loop(g.x + g.w / 2, g.y + g.h / 2, g.w / 2 + 16, g.h / 2 + 10, 99)));
      ring.at = g.y - innerHeight * .25; ring.on = false;
      rings.push(ring);
    }
    if (wide()) {
      const a = box(avatar), hello = box(document.getElementById('hello'));
      const W = document.documentElement.clientWidth, cx = W / 2;
      const pts = [];
      // 从蜡笔笔尖出发，向右滑出去，再绕回左边
      const sx = a.x + a.w * 1.04, sy = a.y + a.h * .9;      // 蜡笔躺在她脚边的地上，线从笔尖开始
      pts.push([sx, sy], [sx + W * .10, sy + 6], [cx + W * .27, sy + hello.h * .10], [cx + W * .33, sy + hello.h * .26],
               [cx + W * .22, sy + hello.h * .40], [cx - W * .02, sy + hello.h * .46], [cx - W * .2, hello.b - 34]);
      // 每个区块：从标题右侧擦过，绕到标题下面，沿左栏往下
      document.querySelectorAll('.row').forEach((row, i) => {
        const r = box(row), t = box(row.querySelector('.row__title'));
        const span = document.createRange(); span.selectNodeContents(row.querySelector('.row__title'));
        const tr = span.getBoundingClientRect();           // 标题文字本身的宽度
        const right = tr.right + scrollX + 34, left = t.x;
        t.y = tr.top + scrollY; t.b = tr.bottom + scrollY; t.h = tr.height;   // 标题格子会被拉到整行高，用文字本身的高度
        const j = (rnd(i + 3) - .5) * 16;
        const fullWidth = row.querySelector('.skills');    // 内容占满三栏的区块：线贴着页边走
        const low = Math.min(t.b + 90, r.b - 50);
        pts.push([right + 6 + j, t.y - 12], [right + 6, t.b + 4]);   // 从标题右侧直着下来，不压标题
        if (fullWidth) pts.push([left + 20, t.b + 26], [Math.max(10, left - 22), t.b + 84], [Math.max(10, left - 22), r.b - 60]);
        else {
          pts.push([left + 70 + j, low]);                            // 绕到标题下面的空白里
          if (r.h > 420) pts.push([left + 96 - j, r.y + r.h * .58], [left + 120 + j, r.b - 30]);
        }
      });
      // 结尾：绕到 Get in touch，把它圈起来
      const g = box(document.querySelector('.getintouch strong'));
      const gcx = g.x + g.w / 2, gcy = g.y + g.h / 2, rx = g.w / 2 + 40, ry = g.h / 2 + 22;
      const ring = loop(gcx, gcy, rx, ry, 99, 1.18, Math.PI * .92);
      pts.push([ring[0][0] - 150, ring[0][1] - 40], ...ring);
      const d = smooth(pts);
      mk('draw__line draw__line--soft', d);
      main = mk('draw__line', d);
      main.soft = svg.querySelector('.draw__line--soft');
      // 采样：画到多长时，笔尖最低到过哪里
      let maxY = -1;
      for (let l = 0; l <= main.len; l += 10) {
        const y = main.p.getPointAtLength(l).y;
        maxY = Math.max(maxY, y);
        samples.push([l, maxY]);
      }
      main.endY = g.y;
      // 蜡笔：笔尖在原点，笔身朝 +x 方向；越画越短
      crayon = document.createElementNS(NS, 'g');
      crayon.setAttribute('class', 'draw__crayon');
      crayon.innerHTML = '<path class="draw__crayon-tip" d="M0 0 L11 -6 L11 6 Z"/><rect class="draw__crayon-body" x="11" y="-6" height="12" rx="2"/><rect class="draw__crayon-wrap" y="-6" height="12"/>';
      svg.append(crayon);
      angle = 0;
    }
    update(true);
  }

  // 笔尖跟到视口的 62% 处；滚到底时画完
  function tipY() { return scrollY + innerHeight * .62; }
  function update(jump) {
    const tip = tipY();
    const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    if (main) {
      if (atBottom || reduce) target = main.len;
      else {
        let lo = 0, hi = samples.length - 1;
        while (lo < hi) { const m = (lo + hi + 1) >> 1; samples[m][1] <= tip ? lo = m : hi = m - 1; }
        target = samples[lo][0];
      }
      if (jump || reduce || !ready) { shown = ready ? (jump || reduce ? target : shown) : 0; paint(); }
    }
    rings.forEach(r => {
      const on = reduce || (ready && (tip >= r.at + 20 || atBottom));
      if (on !== r.on) { r.on = on; r.p.classList.toggle('is-on', on); r.p.style.strokeDashoffset = on ? 0 : r.len; }
    });
    if (!raf && ready && main) raf = requestAnimationFrame(step);
  }
  function paint() {
    const off = Math.max(0, main.len - shown);
    main.p.style.strokeDashoffset = off;
    main.soft.style.strokeDasharray = main.len; main.soft.style.strokeDashoffset = off;
    if (!crayon) return;
    const p = main.p.getPointAtLength(shown), q = main.p.getPointAtLength(Math.max(0, shown - 3));
    const progress = shown / main.len;
    const resting = !ready || progress > .999;                 // 开始前和画完后：平放在地上
    // 画的时候像被手握着：笔身朝右上，随前进方向稍微倾斜
    const lean = Math.max(-1, Math.min(1, (p.x - q.x) / 3));
    const want = resting ? 0 : -58 + lean * 16;
    angle += (want - angle) * (resting ? .18 : .25);
    const body = 42 - 28 * progress;                           // 越画越短
    crayon.querySelector('.draw__crayon-body').setAttribute('width', body.toFixed(1));
    const wrap = crayon.querySelector('.draw__crayon-wrap');
    wrap.setAttribute('x', (11 + body * .3).toFixed(1)); wrap.setAttribute('width', (body * .5).toFixed(1));
    crayon.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${angle.toFixed(1)})`);
    crayon.classList.toggle('is-on', true);
  }
  function step() {
    raf = 0;
    if (!main) return;
    const gap = target - shown;
    if (Math.abs(gap) < .5) {
      shown = target; paint();
      const settle = (!ready || shown / main.len > .999) ? 0 : null;       // 平放时等角度转完
      if (settle === 0 && Math.abs(angle) > .5) raf = requestAnimationFrame(step);
      else if (settle === null && Math.abs(angle + 58) > 20) raf = requestAnimationFrame(step);
      return;
    }
    // 追上目标：离得远时快一点，但有上限，看起来像在画而不是瞬移
    shown += Math.sign(gap) * Math.min(Math.abs(gap), Math.max(6, Math.abs(gap) * .12), 90);
    paint();
    raf = requestAnimationFrame(step);
  }

  document.querySelectorAll('[data-ring]').forEach((el, i) => {
    el.addEventListener('pointerenter', () => {
      const r = rings[i];
      if (!r || !r.on || reduce) return;
      r.p.style.transition = 'none'; r.p.style.strokeDashoffset = r.len;
      r.p.getBoundingClientRect();                         // 强制应用，再放开过渡
      r.p.style.transition = ''; r.p.style.strokeDashoffset = 0;
    });
  });

  let pending = false;
  addEventListener('scroll', () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; update(false); });
  }, { passive: true });
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(build, 150); });

  // 头像画完（约 2.4 秒）之后，线才从脚边接着画出去
  const start = () => { ready = true; update(false); };
  if (reduce) avatar.classList.add('is-done');
  else setTimeout(start, 2500);
  (document.fonts?.ready || Promise.resolve()).then(() => requestAnimationFrame(build));
  addEventListener('load', build);
})();
