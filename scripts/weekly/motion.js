// 주간 영상(토요일 「한 주 결산」 · 월요일 아침 「이번 주 일정」) 장면의 움직임. build-reel.mjs 가 화면에 끼워 넣고 MOTION.render(장면, 초)를 화면마다 부른다.
// 사용자가 2026-12-19~20 확정한 시안(주간 브리핑 영상_2026-12-19/시안_장면/motion.js)을 옮긴 것 — 시간표는 그대로, 자료에 박혀 있던 값만 화면에서 읽게 고쳤다.
// 규칙: 움직임은 시각의 함수(같은 시각 = 같은 화면) · 끝나면 건드린 스타일을 원래대로 돌려 정지 그림과 같아진다.
// 초 값은 벤치마킹에서 잰 값에 맞췄다(숫자 세기 0.8~1초 · 선 그리기 1~2초 · 막대 0.4~0.8초). 장면마다 끝은 4.5초로 맞춘다(평일판과 같음).
(() => {
const END = 4.5, SC = {};
const E = { out: p => 1 - Math.pow(1 - p, 3), io: p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, lin: p => p,
  back: p => { const c = 1.70158; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); } };
const add = (id, t0, dur, fn, ease) => (SC[id] = SC[id] || []).push({ t0, dur, fn, ease: E[ease || 'out'] });
const keep = (el, props) => { const o = {}; props.forEach(k => o[k] = el.style[k]); return () => props.forEach(k => el.style[k] = o[k]); };
const q = (id, s) => document.querySelector('#' + id + ' ' + s), qa = (id, s) => [...document.querySelectorAll('#' + id + ' ' + s)];

const fade = (id, el, t0, dur = .4, to = 1) => { if (!el) return; const rs = keep(el, ['opacity']);
  add(id, t0, dur, (e, raw) => raw >= 1 ? rs() : (el.style.opacity = to * e)); };
const fadeUp = (id, el, t0, dur = .5, dy = 26) => { if (!el) return; const rs = keep(el, ['opacity', 'transform']);
  add(id, t0, dur, (e, raw) => { if (raw >= 1) return rs(); el.style.opacity = e; el.style.transform = `translateY(${(1 - e) * dy}px)`; }); };
const pop = (id, el, t0, dur = .45, s0 = .6) => { if (!el) return; const rs = keep(el, ['opacity', 'transform']);
  if (el instanceof SVGElement) { el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center'; }
  add(id, t0, dur, (e, raw) => { if (raw >= 1) return rs(); el.style.opacity = Math.min(1, raw * 3); el.style.transform = `scale(${s0 + (1 - s0) * e})`; }, 'back'); };
const growX = (id, el, t0, dur, origin) => { const rs = keep(el, ['transform', 'transformOrigin']);
  add(id, t0, dur, (e, raw) => { if (raw >= 1) return rs(); el.style.transformOrigin = origin + ' center'; el.style.transform = `scaleX(${e})`; }); };
const draw = (id, el, t0, dur, ease = 'io') => { const L = el.getTotalLength(), rs = keep(el, ['strokeDasharray', 'strokeDashoffset', 'opacity']);
  add(id, t0, dur, (e, raw) => { if (raw >= 1) return rs(); if (raw <= 0) return (el.style.opacity = 0);
    el.style.opacity = 1; el.style.strokeDasharray = L; el.style.strokeDashoffset = L * (1 - e); }, ease); };
// 글 안의 첫 숫자를 from 에서 원래 값까지 센다(부호 · 단위 · 소수 자리 · 쉼표는 그대로)
const count = (id, el, t0, dur = .9, from = 0, ease = 'out') => { if (!el) return;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (/[0-9]/.test(n.nodeValue)) break; if (!n) return;
  const s = n.nodeValue, m = s.match(/[0-9][0-9,]*(\.[0-9]+)?/), pre = s.slice(0, m.index), suf = s.slice(m.index + m[0].length);
  const dec = m[1] ? m[1].length - 1 : 0, to = parseFloat(m[0].replace(/,/g, '')), comma = m[0].includes(',');
  const f = v => comma ? v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec);
  add(id, t0, dur, (e, raw) => { n.nodeValue = raw >= 1 ? s : pre + f(from + (to - from) * e) + suf; }, ease); };
const rgb = c => c.match(/[0-9.]+/g).slice(0, 3).map(Number), mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
const color = (id, el, prop, from, t0, dur) => { const to = rgb(getComputedStyle(el)[prop]), rs = keep(el, [prop]);
  add(id, t0, dur, (e, raw) => raw >= 1 ? rs() : (el.style[prop] = mix(from, to, e)), 'io'); };
// 점이 52주 고점(오른쪽 끝)에서 지금 자리로 내려온다
const slideLeft = (id, el, from, t0, dur) => { const to = parseFloat(el.style.left), rs = keep(el, ['left']);
  add(id, t0, dur, (e, raw) => raw >= 1 ? rs() : (el.style.left = (from + (to - from) * e) + '%'), 'io'); };
const head = id => { fadeUp(id, q(id, '.eyebrow'), 0, .45, 16); fadeUp(id, q(id, '.h1') || q(id, '.h2') || q(id, '.h3'), .1, .55, 30);
  ['.lead', '.sub', '.capn', '.legend'].forEach((s, i) => fade(id, q(id, s), .42 + i * .06, .4)); };

// ───────── 토요일 「한 주 결산」 ─────────
if (document.getElementById('t1')) {
// 1 한 주를 한 문장 — 큰 숫자를 세고, 한 주의 길을 월요일부터 그린다
(() => { const id = 't1'; head(id);
  fade(id, q(id, '.lab'), .75, .35); fadeUp(id, q(id, '.big'), .8, .5, 30); count(id, q(id, '.big'), .85, 1.0);
  const n = +q(id, 'svg').dataset.n, ch = [...q(id, 'svg').children], grid = ch.slice(0, 2 * n), base = ch.slice(2 * n, 2 * n + 2), segs = ch.slice(2 * n + 2, 3 * n + 2), dots = ch.slice(3 * n + 2);
  grid.forEach(e => fade(id, e, 1.7, .35)); fade(id, base[0], 1.8, .35, .6); fade(id, base[1], 1.8, .35);
  pop(id, dots[0], 2.0, .3);
  const seg = 1.8 / n; segs.forEach((s, i) => { draw(id, s, 2.15 + i * seg, seg, 'lin'); pop(id, dots[i + 1], 2.15 + (i + 1) * seg - .06, .32); });
  fade(id, q(id, '.tail'), 4.0, .4); })();

// 2 요일로 되짚기 — 월요일부터 한 줄씩, 막대는 0선에서 좌우로 자라고 목요일에 판이 켜진다
(() => { const id = 't2'; head(id); count(id, q(id, '.h2 span'), .3, .8);
  qa(id, '.row').forEach((r, i) => { const t = .75 + i * .5, g = s => r.querySelector(s);
    fade(id, g('.day'), t, .3); fade(id, g('.date'), t, .3); fade(id, g('.zero'), t, .25);
    if (!g('.bar')) return fade(id, g('.note'), t + .1, .35);          // 휴장일 줄
    growX(id, g('.bar'), t + .1, .5, g('.bar').dataset.dir);
    fade(id, g('.val'), t + .12, .25); count(id, g('.val'), t + .12, .5); fade(id, g('.note'), t + .32, .35);
    if (r.classList.contains('hot')) { const rs = keep(r, ['background', 'boxShadow']);
      // 줄이 다 깔린 뒤(마지막 줄 2.75초 + 0.7초) 판이 켜진다
      add(id, 3.45, .5, (e, raw) => { if (raw >= 1) return rs(); r.style.background = `rgba(247,250,253,${e})`; r.style.boxShadow = `0 10px 30px rgba(30,60,110,${.14 * e})`; }); } }); })();

// 3 지수 성적표 — 다섯 칸이 한꺼번에 뜨고 숫자도 함께 센다(평일판 2장에서 정한 방식)
(() => { const id = 't3'; head(id);
  qa(id, '.tile').forEach(t => { fadeUp(id, t, .65, .5, 24); count(id, t.querySelector('.wk'), .75, .9);
    fade(id, t.querySelector('.ytd'), 2.55, .4); count(id, t.querySelector('.ytd b'), 2.6, .8); });
  const sp = q(id, 'svg'); draw(id, sp.children[0], 1.5, .9); pop(id, sp.children[1], 2.3, .3); })();

// 4 · 6 지금 어디쯤 — 눈금자가 깔린 뒤 모든 점이 52주 고점에서 한꺼번에 내려오고 「고점 대비」가 함께 센다
const position = (id, step) => { head(id);
  const kids = [...q(id, '.list').children], t1 = .8 + kids.length * step + .25;      // 「지수」「ETF」 머리글도 줄 순서에 맞춰 뜬다
  kids.forEach((r, i) => { const g = s => r.querySelector(s), t = .8 + i * step;
    if (r.classList.contains('gh')) return fade(id, r, t, .35);
    fadeUp(id, r, t, .4, 14);
    pop(id, g('.now'), t1, .3); slideLeft(id, g('.now'), 100, t1 + .2, 1.2);
    fade(id, g('.v'), t1 + .1, .25); count(id, g('.v'), t1 + .2, 1.2, 0, 'io');
    fade(id, g('.ma'), t1 + 1.5, .3); pop(id, g('.m20'), t1 + 1.8, .3);          // 200일선이 먼저, 20일선이 점 위에 톡
    if (g('.w')) { fade(id, g('.w'), t1 + 2.0, .3); count(id, g('.w'), t1 + 2.0, .6); fade(id, g('.vl'), t1 + 2.0, .3); } }); };
position('t4', .07); position('t6', .1);

// 5 업종 12칸 — 회색 칸이 먼저 깔리고, 많이 오른 순서로 색이 차며 숫자가 센다
(() => { const id = 't5'; head(id);
  qa(id, '.cell').forEach((c, i) => { const v = c.querySelector('.v') || c.querySelector('.n span:last-child'), t = 1.35 + i * .14;
    pop(id, c, .6 + i * .04, .4, .86); color(id, c, 'backgroundColor', [65, 69, 84], t, .5); fade(id, v, t, .2); count(id, v, t, .5); }); })();

// 7 지표 10개 — 금리 숫자판이 넘어가고, 공포 · 탐욕 바늘이 지난주 값에서 이번 주 값으로 옮겨 간 뒤 구간이 켜진다
(() => { const id = 't7'; head(id);
  fadeUp(id, q(id, '.first'), .55, .45, 20);
  qa(id, '.flap i').filter(d => /[0-9]/.test(d.textContent)).forEach((d, i) => { const fin = +d.textContent;
    add(id, .75 + i * .12, .7, (e, raw) => { d.textContent = raw >= 1 ? fin : (fin + Math.ceil((1 - e) * 9)) % 10; }); });
  const to = +q(id, '.fg').dataset.to, from = +q(id, '.fg').dataset.from, v = q(id, '.fg .v'), pin = q(id, '.fg .pin'), on = q(id, '.fg .bar .on');
  fadeUp(id, q(id, '.fg .k'), 1.3, .4, 16); fadeUp(id, v, 1.45, .4, 16); count(id, v, 1.8, 1.0, from, 'io');
  qa(id, '.fg .bar span').forEach((s, i) => fade(id, s, 1.4 + i * .05, .3)); qa(id, '.fg .tk').forEach(e => fade(id, e, 1.6, .3));
  pop(id, pin, 1.55, .3); { const rs = keep(pin, ['left']); add(id, 1.8, 1.0, (e, raw) => raw >= 1 ? rs() : (pin.style.left = (from + (to - from) * e) + '%'), 'io'); }
  color(id, on, 'backgroundColor', [31, 42, 92], 2.8, .35); color(id, on, 'color', [168, 183, 207], 2.8, .35); fade(id, q(id, '.fg .v b'), 2.85, .3);
  qa(id, '.m').forEach(m => { fadeUp(id, m, 3.2, .45, 18); count(id, m.querySelector('.v'), 3.3, .8); }); })();

// 8 · 9 발표 결과 — 표가 위에서부터 줄씩 채워지고(예상이 먼저, 실제가 뒤따라 켜짐) 중요한 줄에는 뜨자마자 노란 띠가 칠해진다
const table = id => { head(id); const it = [...q(id, '.cal').children];
  it.forEach((e, i) => { const t = .65 + i * .085;
    if (e.classList.contains('dh')) return pop(id, e, t, .35, .7);
    fadeUp(id, e, t, .3, 12); ['.x b', '.x em', '.x span'].forEach(s => fade(id, e.querySelector(s), t + .22, .25));
    if (e.classList.contains('hl')) { const rs = keep(e, ['backgroundSize']);          // 노란 띠는 그 줄이 뜬 직후 왼쪽부터 칠해진다
      add(id, t + .4, .4, (p, raw) => raw >= 1 ? rs() : (e.style.backgroundSize = (p * 100) + '% 100%'), 'io'); } }); };
table('t8'); table('t9');

// 10 맺음
(() => { const id = 't10'; fade(id, q(id, '.next'), .3, .4); fadeUp(id, q(id, '.when'), .45, .6, 40); fadeUp(id, q(id, '.what'), 1.0, .5, 24);
  fadeUp(id, q(id, '.nw'), 1.6, .5, 20); fadeUp(id, q(id, '.logo'), 2.4, .5, 20); fade(id, q(id, '.id'), 2.8, .4); })();
}

// ───────── 월요일 「이번 주 일정」 ─────────
if (document.getElementById('m1')) {
const flip = (id, box, t0) => box && [...box.querySelectorAll('i')].filter(d => /[0-9]/.test(d.textContent)).forEach((d, i) => { const fin = +d.textContent;
  add(id, t0 + i * .06, .45, (e, raw) => { d.textContent = raw >= 1 ? fin : (fin + Math.ceil((1 - e) * 9)) % 10; }); });
const band = (id, el, t0, dur = .4) => { const rs = keep(el, ['backgroundSize']); add(id, t0, dur, (p, raw) => raw >= 1 ? rs() : (el.style.backgroundSize = (p * 100) + '% 100%'), 'io'); };
const growW = (id, el, t0, dur) => { const to = parseFloat(el.style.width), rs = keep(el, ['width']); add(id, t0, dur, (e, raw) => raw >= 1 ? rs() : (el.style.width = (to * e) + '%')); };

// 1 표지 — 제목의 건수를 세고, 세 종류가 차례로 깔리며 예상 값이 직전 값에서 올라간다
(() => { const id = 'm1'; head(id); qa(id, '.h1 b').forEach(b => count(id, b, .3, .7));
  let t = .85; [...q(id, '.kinds').children].forEach(e => {
    if (e.classList.contains('kh')) { fade(id, e, t, .3); t += .14; }
    else if (e.classList.contains('kr')) { fadeUp(id, e, t, .35, 14); const sp = e.querySelector('.v span');
      if (sp && /[0-9]/.test(sp.textContent)) { const m = e.querySelector('.v').textContent.match(/([0-9.]+)%? →/); count(id, sp, t + .15, .7, m ? +m[1] : 0); } t += .26; }
    else { fade(id, e, t, .5); t += .3; } }); })();

// 2 주말 사이 소식 — 한 건씩
(() => { const id = 'm2'; head(id); qa(id, '.it').forEach((c, i) => fadeUp(id, c, .7 + i * .75, .5, 26)); fade(id, q(id, '.note'), 2.9, .4); })();

// 3~7 하루씩 — 시각 숫자판이 넘어가며 줄이 뜨고, 노란 줄은 뜨자마자 왼쪽부터 칠해진다. 직전 → 예상은 뒤따라 켜진다
for (let i = 3; i <= 7; i++) { const id = 'm' + i; fadeUp(id, q(id, '.dname'), 0, .5, 30); fade(id, q(id, '.key'), .4, .4);
  qa(id, '.ev').forEach((r, k) => { const t = .8 + k * .34; fadeUp(id, r, t, .4, 16); flip(id, r.querySelector('.flap'), t + .05); fade(id, r.querySelector('.fx'), t + .3, .3);
    if (r.classList.contains('hi')) band(id, r, t + .25, .45); }); }

// 8 실적 — 노란 칸이 먼저, 막대가 1년 전 값에서 예상 값까지 자란 뒤 나머지 표
(() => { const id = 'm8'; head(id); const fc = qa(id, '.fc'); let t = .7;
  fc.forEach(c => { fadeUp(id, c, t, .45, 20); const ex = c.querySelector('.ex'), b = [...c.querySelectorAll('.bar')];
    if (ex) count(id, ex, t + .2, .7);
    if (b.length === 2) { growW(id, b[0], t + .4, .4); fade(id, b[0].querySelector('span'), t + .5, .25);
      growW(id, b[1], t + .7, 1.0); fade(id, b[1].querySelector('span'), t + 1.0, .3); count(id, b[1].querySelector('span'), t + .7, 1.0, +b[1].querySelector('span').dataset.from); t += 1.1; }
    t += .4; });
  t = Math.max(t + .3, 1.2); fade(id, q(id, '.th'), t, .3); qa(id, '.er').forEach((r, k) => { const u = t + .1 + k * .16; fadeUp(id, r, u, .3, 12); fade(id, r.querySelector('.x em'), u + .2, .25); }); })();

// 9 이번 주 시작 가격 — 줄이 뜬 뒤 모든 점이 52주 고점에서 한꺼번에 내려오고 「고점 대비」가 함께 센다. 200일선 → 20일선 → 지난주 등락
(() => { const id = 'm9'; head(id); const rows = qa(id, '.ir'), t1 = .8 + rows.length * .12 + .25;
  rows.forEach((r, i) => { const g = s => r.querySelector(s), t = .8 + i * .12;
    fadeUp(id, r, t, .4, 14); pop(id, g('.now'), t1, .3); slideLeft(id, g('.now'), 100, t1 + .2, 1.2);
    fade(id, g('.fh'), t1 + .1, .25); count(id, g('.v'), t1 + .2, 1.2, 0, 'io');
    fade(id, g('.ma'), t1 + 1.5, .3); pop(id, g('.m20'), t1 + 1.8, .3);
    fade(id, g('.wk'), t1 + 2.0, .3); count(id, g('.w'), t1 + 2.0, .6); }); })();

// 10 맺음
(() => { const id = 'm10'; fade(id, q(id, '.next'), .3, .4); fadeUp(id, q(id, '.when'), .45, .6, 40); fadeUp(id, q(id, '.what'), 1.1, .5, 24);
  fadeUp(id, q(id, '.logo'), 1.9, .5, 20); fade(id, q(id, '.id'), 2.3, .4); })();
}

const st = document.createElement('style');
st.textContent = 'body.rec{margin:0!important;background:#000!important}body.rec .scene{display:none!important}body.rec .scene.cur{display:block!important;margin:0!important}';
document.head.appendChild(st);
const end0 = id => Math.max(...SC[id].map(t => t.t0 + t.dur));
window.MOTION = { END, ids: [...document.querySelectorAll('.scene')].map(s => s.id), end0,
  show(id) { document.body.classList.add('rec'); document.querySelectorAll('.scene').forEach(s => s.classList.toggle('cur', s.id === id)); window.scrollTo(0, 0); },
  // 초 t 의 화면. 장면마다 시간표 전체를 같은 비율로 늘이거나 줄여 END 초에 끝낸다.
  render(id, t) { const tt = t * end0(id) / END; SC[id].forEach(tr => { const raw = Math.max(0, Math.min(1, (tt - tr.t0) / tr.dur)); tr.fn(tr.ease(raw), raw); }); } };
})();
