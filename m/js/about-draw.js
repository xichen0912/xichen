// About 页的手写批注：先把头像画出来。
// 用户自己往下滚时，亮点上依次出现手画的圈或下划线，最后圈住 Get in touch。没有连线，也没有笔。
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
      const x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k;
      pts.push([cx + x + y * .07, cy + y - x * Math.min(.05, 5 / rx)]);                   // 整体略微倾斜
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

  // 下划线：从左划到右，再快速带回来一小段，像随手划的
  const under = (b, seed) => {
    const y = b.b + 3, j = n => (rnd(seed + n) - .5) * 3;
    return [[b.x - 5, y + 1 + j(1)], [b.x + b.w * .35, y - 1 + j(2)], [b.x + b.w * .7, y + j(3)], [b.r + 7, y - 2 + j(4)],
            [b.r + 3, y + 2.5], [b.x + b.w * .72, y + 5 + j(5)], [b.x + b.w * .45, y + 5.5 + j(6)]];
  };

  let rings = [], ready = reduce, raf = 0, last = 0;
  const DUR = 450;                                   // 一个标记画多久（毫秒）
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  // 给每个标记一个颗粒滤镜：边缘发毛、中间有小断点，不像矢量线那么光滑
  function grain(defs, id, path, seed) {
    const bb = path.getBBox(), pad = 12;
    const f = document.createElementNS(NS, 'filter');
    f.setAttribute('id', id); f.setAttribute('filterUnits', 'userSpaceOnUse');
    f.setAttribute('x', bb.x - pad); f.setAttribute('y', bb.y - pad);
    f.setAttribute('width', bb.width + pad * 2); f.setAttribute('height', bb.height + pad * 2);
    f.innerHTML = `<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${seed}" result="n"/>` +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 2.3" result="g"/>' +
      '<feComposite in="d" in2="g" operator="in"/>';
    defs.append(f);
    path.setAttribute('filter', `url(#${id})`);
  }

  function build() {
    svg.replaceChildren();
    const docH = document.documentElement.scrollHeight, W = document.documentElement.clientWidth;
    svg.setAttribute('width', W); svg.setAttribute('height', docH);
    svg.style.height = docH + 'px';
    const defs = document.createElementNS(NS, 'defs'); svg.append(defs);
    const old = rings; rings = [];

    // 亮点上的标记：data-ring="underline" 是下划线，其余是圈
    document.querySelectorAll('[data-ring]').forEach((el, i) => {
      const b = box(el);
      const pts = el.dataset.ring === 'underline' ? under(b, i * 17 + 3)
        : loop(b.x + b.w / 2, b.y + b.h / 2, b.w / 2 + 9, b.h / 2 + 7, i * 31 + 7, 1.16, -2.7);
      const ring = mk('draw__ring', smooth(pts));
      ring.at = b.y + b.h / 2 + 20;
      rings.push(ring);
    });
    // 最后一个：Get in touch
    const g = box(document.querySelector('.getintouch strong'));
    const pad = Math.min(30, Math.max(8, (W - g.w) / 2 - 10));          // 窄屏上圈不能出屏
    const fin = mk('draw__ring draw__ring--big', smooth(loop(g.x + g.w / 2, g.y + g.h / 2 + 7, g.w / 2 + pad, g.h / 2 + 11, 99, 1.2, -2.7)));
    fin.at = g.y + g.h / 2;
    rings.push(fin);
    rings.forEach((r, i) => {
      grain(defs, 'grain' + i, r.p, i + 2);
      if (old[i]) { r.t = old[i].t; r.want = old[i].want; }           // 重算时保留已经画好的
    });
    update();
  }

  // 触发线在视口 85% 处：词刚进入视野就开始画；滚到底时全部画上
  function update() {
    const tip = scrollY + innerHeight * .85;
    const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    rings.forEach(r => { r.want = reduce || (ready && (tip >= r.at || atBottom)) ? 1 : 0; if (reduce) r.t = 1; });
    if (!raf) raf = requestAnimationFrame(step);
  }

  function step(now) {
    raf = 0;
    const dt = Math.min(50, now - (last || now)); last = now;
    // 一次只画一个，按从上到下的顺序；排队的多就画快一点
    const queue = rings.filter(r => r.want && r.t < 1), cur = queue[0];
    let busy = false;
    rings.forEach(r => {
      if (r === cur) { r.t = Math.min(1, r.t + dt / (queue.length > 1 ? DUR * .5 : DUR)); busy = true; }
      else if (!r.want && r.t > 0) { r.t = Math.max(0, r.t - dt / 250); busy = true; }      // 往回滚：收回去
      r.p.style.strokeDashoffset = r.len * (1 - ease(r.t));
    });
    if (busy) raf = requestAnimationFrame(step); else last = 0;
  }

  // 鼠标移到被标记的词上：重描一遍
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

  // 头像画完（约 2.4 秒）之后，批注才开始
  const start = () => { ready = true; update(); };
  if (reduce) avatar.classList.add('is-done');
  else setTimeout(start, 2500);
  (document.fonts?.ready || Promise.resolve()).then(() => requestAnimationFrame(build));
  addEventListener('load', build);
})();
