// 브리핑 카드 HTML 위에 움직임을 얹는다(모션그래픽판 시안 · 2026-12-06).
// 카드 마크업은 건드리지 않고 render-cards-day.mjs 가 만든 HTML 을 그대로 연 뒤 이 파일을 넣는다.
// window.render(t) 는 t초의 모습을 그린다 — 같은 t 면 언제나 같은 화면(한 화면씩 찍기 위함).
// 움직임이 끝나면 모든 스타일을 지워 게시 카드와 같은 화면으로 돌아간다(animate-card.mjs 가 대조한다).
(() => {
  const cl = x => Math.min(1, Math.max(0, x));
  const out = x => 1 - Math.pow(1 - cl(x), 3);
  const inout = x => { x = cl(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const pop = x => { x = cl(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const T = [];
  let END = 0;
  const span = (s, d) => { END = Math.max(END, s + d); return t => cl((t - s) / d); };

  const fadeUp = (el, s, d = 0.5, dy = 18) => {
    const k = span(s, d);
    T.push(t => { const p = k(t); el.style.opacity = p >= 1 ? '' : out(p); el.style.translate = p >= 1 ? '' : `0 ${((1 - out(p)) * dy).toFixed(2)}px`; });
  };
  const fade = (el, s, d = 0.4) => { const k = span(s, d); T.push(t => { const p = k(t); el.style.opacity = p >= 1 ? '' : out(p); }); };
  const grow = (el, s, d, origin) => {
    const k = span(s, d);
    T.push(t => { const p = k(t); el.style.transformOrigin = p >= 1 ? '' : origin; el.style.scale = p >= 1 ? '' : `${out(p).toFixed(4)} 1`; });
  };
  // 숫자가 0 에서 올라간다. 끝나면 원래 글자로 정확히 돌려놓는다. 옆 글자가 밀리지 않게 최종 폭을 미리 잡는다.
  // 「A → B」(이전 → 현재)는 A 와 화살표를 먼저 보이고 B 만 센다(2026-12-07).
  // 세는 동안 숫자 칸 고정(2026-12-30 사용자 「다른 페이지에서도 이런 류의 일이 발생하지 않게」): 숫자마다 글자 폭이 달라(「1」은 좁다) 끝 숫자보다 넓어지는 순간이 있다.
  // 최소 폭만 잡으면 그때마다 옆 글자가 밀리고(3장 등락률이 좌우로 14px), 줄이 꽉 찬 날은 줄 끝 낱말이 다음 줄로 넘어갔다 돌아와 제목이 위아래로 튄다(12-30 저녁 1장 13번).
  // → 칸 폭을 끝 숫자 폭으로 묶고, 세는 동안은 모든 숫자의 폭이 같은 글자꼴(tabular-nums)로 쓴다. 그 글자꼴로 쓴 끝 숫자가 칸보다 넓으면 그 비율만큼 가로로 줄인다 —
  //   비율이 하나라 세는 동안 글자 크기가 흔들리지 않는다(글자 사이를 좁히면 「0.54%」처럼 숫자끼리 겹쳐 뭉개졌다). 끝 숫자가 되면 원래 글자 그대로.
  const holdW = el => {
    const cs = getComputedStyle(el), inl = cs.display === 'inline', w = inl ? el.getBoundingClientRect().width : parseFloat(cs.width), fin = el.textContent;
    const keys = ['display', 'width', 'whiteSpace'], old = keys.map(q => el.style[q]);
    let box = null, r = 1;
    return {
      set: txt => {
        if (inl) el.style.display = 'inline-block';
        el.style.width = w + 'px'; el.style.whiteSpace = 'nowrap';
        if (txt === fin) { if (box || el.textContent !== fin) { el.textContent = fin; box = null; } return; }
        if (!box) {
          box = document.createElement('span'); Object.assign(box.style, { display: 'inline-block', fontVariantNumeric: 'tabular-nums', transformOrigin: '0 50%' });
          box.textContent = fin; el.replaceChildren(box); r = Math.min(1, w / parseFloat(getComputedStyle(box).width)); if (r < 1) box.style.scale = `${r.toFixed(4)} 1`;
        }
        box.textContent = txt;
      },
      done: () => { box = null; keys.forEach((q, i) => { el.style[q] = old[i]; }); },
    };
  };
  const count = (el, s, d = 0.9) => {
    const txt = el.textContent;
    const ar = txt.indexOf('→'), head = ar >= 0 ? txt.slice(0, ar + 1) + ' ' : '', body = ar >= 0 ? txt.slice(ar + 1).trim() : txt.trim();
    const m = body.match(/^(\D*?)([+\-−]?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
    if (!m) return fadeUp(el, s, 0.4);
    const dec = (m[3].split('.')[1] || '').length, comma = m[3].includes(','), num = +m[3].replace(/,/g, '');
    const f = v => comma ? v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec);
    const hw = holdW(el);
    const k = span(s, d);
    T.push(t => {
      const p = k(t);
      if (p >= 1) { hw.done(); el.textContent = txt; el.style.opacity = ''; return; }
      hw.set(head + m[1] + m[2] + f(num * out(p)) + m[4]);
      el.style.opacity = cl((t - s) / 0.12);
    });
  };
  // 제목 낱말이 하나씩 쌓인다. 끝나면 원래 글로 돌려놓는다(줄바꿈 자리가 같도록 낱말 사이 빈칸을 그대로 둔다).
  const NUM = /^(\D*?)([+\-−]?)(\d[\d,]*(?:\.\d+)?)(.*)$/;
  // 글이 줄을 바꾸는 글자 자리(UTF-16 위치, 첫 줄 빼고) — 글꼴이 다 실린 뒤 원래 글에서 잰다
  const lineStarts = el => {
    const r = document.createRange(), w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), res = [];
    let off = 0, top = null, n;
    while ((n = w.nextNode())) {
      for (let i = 0; i < n.length; i++) {
        const c = n.data.charCodeAt(i);
        if (/\s/.test(n.data[i]) || (c >= 0xDC00 && c <= 0xDFFF)) continue;
        r.setStart(n, i); r.setEnd(n, i + 1);
        const b = r.getBoundingClientRect(); if (!b.height) continue;
        if (top !== null && b.top > top + b.height / 2) res.push(off + i);
        if (top === null || b.top > top + b.height / 2) top = b.top;
      }
      off += n.length;
    }
    return res;
  };
  // 글을 칸(낱말 · 숫자)으로 나눠 넣는다 — 빈칸이 아닌 조각의 칸을 돌려준다.
  // 원래 글이 줄을 바꾸던 자리에 줄바꿈을 넣는다 — 낱말 칸(inline-block)은 안에서 줄이 안 갈려, 붙어 있는 덩어리(「0.16%↑…마이크론」)가
  // 통째로 다음 줄로 밀려 움직이는 동안만 3줄이 됐다(2026-12-10 아침 1장 · 끝나면 2줄). 그 자리 말고는 줄이 바뀌지 않게 nowrap(2026-12-30) — 끝나면 unsplit 으로 원래 글.
  const splitLines = (el, parts, brk) => {
    el.textContent = ''; if (getComputedStyle(el).whiteSpace === 'normal') { el.dataset.ws = el.style.whiteSpace; el.style.whiteSpace = 'nowrap'; }
    let at = 0; const sp = [];
    const add = w => { if (!w) return; const x = document.createElement('span'); x.textContent = w; if (w.trim()) { x.style.display = 'inline-block'; sp.push(x); } el.appendChild(x); };
    for (const w of parts) {
      let a = 0;
      for (const b of brk) if (b > 0 && b >= at + a && b < at + w.length) { add(w.slice(a, b - at)); el.appendChild(document.createElement('br')); a = b - at; }
      add(w.slice(a)); at += w.length;
    }
    return sp;
  };
  const unsplit = (el, txt) => { el.textContent = txt; if (el.dataset.ws != null) { el.style.whiteSpace = el.dataset.ws; delete el.dataset.ws; } };
  const words =(el, s, gap = 0.06, d = 0.35, o = {}) => {
    const txt = el.textContent, parts = txt.split(/([^\S ]+)/), nW = parts.filter(w => w.trim()).length;   // 줄바꿈 없는 공백(U+00A0)으로 붙인 말은 한 덩어리로 등장(12-08 — 「반도체 / -1.69%」 갈라짐)
    const wg = 0.045, wd = 0.4, brk = lineStarts(el);
    const starts = new Set(); parts.reduce((a, w) => (starts.add(a), a + w.length), 0);
    const cut = brk.filter(b => !starts.has(b)).length;   // 낱말 안에서 갈린 자리 — 갈린 뒤 조각이 한 낱말로 더 나온다
    const endT = (o.wave ? o.wave + wg * (nW + cut) + wd : s + gap * (nW + cut) + d + (o.count ? 0.6 : 0));
    const k = span(s, endT - s);
    let on = false, sp = [];
    T.push(t => {
      if (k(t) >= 1) { if (on) { unsplit(el, txt); on = false; } return; }
      if (!on) {
        sp = splitLines(el, parts, brk);
        if (o.count) sp.forEach(x => { const m = x.textContent.match(NUM); if (m) { x._o = x.textContent; x._m = m; x._h = holdW(x); } });
        on = true;
      }
      sp.forEach((x, i) => {
        const p = cl((t - s - i * gap) / d), bw = o.wave ? Math.sin(Math.PI * cl((t - o.wave - i * wg) / wd)) : 0; x.style.opacity = out(p); x.style.translate = `0 ${((1 - out(p)) * 14 - 6 * bw).toFixed(2)}px`;
        if (x._m) { const q = cl((t - s - i * gap) / 0.6), m = x._m, dec = (m[3].split('.')[1] || '').length, v = parseFloat(m[3].replace(/,/g, '')) * out(q); x._h.set(q >= 1 ? x._o : m[1] + m[2] + (m[3].includes(',') ? v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec)) + m[4]); }   // 세는 동안에도 천 단위 쉼표(12-08 — 「5,241」이 「5241」로 보였다)
        if (o.wave) x.style.color = bw > 0.001 ? mixRGB(o.base, o.acc, bw) : '';
      });
    });
  };
  // 글 안의 「…%」 숫자를 모두 0 에서 센다(글 안에 다른 요소가 없을 때만). 끝나면 원래 글로.
  const rgb = c => (c.match(/[\d.]+/g) || [255, 255, 255]).slice(0, 3).map(Number);
  const mixRGB = (a, b, k) => { const A = rgb(a), B = rgb(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',') + ')'; };
  const countPct = (el, s, d = 0.7) => {
    const txt = el.textContent, re = /([+\-−]?)(\d[\d,]*(?:\.\d+)?)%/g;
    if (el.children.length || !re.test(txt)) return;
    const k = span(s, d), brk = lineStarts(el), parts = txt.split(/([+\-−]?\d[\d,]*(?:\.\d+)?%)/);   // 퍼센트 숫자마다 칸을 만들어 폭을 묶는다 — 뒤 글자가 밀리지 않고 줄도 안 바뀐다(2026-12-30)
    let sp = null;
    T.push(t => {
      const p = k(t);
      if (p >= 1) { if (sp) { unsplit(el, txt); sp = null; } return; }
      if (!sp) sp = splitLines(el, parts, brk).map(x => ({ x, m: x.textContent.match(/^([+\-−]?)(\d[\d,]*(?:\.\d+)?)%$/) })).filter(q => q.m).map(q => ({ ...q, h: holdW(q.x) }));
      sp.forEach(({ m, h }) => h.set(m[1] + (parseFloat(m[2].replace(/,/g, '')) * out(p)).toFixed((m[2].split('.')[1] || '').length) + '%'));
    });
  };
  // 「넘겨보세요 →」: 오른쪽으로 두 번 톡톡
  const nudge = (x, s, d = 0.75) => {
    const k = span(s, d);
    T.push(t => { const p = k(t); if (p <= 0 || p >= 1) { x.style.translate = ''; return; } x.style.translate = `${(Math.sin(Math.PI * ((p * 2) % 1)) * 14).toFixed(1)}px 0`; });
  };
  const fz = el => parseFloat(getComputedStyle(el).fontSize) || 0;
  // 막대 한 줄: 이름 → 막대(0선에서 좌우로 · 또는 막대 + 금액) → 값
  const barRow = ([lab, bar, val], s) => {
    if (lab) fade(lab, s, 0.35);
    if (bar) {
      const cs = getComputedStyle(bar);
      if (cs.display === 'flex' && bar.children.length === 2 && bar.children[0].style.background) {   // 막대 + 금액(거래대금)
        grow(bar.children[0], s + 0.05, 0.6, 'left center'); count(bar.children[1], s + 0.15, 0.6);
      } else if (cs.display === 'flex') grow(bar, s + 0.05, 0.6, 'left center');
      else for (const b of bar.children) {
        if (b.getBoundingClientRect().width <= 2) fade(b, s, 0.3);          // 0 기준 세로선
        else grow(b, s + 0.05, 0.6, b.style.right === '50%' ? 'right center' : 'left center');
      }
    }
    if (val) { const sp = val.querySelectorAll('span'); (sp.length ? [...sp] : [val]).forEach(x => count(x, s + 0.1, 0.6)); }
  };

  // 꺾은선: 선이 왼쪽부터 그려지고, 아래 면은 선 머리를 따라 채워지고, 점은 선이 지나갈 때 튀어나온다.
  const chart = (svg, s) => {
    const line = svg.querySelector('polyline'), area = svg.querySelector('polygon');
    const dots = [...svg.querySelectorAll('circle')];
    [...svg.querySelectorAll('line, text')].forEach(g => fade(g, s, 0.4));
    if (!line) return s + 0.4;
    const P = line.getAttribute('points').trim().split(/\s+/).map(p => p.split(',').map(Number));
    const cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = cum[cum.length - 1], nP = P.length;
    const NS = 'http://www.w3.org/2000/svg';
    // 선 이름표: 회차 자료 chart_series_values 의 종가(점 수가 같을 때만). 작은 꺾은선(그림 높이 150 미만)엔 띄우지 않는다
    const V = window.MOTION_SERIES, bigChart = ((svg.viewBox.baseVal && svg.viewBox.baseVal.height) || svg.getBoundingClientRect().height) >= 150;
    const tag = (bigChart && V && V.length === dots.length && V.length === nP) ? document.createElementNS(NS, 'text') : null;
    // 큰 꺾은선: 점마다 멈춰(H) 그날 종가를 찍고 다음 점으로 이동(M). 작은 꺾은선: 2초에 걸쳐 이어서 그린다
    const step = !!tag, H = 0.27, M = 0.12, FI = 0.03, TR = 0.1, SMALL = 16;   // 멈춤 · 이동 · 큰 숫자 나타남 · 큰→작은 숫자로 바뀌는 시간(출발과 함께) · 작은 숫자 크기
    const d0 = step ? s : s + 0.25, dd = step ? (nP - 1) * (H + M) : 2.0;
    const atOf = t => {
      if (!step) return inout((t - d0) / dd) * L;
      const u = t - d0; if (u <= 0) return 0;
      const g = Math.floor(u / (H + M)); if (g >= nP - 1) return L;
      const r = u - g * (H + M);
      return r < H ? cum[g] : cum[g] + (cum[g + 1] - cum[g]) * inout((r - H) / M);
    };
    const arrive = i => d0 + i * (H + M);
    const k = span(d0, dd + (step ? H + 0.1 : 0.3));
    const headXat = at => { let i = 1; while (i < nP - 1 && cum[i] < at) i++; const f = (at - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return P[i - 1][0] + (P[i][0] - P[i - 1][0]) * cl(f); };
    const cp = document.createElementNS(NS, 'clipPath'); cp.id = 'mclip';
    const r = document.createElementNS(NS, 'rect'); r.setAttribute('y', '-5000'); r.setAttribute('height', '10000'); r.setAttribute('x', P[0][0] - 10);
    cp.appendChild(r); svg.appendChild(cp);
    dots.forEach(c => { c.style.transformBox = 'fill-box'; c.style.transformOrigin = 'center'; });
    // 숫자 자리: 점 바로 위 가운데(마지막 점은 그림 오른쪽 끝에 맞춰 오른쪽 정렬). 배경색 테두리로 선 · 눈금선이 숫자 밑으로 지나가게
    const numAt = (el, i, fz, wt) => {
      const last = i === nP - 1, ref = svg.querySelector('text');
      el.setAttribute('x', last ? P[i][0] + 6 : P[i][0]); el.setAttribute('y', P[i][1] - 12); el.setAttribute('text-anchor', last ? 'end' : 'middle');
      el.setAttribute('font-size', fz); el.setAttribute('font-weight', wt); el.setAttribute('fill', line.getAttribute('stroke') || '#fff');
      el.setAttribute('stroke', '#121214'); el.setAttribute('stroke-width', '5'); el.setAttribute('stroke-linejoin', 'round'); el.style.paintOrder = 'stroke';
      if (ref) el.style.fontFamily = getComputedStyle(ref).fontFamily;
      el.style.transformBox = 'fill-box'; el.style.transformOrigin = last ? 'right bottom' : 'center bottom'; el.style.display = 'none';
    };
    const small = step ? P.map((_, i) => { const e = document.createElementNS(NS, 'text'); numAt(e, i, SMALL, '600'); e.textContent = Math.round(V[i]).toLocaleString('en-US'); svg.appendChild(e); return e; }) : [];
    if (tag) svg.appendChild(tag);   // 큰 숫자는 작은 숫자들 위에 그린다
    const vb = svg.viewBox.baseVal, W = vb && vb.width ? vb.width : svg.getBoundingClientRect().width;
    // 마지막 하루 꼬리표 높이: 두 점 중 낮은 점 아래 40, 가로 눈금선이 글자에 걸리면 그 선 아래로, 바닥에 닿으면 높은 점 위로
    const hz = [...svg.querySelectorAll('line')].filter(l => l.getAttribute('y1') === l.getAttribute('y2')).map(l => +l.getAttribute('y1'));
    const floor = hz.length ? Math.max(...hz) : Infinity;
    let by = nP >= 2 ? Math.max(P[nP - 2][1], P[nP - 1][1]) + 40 : 0;
    for (const g of hz) if (g !== floor && g > by - 26 && g < by + 6) by = g + 32;
    if (nP >= 2 && by > floor - 8) by = Math.min(P[nP - 2][1], P[nP - 1][1]) - 18;
    // 마지막 하루 등락 폭 표시 시각 — 작은 숫자도 이 표시가 사라질 때 함께 사라진다
    const HS = step ? d0 + dd + H : d0 + dd + 0.35, BLK = Math.max(0.9, Math.min(1.6, 4.9 - HS)), ZO = HS + BLK - 0.3;
    T.push(t => {
      if (tag) {
        // 마지막으로 닿은 점 K 의 종가를 점 바로 위에 크게: 닿자마자 찍힘 → 멈춤 동안 그대로 → 출발하며 작은 숫자로 줄어든다
        const u = t - d0, K = Math.max(0, Math.min(nP - 1, Math.floor(u / (H + M) + 1e-9))), e = u - K * (H + M);
        const vis = u >= 0 && e <= H + TR;
        tag.style.display = vis ? '' : 'none';
        if (vis) {
          numAt(tag, K, 30, '700'); tag.style.display = '';
          tag.textContent = V[K].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          const g = out(cl((e - H) / TR)), sw = cl((e - H - TR * 0.6) / (TR * 0.4));   // 다 줄어든 끝에서 작은 숫자로 바꿔 둘이 겹쳐 보이지 않게
          tag.style.opacity = (cl(e / FI) * (1 - sw)).toFixed(3);
          tag.style.scale = ((0.8 + 0.2 * out(cl(e / 0.12))) * (1 - (1 - SMALL / 30) * g)).toFixed(4);
        }
        if (k(t) >= 1 && tag.parentNode) tag.remove();
        // 작은 숫자: 큰 숫자가 줄어드는 동안 나타나 그 자리에 남고, 마지막 하루 등락 폭 표시가 사라질 때 함께 사라진다
        small.forEach((el, i) => {
          if (!el.parentNode) return;
          if (t >= HS + BLK) { el.remove(); return; }
          const a = cl((t - arrive(i) - H - TR * 0.6) / (TR * 0.4)) * (1 - cl((t - ZO) / 0.3));
          el.style.display = a > 0 ? '' : 'none'; el.style.opacity = a.toFixed(3);
        });
      }
      const done = k(t) >= 1, at = atOf(t);
      line.style.strokeDasharray = done ? '' : `${L} ${L}`;
      line.style.strokeDashoffset = done ? '' : L - at;
      if (area) { if (done) area.removeAttribute('clip-path'); else { area.setAttribute('clip-path', 'url(#mclip)'); r.setAttribute('width', Math.max(0, headXat(at) - P[0][0] + 10)); } }
      dots.forEach((c, i) => {
        const last = i === dots.length - 1;
        const kk = step ? cl((t - arrive(i)) / 0.25) : last ? cl((t - d0 - dd + 0.05) / 0.35) : cl((at - cum[i]) / L / 0.05);
        c.style.opacity = done ? '' : (kk > 0 ? 1 : 0);
        c.style.scale = done ? '' : pop(kk).toFixed(4);
      });
    });
    // 마지막 하루 구간: 굵은 선이 빛나고 등락 폭 꼬리표가 떴다가 사라진다(끝 화면은 게시 카드 그대로). 5초 안에 끝나게 길이를 맞춘다
    if (nP >= 2 && bigChart) {
      const hs = HS, blk = BLK, kh = span(hs, blk);
      const sw = parseFloat(line.getAttribute('stroke-width') || getComputedStyle(line).strokeWidth) || 3;
      const hl = document.createElementNS(NS, 'line');
      [['x1', P[nP - 2][0]], ['y1', P[nP - 2][1]], ['x2', P[nP - 1][0]], ['y2', P[nP - 1][1]]].forEach(([a, v]) => hl.setAttribute(a, v));
      hl.setAttribute('stroke', line.getAttribute('stroke') || '#fff'); hl.setAttribute('stroke-width', sw * 2.6); hl.setAttribute('stroke-linecap', 'round');
      hl.style.display = 'none'; svg.insertBefore(hl, small[0] || null);   // 굵은 선은 작은 숫자 밑에
      let dt = null;
      if (V && V.length === nP) {
        const dv = V[nP - 1] - V[nP - 2];
        dt = document.createElementNS(NS, 'text');
        dt.textContent = (dv < 0 ? '−' : '+') + Math.abs(dv).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        dt.setAttribute('font-size', '30'); dt.setAttribute('font-weight', '700'); dt.setAttribute('fill', line.getAttribute('stroke') || '#fff');
        dt.setAttribute('text-anchor', 'end'); dt.setAttribute('x', P[nP - 1][0] - 22); dt.setAttribute('y', by);
        const ref = svg.querySelector('text'); if (ref) dt.style.fontFamily = getComputedStyle(ref).fontFamily;
        dt.style.display = 'none'; svg.appendChild(dt);
      }
      const fo = blk - 0.3;   // 사라지기 시작하는 때
      T.push(t => {
        const p = kh(t), u = t - hs, vis = p > 0 && p < 1;
        const a = cl(u / 0.25) * (1 - cl((u - fo) / 0.3));
        if (!vis) { if (p >= 1) { hl.remove(); if (dt) dt.remove(); } else { hl.style.display = 'none'; if (dt) dt.style.display = 'none'; } return; }
        hl.style.display = ''; hl.style.opacity = (a * (0.55 + 0.45 * Math.sin(Math.PI * cl(u / 0.6)))).toFixed(3);
        if (dt) { const q = cl((u - 0.1) / 0.45); dt.style.display = ''; dt.style.opacity = (cl(q * 3) * (1 - cl((u - fo) / 0.3))).toFixed(3); dt.style.transformBox = 'fill-box'; dt.style.transformOrigin = 'right center'; dt.style.scale = (0.55 + 0.45 * pop(q)).toFixed(4); }
      });
    }
    return step ? s + 0.12 : d0 + dd;   // 큰 꺾은선: 아래 내용은 그래프를 기다리지 않고 바로 이어서 나온다(2026-12-07 사용자)
  };

  // 기사 묶음: 한 건씩 차례로 올라오고, 번호·아이콘이 톡 튀어나온다(2026-12-07 1안 · 기사 4건).
  const popIn = (el, s, d = 0.5) => {
    const k = span(s, d);
    T.push(t => { const p = k(t); el.style.opacity = p >= 1 ? '' : cl(p * 3); el.style.scale = p >= 1 ? '' : (0.55 + 0.45 * pop(p)).toFixed(4); });
  };
  // 숫자 칸: 칸이 올라오고 → 큰 숫자가 세어 오르고 → 옆 꼬리표(▼2.37% 등)가 톡 → 아래 글(2026-12-07)
  const bigOf = c => [...c.querySelectorAll('span')].find(x => parseFloat(x.style.fontSize) >= 38);
  // 한 번 더 톡: 크기가 1 → 1.28 → 1
  const pulse = (el, s, d = 0.35, a = 0.28, origin = 'left center') => {
    const k = span(s, d);
    T.push(t => { const p = k(t); if (p <= 0) return; el.style.transformOrigin = p >= 1 ? '' : origin; el.style.scale = p >= 1 ? '' : (1 + a * Math.sin(Math.PI * p)).toFixed(4); });   // 왼쪽 끝 고정 — 옆 큰 숫자에 붙지 않게
  };
  const numCell = (cell, s, nd = 0.9) => {
    const big = bigOf(cell), [lab, mid, ...rest] = cell.children;
    if (cell.style.background) fadeUp(cell, s, 0.5, 26);
    if (lab && lab !== mid) fade(lab, s + 0.05, 0.35);
    count(big, s + 0.1, nd);
    if (mid) [...mid.children].filter(x => x !== big).forEach((x, i) => popIn(x, s + nd - 0.05 + i * 0.08, 0.45));
    rest.forEach((x, i) => fadeUp(x, s + 0.9 + i * 0.1, 0.4, 10));
  };
  // 마무리: 손가락이 올라와 「팔로우」 글자를 누른다. 끝나면 손가락을 지운다(bullcoin_ DglzqgsFoP4 끝장 참고).
  const finger = (el, s) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, r = null;
    while ((n = w.nextNode())) { const i = n.data.search(/팔로우|Follow/); if (i >= 0) { const g = document.createRange(); g.setStart(n, i); g.setEnd(n, i + (n.data[i] === 'F' ? 6 : 3)); r = g.getBoundingClientRect(); break; } }
    if (!r) return;
    const f = document.createElement('div'); f.textContent = '👆';
    Object.assign(f.style, { position: 'absolute', left: (r.left + r.width / 2 - 34) + 'px', top: (r.top + r.height * 0.35) + 'px', fontSize: '68px', lineHeight: '1', zIndex: 9, pointerEvents: 'none', display: 'none' });
    document.body.appendChild(f);
    const k = span(s, 1.5);
    T.push(t => {
      const p = k(t);
      if (p >= 1) { if (f.parentNode) f.remove(); el.style.scale = ''; return; }
      const u = t - s;                                       // 0~0.4 올라옴 · 0.5~0.7 누름 · 1.1~1.5 사라짐
      f.style.display = u < 0 ? 'none' : '';
      f.style.opacity = cl(u / 0.2) * (1 - cl((u - 1.1) / 0.4));
      f.style.translate = `0 ${((1 - out(u / 0.4)) * 70).toFixed(1)}px`;
      const press = u > 0.5 && u < 0.7 ? 1 : 0;
      f.style.scale = press ? '0.88' : '';
      if (u >= 0) el.style.scale = press ? '0.97' : '';
    });
  };
  const isItemList = el => el.children.length >= 2 && [...el.children].every(c => getComputedStyle(c).display === 'flex' && c.children.length === 2);
  // 2026-12-07 부터 카드 내용은 본문 칸(data-main) 하나에 흘러 들어간다 — 그 안의 줄들을 차례로 움직인다.
  const kids = [...document.body.children].flatMap(el => (el.dataset && el.dataset.main) ? [...el.children] : [el]);
  let cur = 0.15, cover = false;
  // 쪽 번호(바닥 「N / 10」). 5~10장 리듬은 5장 이상에만 — 1~4장은 12-08 임시 저장한 판 그대로 둔다(12-08)
  const PAGE = (() => { const m = (document.body.innerText || '').match(/(\d+)\s*\/\s*10\s*$/m); return m ? +m[1] : 0; })();
  // 10칸 판 칸: 흰 반투명 바탕 + 둥근 모서리. 칸 안 글은 위에서부터 라벨 · 숫자 · 꼬리표(▲▼) · 부연, 큰 칸엔 꺾은선
  const isTile = x => /255,\s*255,\s*255/.test(x.style.background || '') && !!x.style.borderRadius;
  let tcur = null; const tileTags = [];
  const tileCell = (c, s0) => {
    fadeUp(c, s0, 0.5, 26);
    const ks = [...c.children], num = ks.filter(x => x.tagName.toLowerCase() !== 'svg' && /^[\d−+-]/.test(x.textContent.trim()))
      .sort((a, b) => parseFloat(getComputedStyle(b).fontSize) - parseFloat(getComputedStyle(a).fontSize))[0];
    const ni = num ? ks.indexOf(num) : -1;
    ks.forEach((x, i) => {
      if (x.tagName.toLowerCase() === 'svg') { chart(x, s0); return; }
      if (x === num) { if (x.children.length) fade(x, s0 + 0.1, 0.4); else count(x, s0 + 0.1, 1.0); return; }
      if (/[▲▼]/.test(x.textContent) && x.textContent.trim().length < 12) { fadeUp(x, s0 + 0.95, 0.4, 10); tileTags.push(x); return; }
      fadeUp(x, s0 + (i > ni && ni >= 0 ? 1.0 + (i - ni) * 0.08 : 0.05), 0.4, 10);
    });
  };
  // ── 5장 거래대금 상위(12-08 다시 — 사용자 「다 그냥 나열이고 밋밋하잖아」) ──
  // ① 막대 다섯이 함께 출발해 짧은 것부터 멈춘다. 금액은 막대 끝에 붙어 함께 자라며 세고, 멈추는 순간 등락률이 톡(choreograph: 착지 순간에 맞춤 · 같은 간격 금지)
  // ② 아래 결론과 잇는다(Felvra Fjora: 한 사건을 여러 칸에)
  //    · 결론 글에 위 종목 이름이 있으면(저녁 「삼성전자·SK하이닉스 2종목이 …50.9%」) 그 막대 사본이 아래 막대로 내려가 담기고, 착지마다 숫자가 오른다
  //    · 이름이 없고 조각 합이 100% 면(아침 상승 23.9 / 하락 76.1) 위 막대가 등락 방향 색으로 쓸리고, 아래 막대가 양 끝에서 자라 만난다
  //      (아침은 위 종목이 216종목 표본에 드는지 자료에 없어 「담기기」로 그리지 않는다)
  const own = new Set();
  const turnover = (grid, rest, s0) => {
    const ch = [...grid.children], rows = [];
    for (let i = 0; i < ch.length; i += 3) rows.push(ch.slice(i, i + 3));
    const bars = rows.map(r => r[1].children[0]), vals = rows.map(r => r[1].children[1]), tags = rows.map(r => r[2]);
    // 비율은 원래 글(style 속성)에서 읽는다 — b.style.width 는 브라우저가 calc 를 다른 꼴로 바꿔 돌려줘 못 읽었다(12-08 첫 판: 다섯 막대가 같은 길이로 자람)
    const ratio = bars.map(b => +(((b.getAttribute('style') || '').match(/width:\s*calc\(\(100% - 190px\) \* ([\d.]+)\)/) || [0, 1])[1]));
    const amt = vals.map(v => parseFloat((v.textContent.match(/\d[\d,]*(?:\.\d+)?/) || ['0'])[0].replace(/,/g, '')));
    rows.forEach(r => fade(r[0], s0, 0.3));                       // 이름은 함께
    const S = s0 + 0.1, land = [];
    bars.forEach((b, i) => {
      const r = ratio[i], d = 0.55 + 1.05 * r, ow = b.style.width, k = span(S, d), v = vals[i], vt = v.textContent, m = vt.match(NUM);
      const dec = m ? (m[3].split('.')[1] || '').length : 0, num = m ? +m[3].replace(/,/g, '') : 0;
      T.push(t => {                                               // 폭을 바꿔 자라게 — 금액 글이 막대 끝을 따라간다(scale 로는 안 따라감)
        const p = k(t);
        if (p >= 1) { b.style.width = ow; v.textContent = vt; v.style.opacity = ''; return; }
        const q = out(p);
        b.style.width = `calc((100% - 190px) * ${(r * q).toFixed(5)})`;
        if (m) v.textContent = m[1] + m[2] + (num * q).toFixed(dec) + m[4];
        v.style.opacity = cl((t - S) / 0.12).toFixed(3);
      });
      land.push(S + d);
      popIn(tags[i], S + d - 0.1, 0.45);                          // 멈추는 순간 등락률 톡
    });
    const L0 = Math.max(...land), lead = ratio.indexOf(Math.max(...ratio));
    pulse(vals[lead], L0 - 0.03, 0.35, 0.12, 'left center');      // 1위가 마지막에 닿으며 한 번 톡

    const isRule = x => x.getBoundingClientRect().height <= 2;
    const unit = rest.find(x => !x.children.length && /단위|Unit/.test(x.textContent));
    const rule = rest.find(x => isRule(x));
    const label = rest.find(x => !x.children.length && fz(x) >= 30);
    const track = rest.find(x => x.style.position === 'relative' && [...x.children].some(c => c.dataset && c.dataset.mark));
    const note = rest.find(x => x.children.length === 2 && isRule(x.children[0]));
    const legend = rest.find(x => x !== label && x !== note && x !== track && x.querySelector('span') && /%/.test(x.textContent));
    rest.filter(x => ![unit, rule, label, track, note, legend].includes(x)).forEach(x => fadeUp(x, L0, 0.4, 10));
    const C = L0 - 0.1;
    if (unit) fade(unit, C, 0.3);
    if (rule) grow(rule, C, 0.45, 'left center');
    const segs = track ? [...track.children] : [], segPct = segs.map(g => parseFloat(g.style.width) || 0);
    const lt = label ? label.textContent : '';
    const hits = rows.map((_, i) => i).filter(i => { const nm = rows[i][0].textContent.trim(); return nm && lt.includes(nm); });
    const split = segs.length >= 2 && Math.abs(segPct.reduce((a, b) => a + b, 0) - 100) < 0.6;
    let pctV = null, pctEnd = 0, pctFrom = 0;                     // 결론 글의 마지막 「…%」 를 이 함수 값으로 센다 — pctFrom 전에는 비워 둔다(「0.0%」로 멈춰 있지 않게)

    // 결론 글: 낱말이 차례로 오르고, 마지막 퍼센트 숫자는 아래 막대와 함께 센다
    const labelIn = s => {
      if (!label) return;
      const parts = lt.split(/([^\S ]+)/), nW = parts.filter(w => w.trim()).length, brk = lineStarts(label);
      const k = span(s, Math.max(0.04 * nW + 0.35, pctEnd - s));
      let on = false, sp = [];
      T.push(t => {
        if (k(t) >= 1) { if (on) { unsplit(label, lt); on = false; } return; }
        if (!on) {
          sp = splitLines(label, parts, brk);
          const pw = [...sp].reverse().find(x => /\d%/.test(x.textContent));
          if (pw && pctV) { const m = pw.textContent.match(/^(\D*)(\d+(?:\.\d+)?)(%.*)$/); if (m) { pw._m = m; pw._h = holdW(pw); } }
          on = true;
        }
        sp.forEach((x, i) => {
          const p = cl((t - s - i * 0.04) / 0.35); x.style.opacity = out(p); x.style.translate = `0 ${((1 - out(p)) * 12).toFixed(2)}px`;
          if (x._m) { x._h.set(x._m[1] + pctV(t).toFixed((x._m[2].split('.')[1] || '').length) + x._m[3]); x.style.opacity = Math.min(out(p), cl((t - pctFrom) / 0.1)).toFixed(3); }
        });
      });
    };
    const legendIn = s => { if (legend) [...legend.children].forEach((x, i) => popIn(x, s + i * 0.12, 0.45)); };
    const noteIn = s => { if (note) { grow(note.children[0], s, 0.5, 'left center'); fadeUp(note.children[1], s + 0.1, 0.45, 10); } };

    if (track && hits.length && segs.length === 1) {
      // ── 담기기(저녁) ──
      const seg = segs[0], segCol = getComputedStyle(seg).backgroundColor, acc0 = getComputedStyle(bars[0]).backgroundColor;
      const tr = track.getBoundingClientRect(), tot = hits.reduce((a, i) => a + amt[i], 0);
      fade(track, C + 0.15, 0.3);
      // 이름이 없는 줄은 잠시 흐리게(담기는 두 줄에 눈이 가게) → 담긴 뒤 돌아옴
      const others = rows.filter((_, i) => !hits.includes(i)), A = C + 0.1;
      // 옆으로 옮겨 가는 높이: 마지막 막대 줄과 결론 글 사이 빈 띠의 가운데(이름 칸 · 결론 글을 가리지 않게)
      const gBot = Math.max(...rows[rows.length - 1].map(c => c.getBoundingClientRect().bottom)), lTop = label ? label.getBoundingClientRect().top : tr.top - 60;
      const LIFT = 0.16, FLY = 0.8;
      let acc = 0; const landAt = [];
      hits.forEach((i, j) => {
        const w = segPct[0] * amt[i] / tot, tx = tr.left + tr.width * acc / 100, tw = tr.width * w / 100; acc += w;
        const s1 = C + 0.45 + j * 0.2;
        landAt.push([s1 + LIFT + FLY, w, i, tx, tw, j === 0, j === hits.length - 1, s1]);
      });
      const M = Math.max(...landAt.map(x => x[0])) + 0.12;
      landAt.forEach(([ld, w, i, tx, tw, first, last, s1]) => {
        const br = bars[i].getBoundingClientRect(), yMid = (gBot + lTop) / 2 - br.height / 2;
        // 길: 막대 자리 → 곧장 아래로 → 빈 띠에서 왼쪽으로(폭을 줄이며) → 아래 막대로. 꺾이는 곳은 둥글게
        const A0 = [br.left, br.top - 10], B = [br.left, yMid], Cc = [tx, yMid], D = [tx, tr.top];
        const pts = [], seg2 = (p, q, n) => { for (let s = 1; s <= n; s++) pts.push([p[0] + (q[0] - p[0]) * s / n, p[1] + (q[1] - p[1]) * s / n]); };
        const rr = Math.min(70, Math.abs(B[1] - A0[1]) / 2, Math.abs(Cc[0] - B[0]) / 2 || 70, Math.abs(D[1] - Cc[1]) / 2);
        const toward = (p, q, d) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + (q[0] - p[0]) * d / L, p[1] + (q[1] - p[1]) * d / L]; };
        const bez = (p, c, q, n) => { for (let s = 1; s <= n; s++) { const u = s / n; pts.push([(1 - u) * (1 - u) * p[0] + 2 * u * (1 - u) * c[0] + u * u * q[0], (1 - u) * (1 - u) * p[1] + 2 * u * (1 - u) * c[1] + u * u * q[1]]); } };
        pts.push(A0);
        const B1 = toward(B, A0, rr), B2 = toward(B, Cc, rr), C1 = toward(Cc, B, rr), C2 = toward(Cc, D, rr);
        seg2(A0, B1, 20); bez(B1, B, B2, 14); seg2(B2, C1, 20); bez(C1, Cc, C2, 14); seg2(C2, D, 20);
        const cum = [0]; for (let q = 1; q < pts.length; q++) cum.push(cum[q - 1] + Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1]));
        const LL = cum[cum.length - 1] || 1;
        const at = e => { const d = e * LL; let q = 1; while (q < pts.length - 1 && cum[q] < d) q++; const f = (d - cum[q - 1]) / ((cum[q] - cum[q - 1]) || 1); return [pts[q - 1][0] + (pts[q][0] - pts[q - 1][0]) * f, pts[q - 1][1] + (pts[q][1] - pts[q - 1][1]) * f]; };
        const g = document.createElement('div');
        // z-index 1: 배경(0) 위 · 본문(2) 아래 — 사본이 지나가도 글자 · 다른 막대를 덮지 않는다(12-08 첫 판: 아래 줄 금액 · 결론 글을 덮었다)
        g.style.cssText = `position:absolute; z-index:1; left:0; top:0; display:none; pointer-events:none; border-radius:${first ? 8 : 0}px ${last ? 8 : 0}px ${last ? 8 : 0}px ${first ? 8 : 0}px;`;
        document.body.appendChild(g);
        const k = span(s1, M - s1);
        T.push(t => {
          if (k(t) >= 1) { if (g.parentNode) g.remove(); return; }
          const u = t - s1;
          if (u < 0) { g.style.display = 'none'; return; }
          g.style.display = '';
          let x = br.left, y = br.top, W = br.width, H = br.height, fill = 0, fl = 1;
          if (u < LIFT) { y -= 10 * out(u / LIFT); g.style.opacity = cl(u / 0.06).toFixed(3); g.style.boxShadow = '0 10px 26px rgba(255,196,0,0.35)'; }
          else if (u < LIFT + FLY) {
            const f0 = cl((u - LIFT) / FLY); [x, y] = at(0.4 * f0 + 0.6 * f0 * f0);   // 떨어지듯 점점 빨라져 착지(끝에서 느려지면 결론 글 위에 오래 머물렀다)
            const wx = B[0] === Cc[0] ? cl((y - yMid) / 10) : cl((B[0] - x) / (B[0] - Cc[0]));   // 옆으로 가는 만큼 폭을 줄인다
            const hy = cl((y - yMid) / ((D[1] - yMid) || 1));                                         // 내려앉는 만큼 높이 · 파랑이 아래부터 차오름
            W = br.width + (tw - br.width) * wx; H = br.height + (tr.height - br.height) * hy; fill = hy;
            g.style.opacity = '1'; g.style.boxShadow = `0 10px 26px rgba(0,0,0,${(0.35 * (1 - hy)).toFixed(3)})`;
          } else { x = tx; y = tr.top; W = tw; H = tr.height; fill = 1; fl = 1 + 0.5 * Math.sin(Math.PI * cl((u - LIFT - FLY) / 0.2)); g.style.boxShadow = 'none'; }
          const fp = (fill * 100).toFixed(1);
          Object.assign(g.style, { left: x.toFixed(1) + 'px', top: y.toFixed(1) + 'px', width: W.toFixed(1) + 'px', height: H.toFixed(1) + 'px',
            background: fill <= 0 ? acc0 : fill >= 1 ? segCol : `linear-gradient(0deg, ${segCol} ${fp}%, ${acc0} ${fp}%)`, filter: fl > 1.001 ? `brightness(${fl.toFixed(3)})` : '' });
        });
      });
      const km = span(M, 0.3);
      T.push(t => { const p = km(t); if (p >= 1) { seg.style.opacity = ''; seg.style.filter = ''; return; } seg.style.opacity = t < M ? '0' : ''; seg.style.filter = t < M ? '' : `brightness(${(1 + 0.45 * Math.sin(Math.PI * p)).toFixed(3)})`; });
      const kd = span(A, M + 0.5 - A);
      T.push(t => { const p = kd(t), u = t - A, a = p >= 1 ? 1 : 1 - 0.68 * out(u / 0.3) * (1 - out((t - M - 0.15) / 0.35)); others.forEach(r => r.forEach(c => { c.style.filter = p >= 1 ? '' : `opacity(${a.toFixed(3)})`; })); });
      // 결론 숫자는 첫 사본이 내려앉기 시작할 때 나타나 착지마다 오른다
      pctV = t => landAt.reduce((a, [ld, w]) => a + w * out(cl((t - ld + 0.1) / 0.3)), 0); pctEnd = M + 0.3; pctFrom = landAt[0][0] - 0.1;   // 착지 0.1초 전부터 세어 착지 뒤 0.2초에 그 몫만큼
      labelIn(C + 0.1);
      legendIn(M + 0.05);
      noteIn(M + 0.25);
      if (unit) fade(unit, M, 0.3);                                 // 단위 글은 사본이 옆으로 지나간 뒤에(앞서 건 C 시각 등장보다 나중에 넣어 이것이 이긴다)
    } else if (track && split) {
      // ── 양 끝에서 만나기(아침) ──
      const [up, dn] = segs, upCol = getComputedStyle(up).backgroundColor, dnCol = getComputedStyle(dn).backgroundColor;
      fade(track, C + 0.15, 0.3);
      const T0 = C + 0.75, GD = 1.0;
      bars.forEach((b, i) => {                                    // 등락 방향 색이 막대를 왼쪽부터 쓸고 → 아래 막대가 자라는 동안 노랑으로 돌아옴
        const isUp = /▲|\+/.test(tags[i].textContent), col = isUp ? upCol : dnCol, ob = b.style.background, base = getComputedStyle(b).backgroundColor;
        const s1 = C + 0.1 + (isUp ? 0 : 0.2), k = span(s1, T0 + 0.85 - s1);
        T.push(t => {
          if (k(t) >= 1) { b.style.background = ob; return; }
          if (t < s1) return;
          const sw = out(cl((t - s1) / 0.4)), back = out(cl((t - T0 - 0.35) / 0.5));   // 돌아갈 때도 섞지 않고 노랑이 왼쪽부터 다시 쓸고 지나간다(섞으면 올리브 · 주황이 보였다)
          b.style.background = back > 0 ? `linear-gradient(90deg, ${base} ${(back * 100).toFixed(1)}%, ${col} ${(back * 100).toFixed(1)}%)` : `linear-gradient(90deg, ${col} ${(sw * 100).toFixed(1)}%, ${base} ${(sw * 100).toFixed(1)}%)`;
        });
        pulse(tags[i], s1 + 0.15, 0.35, 0.18, 'right center');
      });
      grow(up, T0, GD, 'left center'); grow(dn, T0, GD, 'right center');
      pctV = t => segPct[0] * out(cl((t - T0) / GD)); pctEnd = T0 + GD; pctFrom = T0;
      labelIn(C + 0.1);
      legendIn(T0 + 0.55);
      noteIn(T0 + 1.05);
    } else {
      labelIn(C + 0.1);
      if (track) { fade(track, C + 0.15, 0.3); segs.forEach((g, j) => grow(g, C + 0.5 + j * 0.25, 0.6, 'left center')); }
      legendIn(C + 0.9); noteIn(C + 1.2);
    }
    rest.forEach(x => own.add(x));
    return END;
  };

  // ── 6장 실적 · 지표 발표(12-08 — 5장처럼 장의 이야기를 움직임으로) ──
  // 판이 먼저 깔린다(새 값 자리엔 예상치가 흐리게 — 예상치가 없으면 직전 값) → 발표 · 마감 시각 순서대로 칸이 켜지며 숫자가 실제 값으로 바뀐다.
  // 같은 시각에 나온 것(고용보고서 4칸 · 미시간대 2칸)은 함께 켜진다. 머리 오른쪽 시각 알약이 지금 몇 시 발표분인지 보여 준다.
  // 시각: 아침은 칸 글의 「M/D HH:MM」, 저녁 지수는 「○○ 마감」 도시의 마감 순서(KST) — 시각은 순서에만 쓰고 화면엔 날짜 · 도시만.
  const CLOSE = { 시드니: 1400, 타이베이: 1430, 도쿄: 1530, 상하이: 1600, 홍콩: 1700, 뭄바이: 1900, 런던: 130, 프랑크푸르트: 130, 뉴욕: 600 };   // 런던 · 프랑크푸르트 · 뉴욕(아침판 지수 · 2026-12-21)은 한국시간 겨울 마감 — 순서에만 쓴다   // 12-08 확인: 시드니 16:00 AEDT · 상하이 15:00 · 홍콩 16:00 · 뭄바이 15:30 IST(IG · CMC 거래 시간표), 도쿄 15:30 · 타이베이 13:30 은 제 지식(검색 결과는 15:00 · 13:25 — 어느 쪽이든 순서는 같다)
  const ACC = '#ffc400';
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const CITY_EN = { sydney: '시드니', taipei: '타이베이', tokyo: '도쿄', shanghai: '상하이', 'hong kong': '홍콩', mumbai: '뭄바이', london: '런던', frankfurt: '프랑크푸르트', 'new york': '뉴욕' };
  const dataBoard = (grid, s0) => {
    const tiles = [...grid.children], n = tiles.length, EN6 = !/[가-힣]/.test(document.body.textContent);
    // 카드 위 날짜 — 한국어 「2026.12.04(금)」, 영어 「Fri, Dec 4, 2026」(2026-12-21: 영어를 못 읽어 1월 1일이 되어 지수 칸 알약이 「Jan 1 Hong Kong close」로 나왔다)
    const dm = (document.body.innerText || '').match(/\d{4}\.(\d{2})\.(\d{2})\(/), de = !dm && (document.body.innerText || '').match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2}),\s*\d{4}/);
    const HD = document.documentElement.dataset, KD = HD.ny && HD.day ? HD.day.split('-').map(Number) : null;   // 영어판 뉴욕 시각(2026-12-23~): 순서 셈은 한국 날짜 · 한국 시각(data-day · data-kst)으로, 화면 글자만 ET
    const day = KD ? [KD[1], KD[2]] : dm ? [+dm[1], +dm[2]] : de ? [MON.indexOf(de[1]) + 1, +de[2]] : [1, 1];
    const SN = /^(\D*?)([+\-−]?)(\d[\d,]*(?:\.\d+)?)(.*)$/;
    const sval = s => { const m = String(s).match(/([+\-−]?)(\d[\d,]*(?:\.\d+)?)/); return m ? (m[1] === '-' || m[1] === '−' ? -1 : 1) * +m[2].replace(/,/g, '') : null; };
    const info = tiles.map(tl => {
      let [lab, row, sub, ...more] = tl.children, val = row && row.children[0], dl = row && row.children[1];
      // 2026-12-21 새 칸(글자를 칸에 맞춰 키운 판): 값은 data-cur(실제) · data-pre(작게 쓴 이전 값), 꼬리표 data-dl, 보조 data-sub, 읽는 법 data-ref 로 찾는다 — 실제 값만 센다
      const cu = tl.querySelector('[data-cur]'), pre = tl.querySelector('[data-pre]');
      if (cu) { val = cu; dl = tl.querySelector('[data-dl]'); sub = tl.querySelector('[data-sub]'); more = [...tl.querySelectorAll('[data-ref]')]; }
      const st = sub ? sub.textContent : '';
      let key = 0, chip = '';
      // 영어판 글은 「Dec 8 22:30」 · 「Tokyo close」라 한국어 꼴로 바꿔 읽는다 — 못 읽어 영어판 6장은 칸이 한꺼번에 켜졌다(12-09~10)
      let ds = [...st.matchAll(/(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?/g)], city = (st.match(/(\S+)\s*마감/) || [])[1];
      const kt = sub && sub.dataset.kst; if (kt) ds = [...kt.matchAll(/(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?/g)];
      if (!ds.length) ds = [...st.matchAll(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s+(\d{1,2}):(\d{2}))?/g)].map(d => [d[0], String(MON.indexOf(d[1]) + 1), d[2], d[3], d[4]]);
      if (!city) { const ce = st.match(/(Sydney|Taipei|Tokyo|Shanghai|Hong Kong|Mumbai|London|Frankfurt|New York)\s+close/i); if (ce) city = CITY_EN[ce[1].toLowerCase()]; }
      if (ds.length) { const d = ds[ds.length - 1], hm = d[3] != null ? +d[3] * 100 + +d[4] : 2359; let M = +d[1]; if (M - day[0] > 6) M -= 12; else if (day[0] - M > 6) M += 12; key = M * 1e6 + +d[2] * 1e4 + hm; /* 해 넘김은 렌더러 정렬과 같게 */ chip = kt ? (st.match(/[A-Z][a-z]{2} \d{1,2} \d{1,2}:\d{2} [AP]M ET/) || [''])[0] : EN6 ? `${MON[+d[1] - 1]} ${d[2]}${d[3] != null ? ` ${d[3]}:${d[4]} KST` : /Treasury/i.test(st) ? ' Treasury' : ''}` : d[3] != null ? `${d[1]}/${d[2]} ${d[3]}:${d[4]} 발표` : `${d[1]}/${d[2]} ${/고시/.test(st) ? '재무부 고시' : '발표'}`; }
      else if (city && CLOSE[city]) { key = day[0] * 1e6 + day[1] * 1e4 + CLOSE[city]; chip = EN6 ? `${MON[day[0] - 1]} ${day[1]} ${Object.keys(CITY_EN).find(k => CITY_EN[k] === city).replace(/\b\w/g, c => c.toUpperCase())} close` : `${day[0]}/${day[1]} ${city} 마감`; }
      const vt = val ? val.textContent : '', ar = vt.indexOf('→'), cur = (ar >= 0 ? vt.slice(ar + 1) : vt).trim();
      const head = ar >= 0 ? vt.slice(0, ar + 1) + ' ' : '', prior = ar >= 0 ? sval(vt.slice(0, ar)) : pre ? sval(pre.textContent) : sval((st.match(/(?:전일|prior)\s*([+\-−]?[\d,]+(?:\.\d+)?)/i) || [])[1] || '');
      // 예상치가 있으면 새 값 자리는 예상치로 기다렸다가 켜지며 실제 값으로 바뀐다 — 「이전 → 예상」 → 「이전 → 실제」(2026-12-10 사용자 「이전 -> 예상 으로 우선 넣고 불이 들어오면서 예상이 실제로 바뀌는거」)
      const em = st.match(/(?:예상|[Ee]st\.?)\s*([+\-−]?[$€£¥₩]?\d[\d,]*(?:\.\d+)?[A-Za-z%]*)/), est = em ? sval(em[1]) : null;
      return { tl, lab, row, sub, more, val, dl, key, chip, vt, cur, head, prior, est, estTxt: em ? em[1] : '', m: cur.match(SN) };
    });
    // ① 판: 줄마다 위에서 아래로(간격은 점점 좁게), 오른쪽 칸은 조금 늦게
    info.forEach((x, i) => {
      const r = Math.floor(i / 2), c = i % 2, d0 = s0 + 0.16 * Math.pow(r, 0.8) + 0.06 * c;
      fadeUp(x.tl, d0, 0.5, 22); x.d0 = d0;
      x.more.forEach(y => fade(y, d0 + 0.2, 0.4));
    });
    // ② 시각 순서대로 묶음 → 묶음마다 켜짐
    const keys = [...new Set(info.filter(x => x.key).map(x => x.key))].sort((a, b) => a - b), K = keys.length;
    // 묶음 사이 간격은 실제 발표 시각 차이(시간)의 제곱근에 비례 — 하루 건너뛴 묶음은 길게, 30분 차이는 짧게(같은 간격 금지)
    const mins = kk => (Math.floor(kk / 1e6) * 31 + Math.floor(kk / 1e4) % 100) * 1440 + Math.floor((kk % 1e4) / 100) * 60 + kk % 100;
    const G0 = s0 + 1.0, MIN = 0.22, w = keys.slice(1).map((kk, i) => Math.sqrt(Math.max(0.25, (mins(kk) - mins(keys[i])) / 60)));
    const ws = w.reduce((a, b) => a + b, 0) || 1, extra = Math.max(0, 3.85 - G0 - MIN * (K - 1)), gs = [G0];
    w.forEach(v => gs.push(gs[gs.length - 1] + Math.min(0.55, MIN + extra * v / ws)));
    const env = p => p < 0.2 ? out(p / 0.2) : 1 - inout((p - 0.2) / 0.8);   // 켜지는 순간 바로 밝게 → 천천히 꺼짐(알약이 바뀔 때 가장 밝은 칸 = 그 시각 칸)
    info.forEach(x => {
      const gi = keys.indexOf(x.key), g = gi >= 0 ? gs[gi] : G0; x.g = g;
      const from = x.est != null ? x.est : x.prior;
      if (x.val && x.m && from != null) {
        const m = x.m, dec = (m[3].split('.')[1] || '').length, comma = m[3].includes(','), plus = m[2] === '+' || /^\D*\+/.test(x.head), minus = m[2] === '−' ? '−' : '-';   // 직전 값에 + 가 있으면 세는 동안도 +(「+144K → -6K」)
        const target = (m[2] === '-' || m[2] === '−' ? -1 : 1) * +m[3].replace(/,/g, '');
        const fmt = v => (v < 0 ? minus : plus ? '+' : '') + (comma ? Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : Math.abs(v).toFixed(dec));
        const k = span(x.d0, g + 0.55 - x.d0);
        let on = false, sp = null;
        T.push(t => {
          if (k(t) >= 1) { if (on) { x.val.textContent = x.vt; on = false; } return; }
          if (!on) { x.val.textContent = x.head; sp = document.createElement('span'); x.val.appendChild(sp); on = true; }
          const q = out(cl((t - g) / 0.5));                      // 예상(없으면 직전 값) → 새 값
          sp.textContent = q <= 0 && x.est != null ? x.estTxt : m[1] + fmt(from + (target - from) * q) + m[4];   // 기다리는 동안은 예상치 글 그대로(「$34.88B」)
          sp.style.color = q >= 1 ? '' : `rgba(246,244,240,${(0.32 + 0.68 * q).toFixed(3)})`;   // 대기 중엔 흐리게 → 바뀌며 밝아짐
        });
      }
      if (x.dl) popIn(x.dl, g + 0.38, 0.45);                      // 바뀐 방향 꼬리표 톡
      // 켜지는 순간: 칸 테두리가 노랗게 한 번 · 칸 아래 시각 글이 노랗게 물들었다 돌아옴
      const kf = span(g, 0.55);
      T.push(t => { const p = kf(t); if (p <= 0 || p >= 1) { x.tl.style.boxShadow = ''; return; } x.tl.style.boxShadow = `inset 0 0 0 2px rgba(255,196,0,${(0.9 * env(p)).toFixed(3)})`; });
      if (x.sub) { const sb = getComputedStyle(x.sub).color, oc = x.sub.style.color, ks = span(g, 0.8); T.push(t => { const p = ks(t); if (p <= 0 || p >= 1) { x.sub.style.color = oc; return; } x.sub.style.color = mixRGB(sb, 'rgb(255,196,0)', env(p)); }); }   // 돌려놓을 땐 원래 글 색(인라인 #686662)으로 — 지우면 기본색이 되어 끝 화면이 달랐다(12-08)
    });
    // ③ 머리 오른쪽 시각 알약: 묶음마다 글이 아래에서 올라와 바뀜 → 끝나기 전에 사라짐
    const kick = grid.parentElement && grid.parentElement.firstElementChild;
    if (kick && K) {
      const kr = kick.getBoundingClientRect(), mr = grid.getBoundingClientRect();
      const chip = document.createElement('div');
      chip.style.cssText = `position:absolute; z-index:5; right:${(innerWidth - mr.right).toFixed(1)}px; top:${(kr.top + kr.height / 2 - 21).toFixed(1)}px; height:42px; padding:0 18px; border-radius:21px; background:rgba(255,196,0,0.14); border:1.5px solid rgba(255,196,0,0.55); color:${ACC}; font-size:24px; font-weight:800; line-height:39px; white-space:nowrap; display:none; overflow:hidden; font-variant-numeric:tabular-nums;`;
      const inner = document.createElement('span'); inner.style.display = 'inline-block'; chip.appendChild(inner); document.body.appendChild(chip);
      const lab = keys.map(kk => (info.find(x => x.key === kk) || {}).chip || '');
      const cs = G0 - 0.15, ce = gs[K - 1] + 0.75, kc = span(cs, ce + 0.25 - cs);
      T.push(t => {
        const p = kc(t);
        if (p <= 0 || p >= 1) { if (p >= 1 && chip.parentNode) chip.remove(); else chip.style.display = 'none'; return; }
        chip.style.display = '';
        let gi = 0; while (gi + 1 < K && gs[gi + 1] <= t + 1e-6) gi++;
        const u = t - gs[gi];
        inner.textContent = lab[gi];
        inner.style.translate = `0 ${(gi > 0 || t >= G0 ? (1 - out(cl(u / 0.2))) * 26 : 0).toFixed(1)}px`;
        chip.style.opacity = (cl((t - cs) / 0.15) * (1 - cl((t - ce) / 0.25))).toFixed(3);
      });
    }
    return s0 + 0.9;                                              // 아래 각주는 판이 깔린 뒤 바로
  };

  // ── 7장 AI · 반도체(12-08 — 「무엇이 왜, 얼마나 움직였나」를 움직임으로) ──
  // ① 제목이 원인으로 시작하면(「…보도에」 · 「…여파,」) 원인이 먼저, 결과가 뒤따라 나온다(choreograph: 순서는 원인 → 결과일 때만)
  // ② 제목의 숫자는 세며 나온다 — 등락률은 0에서, 가격(「125.3만원」)은 본문 「A원에서 B원으로」의 A에서(그동안 본문의 두 값이 노랗게 · 6장 「직전 값 → 새 값」과 같은 말투)
  // ③ 숫자가 닿는 순간 그 숫자 뒤에 노란 띠(4장 띠) → 다섯 건이 다 나오면 띠들이 함께 남아 이 장의 숫자를 모아 보여 준 뒤 걷힌다
  const CAUSE = /^(.+?(?:보도에|여파,|여파에|소식에|우려에|발표에|탓에|영향에|영향으로))\s+(.+)$/;
  const HNUM = /(\d+(?:\.\d+)?~)?([+\-−]?)(\d+(?:\.\d+)?)(%|만원)/g;   // 제목 속 등락률 · 만원 가격(「3~4%」 범위는 앞 숫자째)
  const BAND = 'rgba(245,190,40,0.28)';
  const newsList = (list, s0) => {
    const items = [...list.children], gaps = [0.85, 0.72, 0.6, 0.5], env = p => p < 0.2 ? out(p / 0.2) : 1 - inout((p - 0.2) / 0.8);
    const bands = [];
    let t0 = s0;
    items.forEach((it, i) => {
      const [ic, tx] = it.children, hd = tx && tx.children[0], bd = tx && tx.children[1];
      fadeUp(it, t0, 0.5, i === 0 ? 26 : 16); fade(ic, t0 + 0.05, 0.4);   // 첫 건이 가장 크게 움직임 · 아이콘은 꾸밈이라 흐려졌다 나타나기만
      if (bd) fadeUp(bd, t0 + 0.3, 0.5, 8);                              // 설명은 제목 뒤를 따라옴
      const step = gaps[Math.min(i, gaps.length - 1)];
      if (!hd || hd.children.length || !bd || bd.children.length) { t0 += step; return; }
      const H = hd.textContent, B = bd.textContent, cm = H.match(CAUSE), cut = cm ? H.length - cm[2].length : 0;
      const pairs = [...B.matchAll(/([\d,]+)원에서\s*([\d,]+)원으로/g)];
      const nums = [], hot = [];
      const piece = (txt, base) => {   // 글 조각 → [글, 숫자 칸, 글 …]
        const out_ = []; let last = 0;
        for (const m of txt.matchAll(HNUM)) {
          if (m.index > last) out_.push(document.createTextNode(txt.slice(last, m.index)));
          const sp = document.createElement('span'); sp.textContent = m[0]; out_.push(sp); nums.push({ sp, m });
          last = m.index + m[0].length;
        }
        if (last < txt.length) out_.push(document.createTextNode(txt.slice(last)));
        return out_;
      };
      const cause = document.createElement('span'), eff = document.createElement('span');
      cause.append(...piece(H.slice(0, cut))); eff.append(...piece(H.slice(cut)));
      const hNodes = cm ? [cause, eff] : [...cause.childNodes, ...eff.childNodes];
      // 본문: 가격 짝의 두 값(「1,337,000원」 · 「1,253,000원」)을 칸으로
      const bNodes = []; let bl = 0, pi = 0;
      for (const p of pairs) {
        const a0 = p.index, a1 = a0 + p[1].length + 1, b0 = B.indexOf(p[2] + '원', a1), b1 = b0 + p[2].length + 1;
        bNodes.push(document.createTextNode(B.slice(bl, a0)));
        const sa = document.createElement('span'); sa.textContent = B.slice(a0, a1); const sb = document.createElement('span'); sb.textContent = B.slice(b0, b1);
        bNodes.push(sa, document.createTextNode(B.slice(a1, b0)), sb); hot.push([sa, sb]); bl = b1;
      }
      bNodes.push(document.createTextNode(B.slice(bl)));
      hd.replaceChildren(...hNodes); if (pairs.length) bd.replaceChildren(...bNodes);
      // 숫자 칸 폭을 끝 글자 폭으로 고정(세는 동안 뒤 글자가 흔들리지 않게) + 띠가 글자보다 4px 넓게(안쪽 여백 4 · 바깥 여백 −4 라 자리는 그대로)
      nums.forEach(x => { const w = x.sp.getBoundingClientRect().width; Object.assign(x.sp.style, { display: 'inline-block', width: `${(w + 8).toFixed(2)}px`, boxSizing: 'border-box', padding: '0', margin: '0 -4px', textAlign: 'center',   /* 끝 글자는 원래 자리, 세는 동안 숫자 폭이 달라 3~4px 넓어져도 띄어쓰기 안에서 양쪽으로만 */ whiteSpace: 'nowrap', borderRadius: '7px', backgroundRepeat: 'no-repeat', backgroundImage: `linear-gradient(${BAND}, ${BAND})`, backgroundSize: '0% 100%' }); });
      const tE = cm ? t0 + 0.4 : t0, tc = tE + 0.1, ND = 1.0, tL = tc + ND;
      if (cm) { const k = span(tE, 0.4); T.push(t => { const p = k(t); eff.style.opacity = p >= 1 ? '' : out(p).toFixed(3); eff.style.position = p >= 1 ? '' : 'relative'; eff.style.left = p >= 1 ? '' : `${(-14 * (1 - out(p))).toFixed(1)}px`; }); }   // 결과가 원인 뒤에서 밀려 나옴
      let pi2 = 0;
      nums.forEach(({ sp, m }) => {
        if (m[1]) return;                                                  // 「3~4%」 같은 범위는 세지 않음(띠만)
        const dec = (m[3].split('.')[1] || '').length, sg = m[2], to = +m[3] * (sg === '-' || sg === '−' ? -1 : 1);
        let from = 0;
        if (m[4] === '만원') { const p = pairs[pi2++]; if (!p || Math.abs(+p[2].replace(/,/g, '') / 1e4 - +m[3]) > 0.051) return; from = +p[1].replace(/,/g, '') / 1e4; if (String(Math.trunc(from)).length > String(Math.trunc(Math.abs(to))).length) return; }   // 세는 동안 자릿수가 더 많으면(106.0 → 96.5) 칸을 넘쳐 뒤 쉼표를 덮는다 → 세지 않음(12-08)
        const k = span(tc, ND);
        T.push(t => { const p = k(t); if (p >= 1 || p <= 0 && t < tc) { if (p >= 1) sp.textContent = m[0]; else sp.textContent = m[0].replace(m[3], (m[4] === '만원' ? from : 0).toFixed(dec)); return; } const v = from + (to - from) * out(p); sp.textContent = (m[1] || '') + sg + Math.abs(v).toFixed(dec) + m[4]; });
      });
      hot.forEach(pr => pr.forEach(x => { const base = getComputedStyle(x).color, k = span(tc, 1.2); T.push(t => { const p = k(t); x.style.color = p <= 0 || p >= 1 ? '' : mixRGB(base, 'rgb(255,196,0)', env(p)); }); }));
      if (nums.length) bands.push({ sp: nums[0].sp, at: tL - 0.05 });   // 띠는 그 제목의 첫 숫자에(크게 톡 하는 것은 뺌 — 옆 글자에 닿았다, 12-08)
      // 끝: 원래 글로 되돌린다(마지막 화면 = 게시 카드). 앞으로 돌아가면 같은 칸을 다시 붙인다
      const back = { on: true };
      T.push(t => { const done = t >= END_LIST.at; if (done && back.on) { hd.textContent = H; if (pairs.length) bd.textContent = B; back.on = false; } else if (!done && !back.on) { hd.replaceChildren(...hNodes); if (pairs.length) bd.replaceChildren(...bNodes); back.on = true; } });
      t0 += step;
    });
    // 띠: 닿을 때 왼쪽에서 칠해짐 → 다 나온 뒤 함께 남아 있다가 → 걷힘
    const Z = 5.05, ZD = 0.45; END_LIST.at = Z + ZD;   // 12-08 사용자 「움직임이 5.5초에 끝나도록」 — 띠는 5.05초까지 함께 남았다가 0.45초에 걷힘(5.5초 끝)
    bands.forEach(({ sp, at }) => { const k = span(at, 0.35), kz = span(Z, ZD); T.push(t => { const p = k(t), q = kz(t); sp.style.backgroundSize = `${(100 * out(p)).toFixed(1)}% 100%`; sp.style.opacity = ''; if (q > 0) sp.style.backgroundImage = q >= 1 ? 'none' : `linear-gradient(rgba(245,190,40,${(0.28 * (1 - q)).toFixed(3)}), rgba(245,190,40,${(0.28 * (1 - q)).toFixed(3)}))`; else sp.style.backgroundImage = `linear-gradient(${BAND}, ${BAND})`; }); });
    END = Math.max(END, END_LIST.at);
    return t0 + 0.2;
  };
  const END_LIST = { at: 1e9 };

  // 8장 주요 소식 둘째 안(12-08 · 제가 정한 안): 소식이 휴대폰 알림처럼 위에서 떨어져 들어와(살짝 떨림) 목록 제자리에 꽂힌다.
  // 사용자 「모션그래픽과 컨셉이 맞지 않는거 같음. 다른 형태로 해봐」 → 참고자료 스타일 100 의 73번(알림이 위에서 툭툭 떨어지며 쌓이고
  // 점점 빨라짐 · 빨간 숫자 배지)에서 움직임만 옮김. 알림 간격은 점점 줄고, 제목 옆 빨간 배지가 1 → 5 로 오른 뒤 걷혀 5초에 끝.
  // 12-08 고침(겹침 결함): 앞 1차는 알림이 목록 자리까지 반투명하게 날아가며 다른 기사 위를 지나 글자가 겹쳤다(1.3 · 2.1 · 3.0 · 3.9초),
  //   멈추는 자리(카드 위 34px)도 상자 높이(실제 136px — 숨긴 채 재서 120 으로 잘못 잡음)와 튕김(약 19px) 때문에 「주요 소식」 제목 · 배지를 덮었다.
  //   → 알림은 카드 윗부분(제목 위)에만 머물며 휴대폰 알림처럼 겹겹이 쌓인다(새 알림이 오면 앞 알림은 위로 8px · 작게 · 어둡게 물러남, 두 겹까지 보임).
  //     목록 줄은 알림이 멈추는 순간 제자리에서 꽂힌다. 투명도는 쓰지 않고(아래 글자가 비치지 않게) 카드 위 바깥에서 미끄러져 들고 끝에 함께 위로 걷힌다.
  const newsNotif = (list, s0) => {
    const items = [...list.children].filter(it => it.children.length === 2);
    if (!items.length) return s0;
    const n = items.length, LAND = 0.74, LIM = 4.45, Z = 4.55, ZD = 0.45, STEP = 8, BUMP = 6;
    // 알림이 멈추는 자리: 상자 아래 끝이 제목 바로 위 줄(「TOP STORIES」)을 다 덮게 — 줄 가운데에 걸리면 글자 아랫부분만 잘려 보였다(12-08 2차)
    const ttl = [...list.parentElement.children].find(c => parseFloat(c.style.fontSize) >= 48);   // 제목 「주요 소식」
    const prevB = ttl && ttl.previousElementSibling ? ttl.previousElementSibling.getBoundingClientRect().bottom : null;
    const at = [s0 + 0.1], gaps = [0.82, 0.7, 0.58, 0.48];
    for (let i = 1; i < n; i++) at.push(at[i - 1] + gaps[Math.min(i - 1, gaps.length - 1)]);
    if (n > 1 && at[n - 1] + LAND > LIM) { const k = (LIM - LAND - at[0]) / (at[n - 1] - at[0]); for (let i = 1; i < n; i++) at[i] = at[0] + (at[i] - at[0]) * k; }
    const lr = list.getBoundingClientRect(), kz = span(Z, ZD);
    const mk = (tag, css, txt) => { const e = document.createElement(tag); Object.assign(e.style, css); if (txt != null) e.textContent = txt; return e; };
    items.forEach((it, i) => {
      const a = at[i], [nc, tx] = it.children, hd = tx.children[0], num = (nc.textContent || '').trim();
      // 상자는 목록보다 좌우 8px 넓게 — 둥근 모서리 밖으로 「TOP STORIES」 줄표 끝이 비어져 나왔다(12-08 2차)
      const ban = mk('div', { position: 'absolute', left: `${lr.left - 8}px`, top: '0px', width: `${lr.width + 16}px`, boxSizing: 'border-box', padding: '16px 24px 18px', borderRadius: '24px', background: 'rgb(40,40,50)', border: '1px solid rgba(255,255,255,0.09)', boxShadow: '0 10px 24px rgba(0,0,0,0.45)', zIndex: 10 + i, pointerEvents: 'none', visibility: 'hidden', transformOrigin: 'center top', fontFamily: "'Pretendard',system-ui,sans-serif" });
      const top = mk('div', { display: 'flex', alignItems: 'center', gap: '13px' });
      top.append(mk('div', { width: '40px', height: '40px', borderRadius: '10px', background: '#ffc400', color: '#111', fontSize: '18px', fontWeight: '900', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }, num),
        mk('div', { fontSize: '21px', fontWeight: '600', color: '#cfcbc4', flex: '1' }, 'luckyon 브리핑 · 주요 소식'),
        mk('div', { fontSize: '19px', fontWeight: '500', color: '#8f8c86', flex: 'none' }, '지금'));
      const line = mk('div', { marginTop: '10px', fontSize: '28px', fontWeight: '700', color: '#f6f4f0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: '1.3' }, hd ? hd.textContent : '');
      ban.append(top, line); document.body.append(ban);
      const bh = ban.getBoundingClientRect().height;                       // 보이지 않게(visibility) 둔 채 잰다 — display none 이면 0 이 나온다
      const BT = prevB != null ? Math.max(2 * STEP + 2, Math.round(prevB + 3 - bh)) : 22;   // 뒤로 물러난 두 겹(위로 16px)이 카드 안에 남게
      ban.style.top = `${BT}px`; ban.style.visibility = ''; ban.style.display = 'none';
      if (i === 0) window.MOTION_NOTE = { bannerTop: BT, bannerBottom: BT + bh, bumpBottom: BT + bh + BUMP, titleTop: ttl ? ttl.getBoundingClientRect().top : null, coverLineBottom: prevB };
      const dist = BT + bh + 16, kd = span(a, 0.34), kb = span(a + 0.3, 0.2), kv = span(a + 0.34, 0.22);
      T.push(t => {
        const pd = kd(t), q = kz(t);
        if (pd <= 0 || q >= 1) { ban.style.display = 'none'; return; }
        ban.style.display = '';
        let d = 0; for (let j = i + 1; j < n; j++) d += inout((t - at[j] - 0.2) / 0.3); d = Math.min(2, d);   // 뒤에 온 알림 수만큼 물러남(두 겹까지) — 새 알림이 거의 다 내려온 뒤(0.2초)에 물러나야 아래 틈이 안 생긴다
        const pv = kv(t), x = pv > 0 && pv < 1 ? 5 * Math.sin(pv * Math.PI * 4) * (1 - pv) : 0;      // 멈춘 뒤 떨림
        const y = -dist * (1 - out(pd)) + BUMP * Math.sin(Math.PI * kb(t)) - STEP * d - (dist + 14) * inout(q);   // 위 바깥에서 떨어짐 → 툭(6px) → 물러남 → 끝에 위로 걷힘
        ban.style.translate = `${x.toFixed(2)}px ${y.toFixed(1)}px`;
        ban.style.scale = (1 - 0.045 * d).toFixed(4);
        ban.style.filter = d > 0.001 ? `brightness(${(1 - 0.22 * d).toFixed(3)})` : '';
      });
      const kr = span(a + 0.38, 0.36);                                    // 목록 줄이 꽂힘: 알림이 멈추는 순간 제자리 위에서 살짝 내려앉음
      T.push(t => { const p = kr(t); it.style.opacity = p >= 1 ? '' : out(p); it.style.translate = p >= 1 ? '' : `0 ${(-(1 - out(p)) * 14).toFixed(2)}px`; });
      const m = nc.firstElementChild || nc, kn = span(a + 0.45, 0.42);   // 번호 톡(글자 칸은 inline 이라 그동안만 inline-block)
      T.push(t => { const p = kn(t); if (p >= 1) { m.style.display = m.style.scale = ''; return; } m.style.display = 'inline-block'; m.style.scale = p > 0 ? (0.6 + 0.4 * pop(p)).toFixed(4) : '0.6'; });
    });
    if (ttl) {                                                            // 제목 「주요 소식」 옆 빨간 배지
      const rg = document.createRange(); rg.selectNodeContents(ttl); const rr = rg.getBoundingClientRect();
      const bd = mk('div', { position: 'absolute', left: `${(rr.right + 18).toFixed(1)}px`, top: `${(rr.top + rr.height / 2 - 23).toFixed(1)}px`, width: '46px', height: '46px', borderRadius: '50%', background: '#ff453a', color: '#fff', fontSize: '24px', fontWeight: '800', display: 'none', alignItems: 'center', justifyContent: 'center', zIndex: 4, pointerEvents: 'none', fontFamily: "'Pretendard',system-ui,sans-serif", boxShadow: '0 4px 14px rgba(255,69,58,0.45)' });
      document.body.append(bd);
      const hits = at.map(a => a + 0.38);
      T.push(t => {
        const q = kz(t), c = hits.filter(h => t >= h).length;
        if (!c || q >= 1) { bd.style.display = 'none'; return; }
        const last = hits[c - 1], pp = cl((t - last) / 0.3);
        bd.style.display = 'flex'; bd.textContent = String(c);
        bd.style.scale = ((1 - inout(q)) * (pp < 1 ? 0.7 + 0.3 * pop(pp) : 1)).toFixed(4); bd.style.opacity = (1 - out(q)).toFixed(3);
      });
    }
    return s0 + 0.2;
  };

  // 8장 셋째 안(12-08 · 사용자가 고른 컨셉 「다. 숫자 먼저」 — 사용자 「숫자 먼저 컨셉으로 만들어봐」): 소식마다 「얼마나」를 먼저 크게 보여 주고,
  // 그 숫자가 작아지며 제목 속 제자리로 들어가 문장이 된다. 합격선 = 컨셉 그림 두 컷(1번 숫자가 카드 가운데를 크게 채움 · 2번 숫자가 빈칸으로 들어가는 중).
  // 첫 소식: 숫자(230px 이하)가 가운데에 크게, 아래에 제목이 작게 → 숫자가 작아지며 1번 제목 속 자리로 → 닿는 순간 제목 · 설명이 나타남.
  // 2번부터: 제목이 숫자 자리를 비운 채 먼저 나오고 → 큰 숫자(118px 이하)가 그 줄 설명 자리(아직 비어 있음)에 나타남 → 먼저 작아진 뒤 위로 올라가 빈칸에 들어감 → 설명 · 구분선.
  //   크기를 다 줄인 뒤 올라가야 옆 글자를 덮지 않는다. 제목이 두 줄이고 숫자가 위 줄이면 아래 줄은 숫자가 들어간 뒤에 펼쳐진다(올라가는 길에 걸려서).
  // 단위 붙은 숫자가 없는 소식(시각만 있는 소식 등)은 제목 · 설명만. 숫자는 세지 않는다(7장 숫자 세기와 겹치지 않게).
  // 들어간 숫자는 노랑으로 남았다가 4.55~5.0초에 제목 색으로 돌아가고, 5초에 원래 글로 되돌린다(마지막 화면 = 게시 카드).
  const newsNumber = (list, s0) => {
    const items = [...list.children].filter(it => it.children.length === 2);
    if (!items.length) return s0;
    // 단위 「회」는 12-08 사용자 「'2회'라는 문구를 넣고 그걸 강조하는 방법」 → 「「2회」판으로 해」로 더함(저녁 2번 사이드카 2회)
    const KEY = /[-+]?\d[\d,.]*(?:만\d[\d,]*)?천?\s?(?:%|달러|명|원|조|bp|회)/;
    const YEL = 'rgb(255,196,0)', LIM = 4.5, Z = 4.55, ZD = 0.45, FF = getComputedStyle(list).fontFamily;
    const lr = list.getBoundingClientRect();
    const pageNo = [...document.body.querySelectorAll('*')].find(e => !e.children.length && /^\s*\d+\s*\/\s*10\s*$/.test(e.textContent || ''));
    const FLOOR = pageNo ? pageNo.getBoundingClientRect().top - 12 : 1250;   // 큰 숫자가 내려갈 수 있는 아래 끝 — 쪽 번호 위 12px
    const mk = (css, txt) => { const e = document.createElement('div'); Object.assign(e.style, { position: 'absolute', left: '0px', top: '0px', fontFamily: FF, whiteSpace: 'nowrap', lineHeight: '1', margin: '0', visibility: 'hidden', transformOrigin: '0 0', zIndex: '20' }, css); e.textContent = txt; document.body.append(e); return e; };
    const sp_ = txt => { const e = document.createElement('span'); e.textContent = txt; return e; };
    const rows = items.map(it => {
      const [nc, tx] = it.children, hd = tx.children[0], bd = tx.children[1];
      const H = hd.textContent, r = { it, nc, hd, bd, H, oc: it.style.borderBottomColor, line: getComputedStyle(it).borderBottomColor, base: getComputedStyle(hd).color };
      const m = !hd.children.length ? H.match(KEY) : null;
      if (m) {
        const k = H.indexOf(m[0]), pre = sp_(H.slice(0, k)), sp = sp_(m[0]), post = sp_(H.slice(k + m[0].length));
        hd.replaceChildren(pre, sp, post);
        if (sp.getClientRects().length === 1) Object.assign(r, { m, pre, sp, post, nodes: [pre, sp, post], S: sp.getBoundingClientRect(), D: bd.getBoundingClientRect(), Hr: hd.getBoundingClientRect(), I: it.getBoundingClientRect() });
        else hd.textContent = H;                                          // 숫자가 줄바꿈으로 갈리면 숫자 없는 소식처럼
      }
      return r;
    });
    const n = rows.length, tail = i => (i === 0 && rows[0].m ? 1.43 : rows[i].m ? 0.94 : 0.48);
    const at = [s0 + 0.05], gaps = [0.82, 0.7, 0.6];
    for (let i = 1; i < n; i++) at.push(at[i - 1] + (i === 1 ? (rows[0].m ? 1.15 : 0.82) : gaps[Math.min(i - 2, gaps.length - 1)]));
    if (n > 2 && at[n - 1] + tail(n - 1) > LIM) { const k = (LIM - tail(n - 1) - at[1]) / (at[n - 1] - at[1]); for (let i = 2; i < n; i++) at[i] = at[1] + (at[i] - at[1]) * k; }
    const kz = span(Z, ZD), note = [];
    // 구분선: 원래 색의 투명도만 0 → 원래로(끝나면 원래 인라인 값을 되돌림 — 지우면 글자색이 된다)
    const lineIn = (r, s, d) => { const c = (r.line.match(/[\d.]+/g) || []).map(Number), al = c.length > 3 ? c[3] : 1, k = span(s, d);
      T.push(t => { const p = k(t); r.it.style.borderBottomColor = p >= 1 ? r.oc : `rgba(${c[0]},${c[1]},${c[2]},${(al * out(p)).toFixed(3)})`; }); };
    // 큰 숫자를 그린다: 왼쪽 위 기준 translate + scale
    const place = (big, x, y, s) => { big.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`; big.style.scale = s.toFixed(4); };
    rows.forEach((r, i) => {
      const a = at[i];
      if (!r.m) {                                                         // 숫자 없는 소식: 제목 → 설명 · 구분선
        fadeUp(r.hd, a, 0.22, 14); fade(r.nc, a, 0.22); if (r.bd) fadeUp(r.bd, a + 0.2, 0.28, 8); lineIn(r, a + 0.2, 0.28);
        note.push({ i: i + 1, at: +a.toFixed(3), num: null }); return;
      }
      const { S, D } = r;
      if (i === 0) {
        // 첫 소식: 가운데 큰 숫자 + 아래 작은 제목 → 숫자가 제목 속 자리로
        let F = 230; const big = mk({ fontSize: F + 'px', fontWeight: '900', color: YEL, letterSpacing: '-0.03em' }, r.m[0]); big.dataset.bignum = '1';
        let B = big.getBoundingClientRect(); if (B.width > lr.width * 0.9) { F = Math.floor(F * lr.width * 0.9 / B.width); big.style.fontSize = F + 'px'; B = big.getBoundingClientRect(); }
        const bx = lr.left + (lr.width - B.width) / 2, by = lr.top + 40;
        const cap = mk({ fontSize: '36px', fontWeight: '700', color: '#f6f4f0', width: lr.width + 'px', textAlign: 'center', whiteSpace: 'normal', lineHeight: '1.3', transformOrigin: '' }, r.H); cap.dataset.cap = '1';
        cap.style.left = lr.left + 'px'; cap.style.top = `${(by + B.height + 40).toFixed(1)}px`;
        big.style.visibility = cap.style.visibility = ''; big.style.display = cap.style.display = 'none';
        const sc = S.width / B.width, ex = S.left, ey = S.top + (S.height - B.height * sc) / 2, LAND = a + 1.15;
        const kin = span(a, 0.32), kop = span(a, 0.12), kf = span(a + 0.7, 0.45), kc = span(a + 0.18, 0.25), kco = span(a + 0.7, 0.15);
        T.push(t => {
          if (t < a || t >= LAND) { big.style.display = 'none'; return; }
          big.style.display = ''; big.style.opacity = kop(t) >= 1 ? '' : out(kop(t)).toFixed(3);
          const pf = kf(t);
          if (pf <= 0) { const s = 0.85 + 0.15 * pop(kin(t)); place(big, bx + B.width * (1 - s) / 2, by + B.height * (1 - s) / 2, s); return; }   // 쿵: 가운데 기준
          const q = inout(pf); place(big, bx + (ex - bx) * q, by + (ey - by) * q, 1 + (sc - 1) * out(pf));   // 크기는 빨리, 자리는 부드럽게
        });
        T.push(t => { const p = kc(t), o = kco(t); if (p <= 0 || o >= 1) { cap.style.display = 'none'; return; } cap.style.display = ''; cap.style.opacity = (out(p) * (1 - out(o))).toFixed(3); cap.style.translate = `0 ${((1 - out(p)) * 12).toFixed(2)}px`; });
        // 닿는 순간: 숫자 칸(노랑)은 바로, 앞뒤 글자는 0.12초에 · 번호 · 설명 · 구분선이 따라옴
        const kt = span(LAND, 0.12);
        T.push(t => { const on = t >= LAND, p = kt(t); r.sp.style.opacity = on ? '' : '0'; for (const x of [r.pre, r.post]) x.style.opacity = p >= 1 ? '' : out(p).toFixed(3); });
        fade(r.nc, LAND, 0.2); if (r.bd) fadeUp(r.bd, LAND, 0.28, 8); lineIn(r, LAND, 0.28);
        note.push({ i: 1, at: +a.toFixed(3), num: r.m[0], F, land: +LAND.toFixed(3), from: [Math.round(bx), Math.round(by)], to: [Math.round(ex), Math.round(ey)], sc: +sc.toFixed(4) });
      } else {
        // 2번부터: 제목(빈칸) → 그 줄 아래 40px(컨셉 그림 자리 — 다음 줄들은 아직 안 보임)에 큰 숫자 → 작아짐 → 빈칸으로 올라감
        //   쪽 번호 위까지 118px 가 안 되면(마지막 줄) 위로 올려 쪽 번호 위 12px 에 바닥을 맞춘다 — 설명 자리보다 위로는 안 감.
        //   앞 판은 모든 줄을 설명 자리(제목 아래 16px)에 두어 컨셉 그림(줄 아래 40px)과 달랐다(12-08 대조)
        const y0 = Math.max(D.top + 6, Math.min(r.I.bottom + 40, FLOOR - 118)); let F = Math.max(40, Math.min(118, Math.floor(FLOOR - y0)));
        const big = mk({ fontSize: F + 'px', fontWeight: '900', color: YEL, letterSpacing: '-0.02em' }, r.m[0]); big.dataset.bignum = String(i + 1);
        let B = big.getBoundingClientRect(); if (B.width > lr.width) { F = Math.floor(F * lr.width / B.width); big.style.fontSize = F + 'px'; B = big.getBoundingClientRect(); }
        big.style.visibility = ''; big.style.display = 'none';
        // 쿵의 튐(0.8 → 최대 1.02배)까지 본문 오른쪽 끝 안에 들게 — 1.0 기준이던 앞 판은 「4만864달러」가 본문 끝을 4px 넘었다(12-08 잼)
        const x0 = Math.max(lr.left, Math.min(S.left, lr.right - B.width * 1.025)), sc = S.width / B.width, ex = S.left, ey = S.top + (S.height - B.height * sc) / 2, LAND = a + 0.7;
        // 큰 숫자는 다음 줄 자리에 있으므로 다음 소식 제목이 나오기 전(소식 간격 0.52초 이상)에 그 자리를 비워야 한다 — 작아짐 a+0.34~0.52 · 올라감 a+0.4~0.7
        //   (앞 판 a+0.4~0.6 · a+0.5~0.8 은 4번 숫자가 올라가는 동안 5번 제목이 나와 겹쳤다, 12-08 검사 2화면)
        const kin = span(a + 0.04, 0.24), kop = span(a + 0.04, 0.1), ks = span(a + 0.34, 0.18), kp = span(a + 0.4, 0.3);
        T.push(t => {
          if (t < a + 0.04 || t >= LAND) { big.style.display = 'none'; return; }
          big.style.display = ''; big.style.opacity = kop(t) >= 1 ? '' : out(kop(t)).toFixed(3);
          const pin = kin(t), g = out(ks(t)), s = pin < 1 ? 0.8 + 0.2 * pop(pin) : 1 + (sc - 1) * g, q = inout(kp(t));   // 쿵(왼쪽 위 기준 — 위 줄로 넘치지 않게) → 작아지며 가로로 칸 위치까지 → 위로만 올라감
          place(big, x0 + (ex - x0) * g, y0 + (ey - y0) * q, s);   // 가로 이동을 올라가는 단계에 두면 넓어서 밀려난 숫자(「4만864달러」)가 제목 앞 글자 위를 비스듬히 지나갔다(12-08 검사 3화면)
        });
        fadeUp(r.hd, a, 0.22, 14); fade(r.nc, a, 0.22);
        T.push(t => { r.sp.style.opacity = t >= LAND ? '' : '0'; });
        // 숫자가 제목 위 줄에 있고 아래 줄이 더 있으면: 올라가는 길에 걸리는 아래 줄은 숫자가 들어간 뒤에 펼친다
        // 숫자 아래 줄 글자가 숫자가 올라오는 길(칸 폭 ± 4px)에 있을 때만 — 저녁 4번은 아래 줄이 「2.3조씩」(142~252px)뿐이라 길 밖(12-08 잼)
        const hitBelow = [...r.post.getClientRects()].some(q => q.top >= S.bottom - 2 && q.right > ex - 4 && q.left < ex + S.width + 4), cut = hitBelow ? r.Hr.bottom - S.bottom - 2 : 0;
        if (cut > 20) { const ko = span(LAND, 0.22); T.push(t => { const p = ko(t); r.hd.style.clipPath = p >= 1 ? '' : `inset(0px 0px ${(cut * (1 - inout(p))).toFixed(1)}px 0px)`; }); }
        if (r.bd) fadeUp(r.bd, a + 0.66, 0.28, 8); lineIn(r, a + 0.66, 0.28);
        note.push({ i: i + 1, at: +a.toFixed(3), num: r.m[0], F, land: +LAND.toFixed(3), from: [Math.round(x0), Math.round(y0)], to: [Math.round(ex), Math.round(ey)], sc: +sc.toFixed(4), clip: cut > 20 ? Math.round(cut) : 0 });
      }
      // 끝: 노랑 → 제목 색(4.55~5.0초) → 원래 글로 되돌림. 앞으로 돌아가면 칸을 다시 붙인다
      const back = { on: true };
      T.push(t => {
        const q = kz(t), done = q >= 1;
        if (done && back.on) { r.hd.textContent = r.H; back.on = false; } else if (!done && !back.on) { r.hd.replaceChildren(...r.nodes); back.on = true; }
        if (!done) r.sp.style.color = q > 0 ? mixRGB(YEL, r.base, inout(q)) : YEL;
      });
    });
    window.NUM8 = { s0: +s0.toFixed(3), floor: Math.round(FLOOR), rows: note };
    return s0 + 0.2;
  };

  // 9장 새 판(12-08 · 사용자가 고른 컨셉 「가. 장 열린 시간 위에」 — 사용자 「가안으로 해」): 일정이 나올 때 장이 열려 있는지를 보여 준다.
  // 합격선 = 컨셉 그림 `9장_12-08/컨셉후보/A_1 · A_2(저녁) · A_아침_2(아침).png`.
  // 목록 아래 빈 자리에 브리핑 사이 시간 띠(아침 08:00 ~ 20:00 · 저녁 20:00 ~ 익일 08:00 — 10장 · 1장과 같은 12시간 규칙, 저녁 시각은 BRIEF_PM_HOUR · 2026-12-09)가 왼쪽부터 그려지고,
  // 운영시간 상자 글에서 읽은 정규장(노랑) · 프리마켓(옅은 노랑)이 칠해진다. 일정 줄이 하나씩 나올 때마다 그 시각 자리에 점이 꽂히고
  // 제목 끝에 「개장 전 · 장중 · 마감 뒤」 꼬리표가 붙는다. 띠 밖(다음 브리핑 뒤 = 미리 보기) 일정은 꼬리표 없이 띠 오른쪽 아래 날짜(「12/10 →」)로.
  // 빈 자리가 130px 안 되면(일정 6건 등) 띠는 그리지 않고 꼬리표만. 4.55~5.0초에 그려 넣은 것을 모두 걷어 5초 끝(마지막 화면 = 게시 카드).
  const schedBand = (list, s0) => {
    const rows = [...list.children].map(it => { const [tm, rail, tx] = it.children; return { it, tm, rail, tx, hd: tx.children[0], bd: tx.children[1], hot: [...rail.children].some(d => /#ffc400/i.test(d.getAttribute('style') || '')) }; });
    const main = list.parentElement, boxEl = [...main.children].at(-1), kb = boxEl.querySelector('[data-kst]'), FF = getComputedStyle(list).fontFamily;
    // 영어판 뉴욕 시각(2026-12-23~): 자리 셈은 모두 한국 시각(data-kst)으로 하고 띠에 적는 글자만 ET 로 바꾼다. OFF = 시차(분) · 한국 시각 판이면 0
    const HD = document.documentElement.dataset, OFF = (+HD.ny || 0) * 60, boxTxt = boxEl === list ? '' : OFF && kb ? `${kb.previousElementSibling.textContent} ${kb.dataset.kst}` : boxEl.textContent, tmOf = r => r.tm.dataset.kst || r.tm.textContent;
    // 영어판(2026-12-09): 카드에 한글이 없으면 영어 카드 — 상자 「US Market Hours · Regular session 11:30 PM - 6:00 AM KST · Pre-market 6:00 PM - 11:30 PM」을 읽고 글자를 영어로 그린다
    const EN = !/[가-힣]/.test(document.body.textContent);
    const pm = EN ? /\bUS\b/.test(boxTxt) : /미국/.test(boxTxt), hm = (h, m) => +h * 60 + +m;
    const PMH = window.BRIEF_PM_HOUR || 20, a0 = pm ? PMH * 60 : 8 * 60, a1 = pm ? 32 * 60 : PMH * 60;
    const fix = m => (pm && m < 12 * 60 ? m + 1440 : m);
    // 구간 읽기 → [시작 분, 끝 분]. 영어는 12시간제(AM · PM)일 수 있다. 한국어 정규식의 빈 묶음 () 은 영어와 묶음 번호를 맞추려고 둔 것
    const h24 = (h, ap) => (ap ? (+h % 12) + (/p/i.test(ap) ? 12 : 0) : +h);
    const T2 = '(\\d{1,2}):(\\d{2})\\s*(AM|PM)?', rng = re => { const q = boxTxt.match(re); return q ? [hm(h24(q[1], q[3]), q[2]), hm(h24(q[4], q[6]), q[5])] : null; };
    // 영어 상자는 한 줄에 들어가게 「Regular 09:00-15:30」처럼 줄여 쓴다(2026-12-09 — FORMAT_BRIEFING market_hours). 예전 문구 「Regular session 11:30 PM - 6:00 AM」도 읽는다
    const reg = rng(EN ? new RegExp(`Regular(?: session)?\\s*${T2}\\s*-\\s*${T2}`, 'i') : /정규장\s*(\d{1,2}):(\d{2})()\s*~\s*(?:익일\s*)?(\d{1,2}):(\d{2})()/);
    const pre = rng(EN ? new RegExp(`Pre-market\\s*${T2}\\s*-\\s*${T2}`, 'i') : /프리마켓\s*(\d{1,2}):(\d{2})()\s*~\s*(\d{1,2}):(\d{2})()/);
    const o0 = reg ? fix(reg[0]) : null, o1 = reg ? fix(reg[1]) : null;
    const p0 = pre ? pre[0] : null, p1 = pre ? fix(pre[1]) : null;
    const W9 = EN ? { open: 'open', close: 'close', next: 'next brief', pre: 'Pre-market', reg: 'Regular', live: 'In session', before: 'Before open', after: 'After close' }
      : { open: '개장', close: '마감', next: '다음 브리핑', pre: '프리마켓', reg: '정규장', live: '장중', before: '개장 전', after: '마감 뒤' };
    // 카드 날짜: 한국어 머리 「2026.12.08」 · 영어 머리 「Tue, Dec 8, 2026」
    const MON = 'JanFebMarAprMayJunJulAugSepOctNovDec', bt = document.body.textContent;
    const dm = bt.match(/(\d{4})\.(\d{2})\.(\d{2})/), de = !dm && bt.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2}), (\d{4})\b/);
    const base = OFF ? new Date(...HD.day.split('-').map((v, i) => v - (i === 1 ? 1 : 0))) : dm ? new Date(+dm[1], +dm[2] - 1, +dm[3]) : de ? new Date(+de[3], MON.indexOf(de[1]) / 3, +de[2]) : null;
    // 일정 시각 → 카드 날짜 0시 기준 분(날짜가 붙으면 그날만큼 더함 · 저녁 카드에서 날짜 없는 새벽 시각은 다음 날)
    const when = t => {
      const m = t.match(/(?:(\d{1,2})\/(\d{1,2})\s+)?(\d{1,2}):(\d{2})/); if (!m) return null;
      if (!m[1] || !base) return fix(hm(m[3], m[4]));
      let y = base.getFullYear(); if (+m[1] < base.getMonth() + 1 - 6) y++;
      return hm(m[3], m[4]) + Math.round((new Date(y, +m[1] - 1, +m[2]) - base) / 864e5) * 1440;
    };
    const lr = list.getBoundingClientRect(), room = boxEl === list ? 0 : boxEl.getBoundingClientRect().top - lr.bottom;
    const band = !!reg && room >= 130, X0 = lr.left, X1 = lr.right, H = 12, Y = Math.round(lr.bottom + 58), x = m => X0 + (m - a0) / (a1 - a0) * (X1 - X0);
    // 끝 화면: 합격선 A_2(다 나온 장면)는 띠가 남아 있다 → 기본은 남김. 카드에 window.SCHED9_CLEAR 가 있으면 4.55~5.0초에 걷어 게시 카드와 같게(비교용 — 「마지막 화면 = 게시 카드」는 제가 정한 규칙)
    const CLEAR = !!window.SCHED9_CLEAR, kz = CLEAR ? span(4.55, 0.45) : () => 0, fin = t => 1 - out(kz(t));
    const mk = (css, txt) => { const e = document.createElement('div'); Object.assign(e.style, { position: 'absolute', zIndex: '20', fontFamily: FF, whiteSpace: 'nowrap', margin: '0', display: 'none' }, css); if (txt != null) e.textContent = txt; e.dataset.sched = '1'; document.body.append(e); return e; };
    const R = e => { const d = e.style.display; e.style.display = ''; const q = e.getBoundingClientRect(); e.style.display = d; return q; };
    const h12 = m => { const q = ((m % 1440) + 1440) % 1440, h = Math.floor(q / 60), mi = q % 60; return `${h % 12 || 12}${mi ? ':' + String(mi).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
    const hhmm = m => OFF ? h12(m - OFF) : `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    // 나타남(투명도 · 아래에서 · 가로로 자람 · 톡) + 끝에 함께 걷힘
    const show = (e, s, d, how) => { const k = span(s, d); T.push(t => {
      const p = k(t), f = fin(t); if (p <= 0 || f <= 0) { e.style.display = 'none'; return; }
      e.style.display = ''; e.style.opacity = (out(Math.min(1, p * (how === 'sweep' ? 8 : 2))) * f).toFixed(3);
      e.style.translate = `0 ${((1 - f) * 8).toFixed(2)}px`;
      if (how === 'grow') e.style.scale = `${out(p).toFixed(4)} 1`;
      if (how === 'sweep') e.style.scale = `${p.toFixed(4)} 1`;
      if (how === 'pop') e.style.scale = (0.6 + 0.4 * pop(p)).toFixed(4);
    }); };
    const n = rows.length, A = s0 + 0.35, G = n > 1 ? Math.min(0.7, (4.3 - 0.6 - A) / (n - 1)) : 0, dots = new Set(), later = [];
    const note = { band, room: Math.round(room), Y, rows: [] };
    // 장이 쉬는 날(2026-12-19 사용자가 고른 「나안」 · 저녁판도 같은 날 사용자 「네, 고쳐」 · 사용자 「주말로 하고 그 외 휴일 등으로 휴장을 하면 그 때 휴장으로」):
    // 상자에 정규장 시각이 없고 「다음 정규장 ○요일 HH:MM」이 있으면, 빈자리에 지금(아침 08:00 · 저녁 20:00)부터 그 개장(한국 시각)까지 막대를 그린다.
    // 토 · 일은 「주말」, 그 밖의 쉬는 날(공휴일 · 대체공휴일)은 「휴장」 — 날마다 0시 눈금. 다음 브리핑 자리에 노란 점(토요일 아침은 13:00 한 주 결산, 그 밖 아침은 20:00, 저녁은 다음 날 08:00).
    // 개장 전 일정은 흰 점, 그 뒤 일정은 날짜(「12/29 · 12/30 →」). 상자에서 요일을 못 읽으면 토요일만 월요일 09:00 으로 본다.
    const DW = EN ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['일', '월', '화', '수', '목', '금', '토'];
    const nx = boxTxt.match(EN ? /Next regular session (Mon|Tue|Wed|Thu|Fri) (\d{1,2}):(\d{2})/ : /다음 정규장 ([월화수목금])요일 (\d{1,2}):(\d{2})/);
    const wd0 = base ? base.getDay() : -1, nd = nx ? DW.indexOf(nx[1]) : wd0 === 6 ? 1 : -1;
    if (!reg && base && nd > 0 && room >= 130) {
      const ahead = (nd - wd0 + 7) % 7 || 7, b0 = pm ? (window.BRIEF_PM_HOUR || 20) * 60 : 8 * 60, b1 = ahead * 1440 + (nx ? hm(nx[2], nx[3]) : 9 * 60);
      const xb = m => X0 + (m - b0) / (b1 - b0) * (X1 - X0), later2 = [], over = (p, q) => p.left < q.right + 8 && q.left < p.right + 8;
      const lab2 = (txt, xx, al, y, col = '#92908a', fw = '400') => { const e = mk({ top: `${y}px`, fontSize: '22px', color: col, fontWeight: fw }, txt); const w = R(e).width; e.style.left = `${Math.min(X1 - w, Math.max(X0, al === 'l' ? xx : al === 'r' ? xx - w : xx - w / 2))}px`; return e; };   // 막대 폭 밖으로 안 나가게(12/25 저녁 영어 「Closed」가 왼쪽으로 10px 나갔다)
      const nb = (m, col, s) => show(mk({ left: `${xb(m) - 9}px`, top: `${Y + H / 2 - 9}px`, width: '18px', height: '18px', borderRadius: '50%', boxSizing: 'border-box', zIndex: '21', background: '#090a0c', border: `3px solid ${col}` }), s, 0.3, 'pop');
      show(mk({ left: `${X0}px`, top: `${Y}px`, width: `${X1 - X0}px`, height: `${H}px`, borderRadius: '6px', background: 'rgba(246,244,240,0.22)', transformOrigin: 'left center' }), s0, 0.8, 'sweep');
      // 아래 글: 왼쪽 「토 08:00」 · 오른쪽 「월 09:00 개장」 · 날마다 0시 요일(겹치면 뺀다)
      const dwOf = m => DW[(((wd0 + Math.floor((m - OFF) / 1440)) % 7) + 7) % 7];   // 그 분의 요일(뉴욕 시각 판이면 뉴욕 요일)
      const L0 = lab2(`${dwOf(b0)} ${hhmm(b0)}`, X0, 'l', Y + H + 10), L1 = lab2(`${dwOf(b1)} ${hhmm(b1)} ${W9.open}`, X1, 'r', Y + H + 10), bot = [L0, L1];
      if (OFF) for (let m = Math.ceil((b0 - OFF) / 1440) * 1440 + OFF; m < b1; m += 1440) {   // 뉴욕 0시 눈금
        const e = dwOf(m) !== dwOf(b1) ? lab2(dwOf(m), xb(m), 'c', Y + H + 10) : null;
        show(mk({ left: `${xb(m) - 1}px`, top: `${Y - 6}px`, width: '2px', height: `${H + 12}px`, background: 'rgba(246,244,240,0.45)' }), s0 + 0.5, 0.3);
        if (e && bot.some(q => over(R(e), R(q)))) e.remove(); else if (e) bot.push(e);
      }
      else for (let k = 1; k <= ahead; k++) {   // 개장일 0시 눈금엔 요일을 안 쓴다 — 오른쪽 「월 09:00 개장」과 「월 월」이 된다
        const m = k * 1440, e = k < ahead ? lab2(DW[(wd0 + k) % 7], xb(m), 'c', Y + H + 10) : null;
        show(mk({ left: `${xb(m) - 1}px`, top: `${Y - 6}px`, width: '2px', height: `${H + 12}px`, background: 'rgba(246,244,240,0.45)' }), s0 + 0.5, 0.3);
        if (e && bot.some(q => over(R(e), R(q)))) e.remove(); else if (e) bot.push(e);
      }
      bot.forEach((e, i) => show(e, s0 + 0.2 + i * 0.15, 0.3));
      // 위 글: 다음 브리핑(노란 점) 먼저, 그다음 쉬는 날 묶음마다 「주말」 · 「휴장」 — 브리핑 글과 겹치면 그 오른쪽으로 민다
      const sat = !pm && wd0 === 6, bm = window.MOTION_NEXT ? window.MOTION_NEXT.minutes : pm ? 32 * 60 : sat ? 13 * 60 : (window.BRIEF_PM_HOUR || 20) * 60;   // MOTION_NEXT = 휴장 건너뛰기를 반영한 다음 회차(animate-card.mjs · 2026-12-20)
      nb(bm, '#ffc400', s0 + 0.7);
      const BL = lab2(sat ? (EN ? `${hhmm(bm)} week in review` : '13:00 한 주 결산') : `${hhmm(bm)} ${W9.next}`, xb(bm) + 14, 'l', Y - 36, '#ffc400', '700'); show(BL, s0 + 0.8, 0.3);
      const runs = []; for (let k = 0; k < ahead; k++) { const d = (wd0 + k) % 7, kind = d === 0 || d === 6 ? 'wk' : 'hol', m0 = k ? k * 1440 : b0, m1 = (k + 1) * 1440; const r = runs.at(-1); if (r && r.kind === kind) r.m1 = m1; else runs.push({ kind, m0, m1 }); }
      runs.forEach(r => {
        const e = lab2(r.kind === 'wk' ? (EN ? 'Weekend' : '주말') : (EN ? 'Closed' : '휴장'), (xb(r.m0) + xb(r.m1)) / 2, 'c', Y - 36, '#cecbc4', '700');
        const pe = R(e), pb = R(BL); if (pe.left < pb.right + 24 && pb.left < pe.right + 24) { const lo = R(BL).right + 24, hi = xb(r.m1), w = R(e).width; e.style.left = `${hi - lo > w + 24 ? (lo + hi - w) / 2 : lo}px`; }   // 브리핑 글과 붙으면 「한 주 결산 주말」로 읽힌다 — 남은 칸 가운데로
        show(e, s0 + 0.5, 0.3);
      });
      rows.forEach((r, i) => {
        fadeUp(r.it, A + i * G, 0.45, 14);
        const m = when(tmOf(r)); if (m == null) return;
        if (m >= b0 && m <= b1) nb(m, '#f6f4f0', A + i * G + 0.12); else if (m > b1) later2.push((r.tm.textContent.match(/\d{1,2}\/\d{1,2}/) || [''])[0]);
      });
      if (later2.length) show(lab2(`${[...new Set(later2.filter(Boolean))].join(' · ')} →`, X1, 'r', Y + H + 40, '#ffc400', '700'), A + 0.6, 0.3);
      window.SCHED9 = { ...note, closed: runs.map(r => r.kind).join('+'), open: b1 };
      return s0 + 0.3;
    }
    if (band) {
      show(mk({ left: `${X0}px`, top: `${Y}px`, width: `${X1 - X0}px`, height: `${H}px`, borderRadius: '6px', background: 'rgba(246,244,240,0.14)', transformOrigin: 'left center' }), s0, 0.45, 'grow');
      const seg = (m0, m1, bg, rad, s, d = 0.5, how = 'grow') => { m0 = Math.max(a0, m0); m1 = Math.min(a1, m1); if (m1 > m0) show(mk({ left: `${x(m0)}px`, top: `${Y}px`, width: `${x(m1) - x(m0)}px`, height: `${H}px`, background: bg, borderRadius: rad, transformOrigin: 'left center' }), s, d, how); };
      if (pre && pm) seg(p0, o0, 'rgba(255,196,0,0.28)', '6px 0 0 6px', s0 + 0.3);
      seg(o0, o1, '#ffc400', pm ? '0' : '6px', s0 + 0.45, Math.max(0.5, A + Math.min(3, n - 1) * G - (s0 + 0.45)), 'sweep');   // 정규장 칠은 일정 줄과 함께 고르게 차오른다(4번째 줄에서 다 참) — 컨셉 컷 1(두 건째)에서 55%쯤
      const lab = (m, txt, al, s) => { const e = mk({ top: `${Y + H + 10}px`, fontSize: '22px', color: '#92908a' }, txt); const w = R(e).width; e.style.left = `${al === 'l' ? x(m) : al === 'r' ? x(m) - w : x(m) - w / 2}px`; e._s = s; return e; };
      const L0 = lab(a0, hhmm(a0), 'l', s0 + 0.2), L1 = lab(o0, `${hhmm(o0)} ${W9.open}`, 'c', s0 + 0.55), L2 = lab(o1, `${hhmm(o1)} ${W9.close}`, 'c', s0 + 0.85);
      let L3 = lab(a1, `${hhmm(a1)} ${W9.next}`, 'r', s0 + 0.35);
      if (R(L2).right + 8 > R(L3).left) { L3.remove(); L3 = lab(a1, hhmm(a1), 'r', s0 + 0.35); }   // 「08:00 다음 브리핑」이 「06:00 마감」과 포개지면 시각만(저녁)
      const labs = [L1, L2, L3]; if (R(L0).right + 8 > R(L1).left) L0.remove(); else labs.push(L0);   // 축 시작이 개장과 포개지면 뺀다(아침 08:00 · 09:00 개장)
      labs.forEach(e => show(e, e._s, 0.3));
      const top = (m0, m1, txt, col, s) => { m0 = Math.max(a0, m0); m1 = Math.min(a1, m1); const e = mk({ top: `${Y - 36}px`, fontSize: '22px', fontWeight: '700', color: col }, txt); e.style.left = `${(x(m0) + x(m1)) / 2 - R(e).width / 2}px`; show(e, s, 0.3); };
      if (pre && pm) top(p0, o0, W9.pre, '#c9a93a', s0 + 0.5);
      top(o0, o1, W9.reg, '#ffc400', s0 + 0.7);
    }
    rows.forEach((r, i) => {
      const at = A + i * G, m = when(tmOf(r));
      fadeUp(r.it, at, 0.45, 14);
      const inside = m != null && m >= a0 && m <= a1;
      note.rows.push({ i: i + 1, at: +at.toFixed(3), m, inside });
      if (m != null && m > a1) { later.push({ at, d: (r.tm.textContent.match(/\d{1,2}\/\d{1,2}/) || [''])[0] }); return; }
      if (!inside || !reg) return;
      if (band && !dots.has(m)) {   // 같은 시각(22:30 둘)은 점 하나
        dots.add(m);
        const dot = mk({ left: `${x(m) - 9}px`, top: `${Y + H / 2 - 9}px`, width: '18px', height: '18px', borderRadius: '50%', boxSizing: 'border-box', zIndex: '21', background: r.hot ? '#ffc400' : '#090a0c', border: `3px solid ${r.hot ? '#090a0c' : '#f6f4f0'}` });
        const k = span(at + 0.12, 0.3);
        // 제자리에서 톡 — 위에서 떨어뜨리면 띠 위 「프리마켓」 라벨을 지나간다(12-08 겹침 검사 2화면)
        T.push(t => { const p = k(t), f = fin(t); if (p <= 0 || f <= 0) { dot.style.display = 'none'; return; } dot.style.display = ''; dot.style.opacity = (out(Math.min(1, p * 3)) * f).toFixed(3); dot.style.scale = (0.3 + 0.7 * pop(p)).toFixed(4); dot.style.translate = `0 ${((1 - f) * 8).toFixed(2)}px`; });
      }
      const open = m >= o0 && m < o1, tag = mk({ fontSize: '21px', fontWeight: '700', padding: '2px 10px', borderRadius: '12px', color: open ? '#090a0c' : '#cecbc4', background: open ? '#ffc400' : 'rgba(246,244,240,0.10)', transformOrigin: 'left center' }, open ? W9.live : m < o0 ? W9.before : W9.after);
      // 꼬리표는 제목 끝 오른쪽 16px — 자리가 모자라면 설명 끝으로, 거기도 모자라면 뺀다
      const spot = el => { const rg = document.createRange(); rg.selectNodeContents(el); return [...rg.getClientRects()].at(-1); };
      const tw = R(tag).width; let q = spot(r.hd); if (q.right + 16 + tw > lr.right) q = r.bd ? spot(r.bd) : null;
      if (!q || q.right + 16 + tw > lr.right) { tag.remove(); return; }
      tag.style.left = `${q.right + 16}px`; tag.style.top = `${q.top + (q.height - R(tag).height) / 2}px`;
      show(tag, at + 0.3, 0.3, 'pop');
    });
    if (band && later.length) {   // 다음 브리핑 뒤(미리 보기) 일정 날짜를 띠 오른쪽 아래에
      const e = mk({ top: `${Y + H + 40}px`, fontSize: '22px', fontWeight: '700', color: '#ffc400' }, `${[...new Set(later.map(l => l.d).filter(Boolean))].join(' · ')} →`);
      e.style.left = `${X1 - R(e).width}px`; show(e, later[0].at + 0.3, 0.3);
    }
    window.SCHED9 = note;
    return s0 + 0.3;
  };

  // 8장 앞 판(12-08 · 읽기 선) — 사용자 「모션그래픽과 컨셉이 맞지 않는거 같음」으로 쓰지 않는다. 비교용으로 남김.
  // 8장 주요 소식(12-08 · 제가 정한 안): 왼쪽 여백의 노란 읽기 선이 위에서 아래로 내려가며 기사를 한 건씩 켠다.
  // 선 머리가 번호에 닿는 순간 번호 톡 → 제목이 읽는 방향(왼쪽 → 오른쪽)으로 드러남 → 설명이 따라옴 → 아래 구분선이 그어짐.
  // 머리는 번호에서 잠깐 머물렀다가 다음 번호로 간다. 내려가는 시간은 기사 높이에 비례 — 간격이 저절로 다르다.
  // 다 읽은 뒤 선이 걷혀 5초에 끝(사용자 「5초 이하는 5초로 맞추고」 12-08).
  const newsRead = (list, s0) => {
    const items = [...list.children].filter(it => it.children.length === 2);
    if (!items.length) return s0;
    const Z = 4.55, ZD = 0.45, LAST = 0.85;            // 선 걷힘 4.55~5.0초 · 마지막 기사가 다 켜지는 데 0.85초
    const marks = items.map(it => it.children[0].firstElementChild || it.children[0]);
    const ys = marks.map(m => { const r = m.getBoundingClientRect(); return r.top + r.height / 2; });
    const x0 = Math.round(marks[0].getBoundingClientRect().left) - 24;   // 번호 왼쪽 24px — 여백 안
    const a0 = s0 + 0.15, TT = Math.max(0.5, Z - LAST - a0);
    const dist = ys.slice(1).map((y, i) => y - ys[i]), sum = dist.reduce((a, b) => a + b, 0) || 1;
    const at = [a0]; dist.forEach(d => at.push(at[at.length - 1] + TT * d / sum));
    const line = document.createElement('div'), head = document.createElement('div');
    Object.assign(line.style, { position: 'absolute', left: `${x0 - 1.5}px`, top: `${ys[0]}px`, width: '3px', height: '0px', background: '#ffc400', borderRadius: '2px', boxShadow: '0 0 12px rgba(255,196,0,0.55)', zIndex: 3, pointerEvents: 'none', display: 'none' });
    Object.assign(head.style, { position: 'absolute', left: `${x0 - 7}px`, top: `${ys[0] - 7}px`, width: '14px', height: '14px', borderRadius: '50%', background: '#ffc400', boxShadow: '0 0 16px rgba(255,196,0,0.85)', zIndex: 3, pointerEvents: 'none', display: 'none' });
    document.body.append(line, head);
    const DW = 0.35;                                     // 번호에서 머무는 비율(구간 시간의 35%)
    const headY = t => {
      if (t <= at[0]) return ys[0];
      for (let i = 0; i < at.length - 1; i++) {
        if (t < at[i + 1]) { const p = cl((t - at[i]) / (at[i + 1] - at[i])); return ys[i] + (ys[i + 1] - ys[i]) * inout(cl((p - DW) / (1 - DW))); }
      }
      return ys[ys.length - 1];
    };
    const kIn = span(a0 - 0.25, 0.25), kZ = span(Z, ZD);
    T.push(t => {
      const pi = kIn(t), q = kZ(t);
      if (pi <= 0 || q >= 1) { line.style.display = 'none'; head.style.display = 'none'; return; }
      const y = headY(t), op = (out(pi) * (1 - out(q))).toFixed(3);
      line.style.display = head.style.display = '';
      line.style.height = `${Math.max(0, y - ys[0]).toFixed(1)}px`; line.style.opacity = op;
      head.style.top = `${(y - 7).toFixed(1)}px`; head.style.opacity = op;
    });
    items.forEach((it, i) => {
      const a = at[i], [nc, tx] = it.children, hd = tx.children[0], bd = tx.children[1];
      { const m = marks[i], k = span(a - 0.04, 0.45); T.push(t => { const p = k(t); if (p >= 1) { m.style.display = m.style.opacity = m.style.scale = ''; return; } m.style.display = 'inline-block'; m.style.opacity = cl(p * 3); m.style.scale = (0.55 + 0.45 * pop(p)).toFixed(4); }); }   // 번호 톡(글자 칸은 inline 이라 그동안만 inline-block)
      if (hd) {   // 제목: 줄마다 실제 글자 길이만큼, 첫 줄 → 둘째 줄 순서로 같은 속도로 드러남(12-08 — 상자 폭 전체로 걷으니 둘째 줄이 먼저 보였다)
        const hr = hd.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(hd);
        const ln = [];
        for (const r of rg.getClientRects()) { if (r.width < 1) continue; const L = ln.find(l => Math.abs(l.top - r.top) < 4); if (L) L.right = Math.max(L.right, r.right); else ln.push({ top: r.top, bottom: r.bottom, right: r.right }); }
        ln.sort((p, q) => p.top - q.top);
        const ws = ln.map(l => l.right - hr.left + 4), tot = ws.reduce((x, y) => x + y, 0) || 1, d = Math.min(0.75, Math.max(0.35, tot / 1300));
        const k = span(a + 0.02, d);
        T.push(t => {
          const p = k(t); if (p >= 1 || !ln.length) { hd.style.clipPath = ''; return; }
          let left = inout(p) * tot; const pts = [];
          ln.forEach((l, j) => {
            const w = Math.max(0, Math.min(ws[j], left)); left -= ws[j];
            const y0 = j === 0 ? -8 : l.top - hr.top, y1 = j === ln.length - 1 ? hr.height + 8 : ln[j + 1].top - hr.top;
            pts.push(`${w.toFixed(1)}px ${y0.toFixed(1)}px`, `${w.toFixed(1)}px ${y1.toFixed(1)}px`);
          });
          hd.style.clipPath = `polygon(0px -8px, ${pts.join(', ')}, 0px ${(hr.height + 8).toFixed(1)}px)`;
        });
      }
      if (bd) fadeUp(bd, a + 0.3, 0.45, 8);
      if (parseFloat(getComputedStyle(it).borderBottomWidth) > 0) {   // 구분선: 왼쪽부터 그어짐 → 다 그어지면 원래 선으로
        const r = it.getBoundingClientRect(), rule = document.createElement('div');
        Object.assign(rule.style, { position: 'absolute', left: `${r.left}px`, top: `${r.bottom - 1}px`, width: `${r.width}px`, height: '1px', background: getComputedStyle(it).borderBottomColor, transformOrigin: 'left center', zIndex: 2, pointerEvents: 'none', display: 'none' });
        document.body.append(rule);
        const k = span(a + 0.35, 0.5), oc = it.style.borderBottomColor;   // 원래 인라인 색을 보관(지우면 글자색으로 바뀐다 — 6장과 같은 함정)
        T.push(t => { const p = k(t); if (p >= 1) { it.style.borderBottomColor = oc; rule.style.display = 'none'; return; } it.style.borderBottomColor = 'transparent'; rule.style.display = p > 0 ? '' : 'none'; rule.style.scale = `${out(p).toFixed(4)} 1`; });
      }
    });
    return s0 + 0.2;
  };

  // ── 10장 마무리: 컨셉 「가」 하루 두 번 시계(12-08 사용자 「가 먼저 보여줘봐」 · 합격선 = 10장_12-08/컨셉후보/A_*_2.png) ──
  // 위 빈 자리(0~361px)에 24시간 원. 지금 회차 자리 → 다음 브리핑 자리까지 노란 호가 차오르며 가운데 시간이 0부터 세어 오르고,
  // 닿는 순간 다음 점이 노랗게 차며 톡 · 「다음 브리핑」 줄에 밑줄이 그어진다. 끝 장면은 컨셉 그림처럼 시계를 남긴다(--keep-end).
  // 시각은 「다음 브리핑」 줄에서 읽는다: 「오늘 (밤) N시」 = 아침 회차(08:00 출발) · 「내일 (아침) N시」 = 저녁 회차(20:00 출발 — 아래 BRIEF_PM_HOUR). 못 읽으면 앞 판 그대로.
  // 손가락 누름은 뺐다(컨셉 그림에 없음 — 제가 정한 것). window.CARD10_OLD 가 있으면 앞 판(한 줄씩 + 손가락).
  const clock10 = () => {
    const main = document.querySelector('[data-main]'); if (!main) return null;
    // 영어판(2026-12-09): 「Next brief — 8 PM KST, …」 = 아침 회차 · 「8 AM KST」 = 저녁 회차. 글자도 영어로(카드에 한글이 없으면 영어 카드)
    const EN = !/[가-힣]/.test(document.body.textContent);
    const ks = [...main.children], nl = ks.find(e => /다음 브리핑|Next brief/.test(e.textContent)); if (!nl) return null;
    let pm, hN;
    const OFF = +document.documentElement.dataset.ny || 0;   // 영어판 뉴욕 시각(2026-12-23~) 시차(시간). 뉴욕 아침 회차(한국 저녁판)의 다음은 PM, 저녁 회차의 다음은 AM
    if (EN) { const q = nl.textContent.match(OFF ? /(\d{1,2})\s*(AM|PM)\s*ET/i : /(\d{1,2})\s*(AM|PM)\s*KST/i); if (!q) return null; pm = OFF ? /pm/i.test(q[2]) : /am/i.test(q[2]); hN = (+q[1] % 12) + (/pm/i.test(q[2]) ? 12 : 0); }
    else {
      const m = nl.textContent.match(/(오늘|내일)\s*(아침|밤|저녁|오후|오전)?\s*(\d{1,2})시/); if (!m) return null;
      pm = m[1] === '내일'; hN = +m[3]; if (/밤|저녁|오후/.test(m[2] || '') && hN < 12) hN += 12;
    }
    // 저녁 회차 출발 시각: 12-08 사용자 「저녁판을 19시 예약 … 12시간마다」 → 카드 표기는 지금 규칙(예약 + 1시간 · 아침 07:00 예약 = 「아침 8시」)대로 20시.
    // 옛 예약(20:00 예약 · 「밤 9시」)으로 볼 때는 window.BRIEF_PM_HOUR = 21
    let now = pm ? (window.BRIEF_PM_HOUR || 20) : 8, next = hN + (pm ? 24 : 0);
    // 휴장으로 다음 회차를 건너뛰는 날(2026-12-20): 문구에서 짐작하지 않고 animate-card.mjs 가 넘긴 값 — 24시간이 넘으면(금 아침 → 토 오후 1시) 시계를 그리지 않고 앞 판
    if (OFF) { now = pm ? now - OFF : 32 - OFF; next = hN + (pm ? 0 : 24); }
    if (window.MOTION_NEXT) { now = window.MOTION_NEXT.fromHour - OFF; next = window.MOTION_NEXT.minutes / 60 - OFF; if (now < 0) { now += 24; next += 24; } }
    const U = h => (EN ? `${h}h` : `${h}시간`), hrs = next - now; if (!(hrs > 0 && hrs < 24)) return null;
    const FF = getComputedStyle(main).fontFamily, NS = 'http://www.w3.org/2000/svg';
    const mk = (css, inner, g) => { const e = document.createElement('div'); Object.assign(e.style, { position: 'absolute', zIndex: '20', fontFamily: FF, whiteSpace: 'nowrap', boxSizing: 'border-box' }, css); if (inner != null) e.textContent = inner; e.dataset.c10 = g || '1'; document.body.append(e); return e; };
    // 2026-12-21 사용자 〔아래 공간을 너무 비웠다〕 → 「그려준 대로 고쳐」: 시계(위 끝 = CY − 111, 「지금 20:00」 글자)부터 마무리 칸 마지막 줄까지를
    // 머리 아래(0) ~ 바닥 줄 위(1230) 가운데로 — 본문을 D 만큼 내리고(위 여백을 2D 늘림 · 칸이 가운데 정렬이라 D 만큼 내려감) 시계도 D 만큼 내린다
    const lastB = Math.max(...ks.map(e => e.getBoundingClientRect().bottom));
    const D = Math.max(0, Math.round((main.getBoundingClientRect().bottom + 10 - (205 - 111) - lastB) / 2));   // 본문 칸 바닥 + 10(1350 판 1230 · 늘린 판 1296)
    if (D) main.style.paddingTop = `${parseFloat(getComputedStyle(main).paddingTop) + 2 * D}px`;
    const CX = 540, CY = 205 + D, RR = 105; window._ring = { CX, CY, RR };
    const ang = h => (h % 24) / 24 * 2 * Math.PI, P = (h, r) => [CX + r * Math.sin(ang(h)), CY - r * Math.cos(ang(h))];
    const sv = document.createElementNS(NS, 'svg'); sv.setAttribute('width', '1080'); sv.setAttribute('height', String(420 + D));
    Object.assign(sv.style, { position: 'absolute', left: '0', top: '0', overflow: 'visible', zIndex: '19' }); sv.dataset.c10 = 'svg';
    const el = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); sv.append(e); return e; };
    const ringG = [el('circle', { cx: CX, cy: CY, r: RR, fill: 'none', stroke: 'rgba(246,244,240,0.14)', 'stroke-width': 12 })];
    for (let h = 0; h < 24; h++) { const [a, c] = P(h, RR - 14), [d, e] = P(h, RR - (h % 6 ? 20 : 26)); ringG.push(el('line', { x1: a, y1: c, x2: d, y2: e, stroke: `rgba(246,244,240,${h % 6 ? 0.18 : 0.4})`, 'stroke-width': 2 })); }
    const [x0, y0] = P(now, RR), [x1, y1] = P(next, RR);
    const arc = el('path', { d: `M ${x0} ${y0} A ${RR} ${RR} 0 ${hrs / 24 > 0.5 ? 1 : 0} 1 ${x1} ${y1}`, fill: 'none', stroke: '#ffc400', 'stroke-width': 12, 'stroke-linecap': 'round', pathLength: 1 });
    const dot = (h, stroke) => { const [x, y] = P(h, RR); const c = el('circle', { cx: x, cy: y, r: 11, fill: '#090a0c', stroke, 'stroke-width': 4 }); c.style.transformBox = 'fill-box'; c.style.transformOrigin = 'center'; return c; };
    const dNow = dot(now, '#f6f4f0'), dNext = dot(next, '#ffc400');
    document.body.append(sv);
    const hh = h => OFF ? `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}` : String(h % 24).padStart(2, '0') + ':00';
    const logoTop = (ks.find(e => e !== nl) || main).getBoundingClientRect().top;   // 로고(마무리 칸 첫 줄) 윗변 — 시계 글자는 이보다 위에
    const lab = (h, s, col) => { const e = mk({ fontSize: '22px', fontWeight: '700', color: col }, s), r = e.getBoundingClientRect();   // 글자 상자의 가장 가까운 점이 고리 바깥(RR+20) 밖에 오도록 반지름을 늘려 가며 놓는다(컨셉 그림과 같은 규칙)
      for (let rr = RR + 24; rr < RR + 200; rr += 2) { const [x, y] = P(h, rr), L = x - r.width / 2, T0 = y - r.height / 2, dx = Math.max(L - CX, 0, CX - L - r.width), dy = Math.max(T0 - CY, 0, CY - T0 - r.height); if (Math.hypot(dx, dy) >= RR + 20) { e.style.left = `${L}px`; e.style.top = `${T0}px`; break; } }
      // 고리 아래쪽 시각(토요일 아침판 「다음 13:00」 · 2026-12-19)은 글자가 로고에 닿는다 — 로고 위 10px 까지만 내리고, 고리에서 떨어질 때까지 옆으로 민다
      const B = logoTop - 10, T1 = B - r.height;
      if (parseFloat(e.style.top) > T1) { const dir = P(h, RR)[0] < CX ? -1 : 1;
        for (let L = P(h, RR)[0] - r.width / 2, k = 0; k < 600; k++, L += dir * 2) { const dx = Math.max(L - CX, 0, CX - L - r.width), dy = Math.max(T1 - CY, 0, CY - T1 - r.height); if (Math.hypot(dx, dy) >= RR + 20) { e.style.left = `${L}px`; e.style.top = `${T1}px`; break; } } }
      return e; };
    // 아이콘은 시각으로 고른다(06~18시 해 · 그 밖 달) — 아침 08 · 저녁 20 은 예전과 같고, 토요일 아침판 「다음 13:00」은 해(2026-12-19)
    const ico = h => (h % 24 >= 6 && h % 24 < 18 ? '☀️' : '🌙');
    const lNow = lab(now, `${ico(now)} ${EN ? 'Now' : '지금'} ${hh(now)}`, '#cecbc4'), lNext = lab(next, `${ico(next)} ${EN ? 'Next' : '다음'} ${hh(next)}`, '#ffc400');
    const num = mk({ fontSize: '44px', fontWeight: '900', color: '#ffc400', lineHeight: '1', textAlign: 'center' }, U(hrs));
    let r = num.getBoundingClientRect(); num.style.width = `${Math.ceil(r.width) + 2}px`; num.style.left = `${CX - (Math.ceil(r.width) + 2) / 2}px`; num.style.top = `${CY - 34}px`;
    const sub = mk({ fontSize: '22px', color: '#cecbc4', lineHeight: '1' }, EN ? 'until next brief' : '뒤 다음 브리핑'); r = sub.getBoundingClientRect(); sub.style.left = `${CX - r.width / 2}px`; sub.style.top = `${CY + 18}px`;
    const q = document.createRange(); q.selectNodeContents(nl); const tr = q.getBoundingClientRect();
    const ul = mk({ left: `${tr.left}px`, top: `${tr.bottom + 4}px`, width: `${tr.width}px`, height: '4px', background: '#ffc400', borderRadius: '2px' }, null, 'line');
    // 시간표(초) — 늘리기 전 값. 뽑을 때 --end 4.5 --fit 으로 같은 비율로 맞춰진다
    const A0 = 1.0, AD = 2.0, A1 = A0 + AD;   // 호가 차오르는 구간 — 닿는 시각 A1
    const [logo, intro, ...after] = ks.filter(e => e !== nl);   // 로고 · 소개 문구는 시계와 함께, 나머지(팔로우 안내 · 계정 · 면책)는 닿은 뒤 차례로
    if (logo) fadeUp(logo, 0.15); if (intro) words(intro, 0.35);
    ringG.forEach(e => fade(e, 0.3, 0.5));
    popIn(dNow, 0.5, 0.45); fadeUp(lNow, 0.55, 0.4, 10);
    popIn(dNext, 0.7, 0.45); fadeUp(lNext, 0.75, 0.4, 10);
    const ka = span(A0, AD), kp = span(A1, 0.4);
    T.push(t => { const p = ka(t), v = inout(p); arc.style.opacity = p > 0 ? '' : '0';
      if (p >= 1) arc.removeAttribute('stroke-dasharray'); else arc.setAttribute('stroke-dasharray', `${v.toFixed(4)} 2`);
      num.textContent = U(p >= 1 ? hrs : Math.round(hrs * v)); num.style.opacity = p >= 1 ? '' : cl((t - A0) / 0.15);
      dNext.setAttribute('fill', t >= A1 ? '#ffc400' : '#090a0c');
      const w = kp(t); if (w > 0) dNext.style.scale = w >= 1 ? '' : (1 + 0.55 * Math.sin(Math.PI * w)).toFixed(4); });   // 닿는 순간 다음 점이 한 번 커졌다 돌아옴(중심 고정)
    fade(sub, A0 + 0.1, 0.4);
    fadeUp(nl, 1.55, 0.5);
    grow(ul, A1 + 0.05, 0.5, 'left center');
    after.forEach((e, i) => fadeUp(e, A1 + 0.3 + i * 0.22));
    ks.forEach(e => own.add(e));
    window.CARD10 = { pm, now, next, hrs, arrive: A1 };
    return A1 + 0.9;   // 바닥 줄(쪽 번호)은 이 뒤에
  };
  if (PAGE === 10 && !window.CARD10_OLD) { const c = clock10(); if (c != null) cur = c; }

  // ── 1장 표지: 언제부터 언제까지 다룬 내용인지(12-08 사용자 「다로 넣어」 · 합격선 = 1장_범위표기_12-08/C_*.png) ──
  // 오른쪽 위 날짜 줄 「2026.12.07(월) 아침」 → 「12/6(일) 20:00 → 12/7(월) 08:00」(같은 날이면 끝 시각만), 그 아래 작은 24시간 시계(10장 짝).
  // 시각 규칙은 10장 확정판과 같다: 아침 회차 = 전날 20:00 → 08:00 · 저녁 회차 = 08:00 → 20:00(BRIEF_PM_HOUR).
  // 움직임(제가 정한 것): 시계 원이 나오고 → 날짜 줄 앞 시각 → 화살표 → 노란 호가 지난 자리에서 지금 자리로 차오르며 가운데 0→12시간 → 닿으면 지금 점이 노랗게 톡 + 끝 시각.
  // 끝 장면은 시계 · 범위를 남긴다(--keep-end). window.CARD1_OLD 가 있으면 앞 판(날짜 줄 그대로).
  const range1 = () => {
    // 영어판(2026-12-09): 날짜 줄 「Tue, Dec 8, 2026 · Morning」 → 「Mon, Dec 7 20:00 → Tue, Dec 8 08:00」(영어 카드 날짜 표기 그대로) · 시계 가운데 「Last 12h」
    const RK = /^(\d{4})\.(\d{2})\.(\d{2})\((.)\) (아침|저녁)$/, RE = /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat), (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2}), (\d{4})\s*·\s*(Morning|Evening)$/;
    const dateEl = [...document.querySelectorAll('div')].find(e => !e.children.length && (RK.test(e.textContent.trim()) || RE.test(e.textContent.trim())));
    if (!dateEl) return;
    const tx = dateEl.textContent.trim(), m = tx.match(RK), e = !m && tx.match(RE), EN = !m, MON = 'JanFebMarAprMayJunJulAugSepOctNovDec';
    const pm = m ? m[5] === '저녁' : e[5] === 'Evening';
    const D = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(+e[4], MON.indexOf(e[2]) / 3, +e[3]), W = '일월화수목금토', WE = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const md = d => (EN ? `${WE[d.getDay()]}, ${MON.substr(d.getMonth() * 3, 3)} ${d.getDate()}` : `${d.getMonth() + 1}/${d.getDate()}(${W[d.getDay()]})`), U = h => (EN ? `${h}h` : `${h}시간`);
    const prev = new Date(D); if (!pm) prev.setDate(prev.getDate() - 1);
    // 영어판 뉴욕 시각(2026-12-23~): 날짜 줄이 이미 뉴욕 날짜 · 회차라 아침 = 6시(여름 7시) · 저녁 = 18시(여름 19시)로만 바꾼다
    const OFF = +document.documentElement.dataset.ny || 0, KP = window.BRIEF_PM_HOUR || 20, PMH = OFF ? 32 - OFF : KP, AMH = OFF ? KP - OFF : 8;
    const h0 = pm ? AMH : PMH, h1 = pm ? PMH : AMH, hrs = (h1 - h0 + 24) % 24, hh = h => OFF ? `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}` : String(h).padStart(2, '0') + ':00', sp = OFF ? ', ' : ' ';
    const same = prev.getDate() === D.getDate(), s0 = `${md(prev)}${sp}${hh(h0)}`, s1 = same ? hh(h1) : `${md(D)}${sp}${hh(h1)}`;
    // 날짜 줄: 글 상자 오른쪽 끝을 고정하고 세 조각(앞 · 화살표 · 끝)으로 바꾼다 — 조각은 처음부터 자리를 차지해 줄이 흔들리지 않는다
    const dr0 = dateEl.getBoundingClientRect(), FF = getComputedStyle(dateEl).fontFamily;
    dateEl.textContent = ''; dateEl.dataset.c1 = 'date';
    Object.assign(dateEl.style, { fontWeight: '700', color: '#cecbc4', whiteSpace: 'nowrap' });
    const part = (s, col) => { const e = document.createElement('span'); e.textContent = s; if (col) e.style.color = col; dateEl.append(e); return e; };   // inline-block 이면 앞뒤 빈칸이 먹힌다(12-08 — 「20:00→12/7」로 붙었다)
    const pA = part(s0); dateEl.append(' '); const pArr = part('→', '#ffc400'); dateEl.append(' '); const pB = part(s1);
    const dr = dateEl.getBoundingClientRect(); if (Math.abs(dr.right - dr0.right) > 1) dateEl.style.marginLeft = 'auto';
    // 작은 시계
    const NS = 'http://www.w3.org/2000/svg', CX = 948, CY = Math.round(dr0.bottom + 92), RR = 52; window._ring1 = { CX, CY, RR };
    const ang = h => (h % 24) / 24 * 2 * Math.PI, P = (h, r) => [CX + r * Math.sin(ang(h)), CY - r * Math.cos(ang(h))];
    const sv = document.createElementNS(NS, 'svg'); sv.setAttribute('width', '1080'); sv.setAttribute('height', '400');
    Object.assign(sv.style, { position: 'absolute', left: '0', top: '0', overflow: 'visible', zIndex: '19' }); sv.dataset.c1 = 'svg';
    const el = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); sv.append(e); return e; };
    const ringG = [el('circle', { cx: CX, cy: CY, r: RR + 22, fill: 'rgba(9,10,12,0.62)' }), el('circle', { cx: CX, cy: CY, r: RR, fill: 'none', stroke: 'rgba(246,244,240,0.18)', 'stroke-width': 7 })];
    for (let h = 0; h < 24; h += 6) { const [a, c] = P(h, RR - 9), [d, e] = P(h, RR - 15); ringG.push(el('line', { x1: a, y1: c, x2: d, y2: e, stroke: 'rgba(246,244,240,0.45)', 'stroke-width': 2 })); }
    const [x0, y0] = P(h0, RR), [x1, y1] = P(h0 + hrs, RR);
    const arc = el('path', { d: `M ${x0} ${y0} A ${RR} ${RR} 0 ${hrs / 24 > 0.5 ? 1 : 0} 1 ${x1} ${y1}`, fill: 'none', stroke: '#ffc400', 'stroke-width': 7, 'stroke-linecap': 'round', pathLength: 1 });
    const dot = (x, y, fill, stroke) => { const c = el('circle', { cx: x, cy: y, r: 7, fill, stroke, 'stroke-width': 3 }); c.style.transformBox = 'fill-box'; c.style.transformOrigin = 'center'; return c; };
    const d0 = dot(x0, y0, '#090a0c', '#f6f4f0'), d1 = dot(x1, y1, '#090a0c', '#ffc400');
    document.body.append(sv);
    const num = document.createElement('div'); num.dataset.c1 = 'num';
    Object.assign(num.style, { position: 'absolute', zIndex: '20', fontFamily: FF, fontSize: '18px', fontWeight: '800', color: '#ffc400', lineHeight: '1.15', textAlign: 'center', whiteSpace: 'nowrap' });
    num.innerHTML = `${EN ? 'Last' : '지난'}<br><span>${U(hrs)}</span>`; document.body.append(num);
    const nr = num.getBoundingClientRect(); num.style.width = `${Math.ceil(nr.width) + 2}px`; num.style.left = `${CX - (Math.ceil(nr.width) + 2) / 2}px`; num.style.top = `${CY - nr.height / 2}px`;
    const numV = num.querySelector('span');
    // 시간표(초, 늘리기 전 — --end 4.5 --fit 으로 같은 비율로 맞춰진다). 표지 제목 · 줄들은 아래(0.45~)에서 그대로 움직인다
    const A0 = 0.95, AD = 1.15, A1 = A0 + AD;
    ringG.forEach(e => fade(e, 0.35, 0.45));
    popIn(d0, 0.55, 0.4); fade(pA, 0.55, 0.35);
    fade(pArr, A0 - 0.1, 0.3);
    const ka = span(A0, AD), kp = span(A1, 0.4);
    T.push(t => { const p = ka(t), v = inout(p); arc.style.opacity = p > 0 ? '' : '0';
      if (p >= 1) arc.removeAttribute('stroke-dasharray'); else arc.setAttribute('stroke-dasharray', `${v.toFixed(4)} 2`);
      numV.textContent = U(p >= 1 ? hrs : Math.round(hrs * v)); num.style.opacity = p >= 1 ? '' : cl((t - A0) / 0.15);
      d1.setAttribute('fill', t >= A1 ? '#ffc400' : '#090a0c'); d1.style.opacity = t >= A0 ? '' : '0';
      const w = kp(t); if (w > 0) d1.style.scale = w >= 1 ? '' : (1 + 0.5 * Math.sin(Math.PI * w)).toFixed(4); });
    fade(pB, A1 - 0.05, 0.35);
    window.CARD1 = { pm, range: `${s0} → ${s1}`, hrs, arrive: A1 };
  };
  if (PAGE === 1 && !window.CARD1_OLD) range1();

  let titleEl = null;
  for (const el of kids) {
    if (own.has(el)) continue;
    const st = el.style;
    if (PAGE === 6 && el.children.length >= 2 && [...el.children].every(c => c.dataset && /^타일/.test(c.dataset.box || ''))) { cur = dataBoard(el, cur); continue; }
    const grp = !st.background && el.children.length >= 2 && [...el.children].every(isTile);
    if (isTile(el) || grp) {                                    // 10칸 판의 칸 · 칸 묶음(옆 두 칸)
      if (tcur === null) tcur = Math.max(cur, 0.7);
      for (const c of grp ? [...el.children] : [el]) tileCell(c, tcur);   // 칸 모두 같은 시각에 — 12-13 사용자 「2장에서 모든 수치가 동시에 보이도록」(그 전엔 0.2초씩 차례로, 11칸이면 마지막 칸이 2초 늦었다)
      cur = Math.max(cur, 3.6); continue;
    }
    if (st.zIndex !== '0' && el.getBoundingClientRect().height < 1000 && st.overflow === 'hidden' && el.firstElementChild && /url\(/.test(el.firstElementChild.style.background)) {   // 표지 사진 칸
      cover = true; fade(el, 0, 0.6);
      const ph = el.firstElementChild;
      T.push(t => { const p = cl(t / 6); ph.style.scale = p >= 1 ? '' : (1.08 - 0.08 * out(p)).toFixed(4); });
      cur = 0.45; continue;
    }
    if (st.zIndex === '0') {                                    // 배경 사진: 천천히 당겨진다
      const ph = el.firstElementChild; const D = 6;
      if (ph) T.push(t => { const p = cl(t / D); ph.style.scale = p >= 1 ? '' : (1.06 - 0.06 * out(p)).toFixed(4); });
      continue;
    }
    if (st.top === '52px' || st.bottom === '58px' || st.bottom === '30px') {   // 30px: 릴스용 늘린 판의 바닥 줄(2026-12-22)
      if (cover && st.bottom === '58px') { const go = [...el.querySelectorAll('div')].find(x => /넘겨|Swipe/i.test(x.textContent) && !x.children.length); if (go) nudge(go, 4.2); }
      continue;
    }   // 머리(로고·날짜) · 바닥(쪽수)은 처음부터 그대로
    if (el.tagName.toLowerCase() === 'svg') { cur = chart(el, cur) + 0.05; continue; }
    if (el.children.length === 1 && el.firstElementChild.tagName.toLowerCase() === 'svg' && el.firstElementChild.querySelector('polyline')) { cur = chart(el.firstElementChild, cur) + 0.05; continue; }   // 칸에 싸인 꺾은선(2026-12-07 카드)
    if (el.getBoundingClientRect().height <= 2) { grow(el, cur, 0.5, 'left center'); cur += 0.1; continue; }
    const cs = getComputedStyle(el), ch = [...el.children];
    if (ch.length >= 2 && ch.every(c => bigOf(c))) {             // 숫자 칸 여러 개(2장 · 3장 아래 · 6장): 칸마다 차례로
      if (cs.display === 'grid') {
        cur = Math.max(cur, 0.7);
        const tags = [];
        for (const c of ch) { const b = bigOf(c); numCell(c, cur, 1.0); tags.push(...[...(b.parentElement ? b.parentElement.children : [])].filter(x => x !== b && /[▲▼]/.test(x.textContent))); cur += 0.24; }
        const w0 = Math.max(cur + 1.1, 3.9);
        tags.forEach((x, i) => pulse(x, w0 + i * 0.08));
        cur = Math.max(cur, 3.6); continue;
      }
      const tg = [];
      for (const c of ch) { const b = bigOf(c); numCell(c, cur); tg.push(...[...(b.parentElement ? b.parentElement.children : [])].filter(x => x !== b && /[▲▼]/.test(x.textContent))); cur += 0.14; }
      tg.forEach((x, i) => pulse(x, cur + 1.1 + i * 0.08));
      continue;
    }
    if (cs.display === 'grid' && cs.gridTemplateColumns.split(' ').length === 3 && ch.length % 3 === 0) {   // 막대 줄(4장 업종 · 5장 거래대금)
      const n = ch.length / 3;
      if (PAGE === 5 && n <= 6 && el.parentElement && el.parentElement.dataset.main) { cur = turnover(el, [...el.parentElement.children].slice([...el.parentElement.children].indexOf(el) + 1), cur); continue; }
      if (n > 6) {   // 4장 업종: 한 줄씩 2.2초쯤 → 제목에 이름이 나온 업종 줄(최대 2개, 제목 순서)에 노란 띠를 차례로 → 끝나기 전에 지움(2026-12-08)
        const gap = Math.min(0.16, 1.7 / (n - 1)), rowsOf = [];
        for (let i = 0; i < ch.length; i += 3) { barRow(ch.slice(i, i + 3), cur); rowsOf.push(ch.slice(i, i + 3)); cur += gap; }
        const tt = titleEl ? titleEl.textContent : '';
        const hits = rowsOf.map((r, i) => ({ r, i, at: tt.indexOf(r[0].textContent.trim()) }))
          .filter(x => x.at >= 0 && x.r[0].textContent.trim()).sort((a, b) => a.at - b.at).slice(0, 2);
        const box = i => { const rs = rowsOf[i].map(c => c.getBoundingClientRect()); return { top: Math.min(...rs.map(x => x.top)), bot: Math.max(...rs.map(x => x.bottom)) }; };
        if (hits.length) {
          el.style.isolation = 'isolate'; if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
          const g = el.getBoundingClientRect(), A = Math.max(cur - gap + 0.95, 3.3), Z = 4.55;
          hits.forEach(({ r, i }, j) => {
            // 띠는 위아래 4px 더 — 단 옆 줄과의 가운데를 넘지 않는다(바로 붙은 두 줄이 같이 칠해질 때 띠가 겹치지 않게)
            const rs = r.map(c => c.getBoundingClientRect()), b0 = box(i);
            const top = Math.max(b0.top - 4, i > 0 ? (box(i - 1).bot + b0.top) / 2 : -1e9), bot = Math.min(b0.bot + 4, i < rowsOf.length - 1 ? (b0.bot + box(i + 1).top) / 2 : 1e9);
            const hl = document.createElement('div');   // 줄 뒤에 까는 띠(z-index -1: 글자 · 막대 밑)
            hl.style.cssText = `position:absolute; z-index:-1; left:${rs[0].left - g.left - 12}px; top:${top - g.top}px; width:${rs[2].right - rs[0].left + 24}px; height:${bot - top}px; background:rgba(245,190,40,0.22); border-radius:8px; transform-origin:left center; display:none;`;
            el.appendChild(hl);
            const s0 = A + j * 0.55, k = span(s0, 0.35), kz = span(Z, 0.3);
            T.push(t => { if (kz(t) >= 1) { hl.remove(); return; } const p = k(t); hl.style.display = p > 0 ? '' : 'none'; hl.style.scale = `${out(p).toFixed(4)} 1`; hl.style.opacity = (1 - kz(t)).toFixed(3); });
            pulse(r[2], s0 + 0.15, 0.4, 0.22, 'right center');   // 값이 한 번 커졌다 돌아옴(오른쪽 끝 고정)
          });
        }
        continue;
      }
      for (let i = 0; i < ch.length; i += 3) { barRow(ch.slice(i, i + 3), cur); cur += 0.16; }
      continue;
    }
    if (bigOf(el) && ch.length <= 4) { numCell(el, cur); cur += 0.15; continue; }   // 큰 숫자 칸 하나
    if (ch.length >= 2 && ch.every(c => getComputedStyle(c).display === 'flex' && c.children.length === 3 && c.children[1].getBoundingClientRect().width <= 4)) {   // 일정: 줄마다 점이 켜지고 글
      if (PAGE === 9) { cur = schedBand(el, cur); continue; }   // 12-08 장 열린 시간 위에(사용자가 고른 컨셉 「가」) — 아래 앞 판(노란 점 맥박)은 다른 장 일정용으로 남김
      const hot = [];
      for (const c of ch) { const [tm, rail, body] = c.children; fade(rail, cur, 0.3); [...rail.children].forEach(d => { popIn(d, cur + 0.05, 0.45); if (/#ffc400/i.test(d.getAttribute('style') || '')) hot.push([d, tm]); }); fadeUp(tm, cur + 0.05, 0.4, 10); fadeUp(body, cur + 0.12, 0.45, 16); cur += PAGE >= 5 ? 0.5 : 0.3; }
      // 다 나온 뒤 「노란 점 = 주목」 줄의 점과 시각이 차례로 한 번 커졌다 돌아옴(4장 값과 같은 말투, 12-08 시안)
      if (PAGE >= 5 && hot.length) {   // 점이 많아도 4.85초 안에 끝나게 간격을 줄인다(12/4 저녁은 노란 점 4개)
        const w0 = Math.min(Math.max(cur + 0.3, 3.3), 4.4), g = hot.length > 1 ? Math.min(0.4, (4.4 - w0) / (hot.length - 1)) : 0;
        hot.forEach(([d, tm], i) => { pulse(d, w0 + i * g, 0.4, 0.5, 'center'); pulse(tm, w0 + i * g + 0.05, 0.4, 0.22, 'right center'); });
      }
      continue;
    }
    if (!el.textContent.trim() && el.getBoundingClientRect().height <= 60 && ch.length >= 2 && ch.every(c => c.style.background)) {   // 비중 막대: 조각이 왼쪽부터 차례로
      ch.forEach(c => { grow(c, cur, 0.55, 'left center'); cur += 0.25; });
      continue;
    }
    if (cs.display === 'flex' && ch.length === 2 && (ch[0].tagName.toLowerCase() === 'svg' || ch[0].querySelector('svg')) && ch[0].getBoundingClientRect().width <= 60) {   // 아이콘 + 글 줄
      if (el.style.background) fade(el, cur, 0.4);
      popIn(ch[0], cur + 0.05, 0.5);
      if (cover && ch[1].children.length >= 2) { [...ch[1].children].forEach((x, i) => { fadeUp(x, cur + 0.12 + i * 0.15, 0.45, 16); if (i === 0) countPct(x, cur + 0.12); }); cur += 0.45; continue; }
      fadeUp(ch[1], cur + 0.12, 0.45, 16); cur += 0.25; continue;
    }
    if (/팔로우|Follow/.test(el.textContent) && el.textContent.length < 80) { popIn(el, cur, 0.5); finger(el, cur + (PAGE === 10 ? 1.4 : 0.6));   /* 10장: 글을 읽은 뒤 누르게 — 3.45초에 끝나던 것을 4.25초쯤으로(12-08) */ cur += 0.2; continue; }
    if (!ch.length && fz(el) >= 40 && el.textContent.trim()) { titleEl = el; if (cover) { words(el, cur, 0.07, 0.35, { count: true, wave: 3.5, base: getComputedStyle(el).color, acc: getComputedStyle(kids[kids.indexOf(el) - 1]).color }); cur += 1.0; } else { words(el, cur); cur += 0.2; } continue; }   // 장 제목: 낱말 하나씩
    if (PAGE === 7 && isItemList(el)) { cur = newsList(el, cur); continue; }
    if (PAGE === 8 && isItemList(el)) { cur = newsNumber(el, cur); continue; }   // 12-08 숫자 먼저(사용자가 고른 컨셉) — 알림판(newsNotif)은 퇴짜, 비교용으로 남김
    if (isItemList(el)) {
      for (const it of el.children) { fadeUp(it, cur, 0.55, 26); popIn(it.children[0], cur + 0.08, 0.5); cur += PAGE >= 5 ? 0.7 : 0.38; }   // 7·8장: 한 건씩 읽을 틈(12-08 — 0.38초 간격이면 2.6초에 끝나 3초 넘게 멈춰 있었다)
      continue;
    }
    const first = el.firstElementChild;
    if (first && first.style.width === '34px' && first.style.height === '2px') {   // 키커: 선이 그어지고 글자
      grow(first, cur, 0.4, 'left center'); fade(el.children[1], cur + 0.15, 0.35); cur += 0.12; continue;
    }
    const rows = [...el.children].filter(c => c.children.length === 3 && c.children[1].getBoundingClientRect().height <= 30);
    if (rows.length) {                                           // 막대 묶음
      for (const c of el.children) {
        if (rows.includes(c)) { barRow([...c.children], cur); cur += 0.18; }
        else if (c.getBoundingClientRect().height <= 2) { grow(c, cur, 0.5, 'left center'); cur += 0.1; }
        else { fadeUp(c, cur, 0.4, 10); cur += 0.12; }
      }
      continue;
    }
    if (st.bottom && el.children.length === 2 && el.children[0].getBoundingClientRect().height <= 2) {   // ※ 각주
      grow(el.children[0], cur, 0.5, 'left center'); fadeUp(el.children[1], cur + 0.1, 0.45, 10); cur += 0.15; continue;
    }
    fadeUp(el, cur); if (!el.dataset.withPrev) cur += cover ? 0.25 : PAGE === 10 ? 0.5 : 0.12;   // 10장은 한 줄씩 천천히(12-08)   // data-with-prev: 앞 요소와 함께 나오는 풀이 줄 — 뒤를 밀지 않는다
                                // 그 밖의 글
  }  if (tcur !== null) { const w0 = Math.max(tcur + 1.1, 3.9); const tg = Math.min(0.08, 0.72 / Math.max(1, tileTags.length - 1)); tileTags.forEach((x, i) => pulse(x, w0 + i * tg)); }   // 10칸 판 꼬리표 한 번 더 톡 — 칸이 11개(12-10 아랫줄 4칸)여도 10칸 때와 같은 0.72초 안에(0.08초씩이면 5.05초에 끝나 영상이 6초를 넘었다)

  window.render = t => { for (const f of T) f(t); };
  window.MOTION_END = END;
})();
