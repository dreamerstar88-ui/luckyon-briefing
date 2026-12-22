// card-check.mjs
// 카드 HTML 을 브라우저에 연 채로 배치를 잰다 — page.evaluate(layoutProbe) 로 부른다.
// 2026-12-07 「1안」(글자를 키운 평일 카드)과 함께 만들었다. 시안 때 쓴 검사(브리핑 모션그래픽 시안_2026-12-06/1안/check-layout.mjs)를 옮겼다.
//
//   overflow : 본문 칸(data-main)이나 타일(data-box)이 내용보다 작다 → 렌더러가 다음 후보 판으로 넘어간다
//   issues   : 글자끼리 겹침 · 글자와 막대(data-mark) 겹침 · 잘림 · 카드 밖 · 좌우 여백(70px) 밖
// 브라우저 안에서 도는 함수라 바깥 변수를 쓰면 안 된다(통째로 문자열이 되어 넘어간다).
export function layoutProbe() {
  const W = 1080, H = window.innerHeight || 1350, M = 70;   // 릴스용 늘린 판(1388)도 — 창 높이 = 카드 높이
  const overflow = [];
  for (const e of document.querySelectorAll('[data-main]')) {
    const over = e.scrollHeight - e.clientHeight;
    if (over > 1) overflow.push(`${e.dataset.main} 세로 ${over}px 넘침`);
    const lim = Number(e.dataset.toplimit || 0);
    const top = e.getBoundingClientRect().top;
    if (lim && top < lim) overflow.push(`${e.dataset.main} 위로 ${Math.round(lim - top)}px 넘침`);
  }
  for (const e of document.querySelectorAll('[data-box]')) {
    const over = e.scrollHeight - e.clientHeight, overW = e.scrollWidth - e.clientWidth;
    if (over > 1 || overW > 1) overflow.push(`${e.dataset.box} 칸 넘침(세로 ${over}px · 가로 ${overW}px)`);
  }

  const boxes = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let id = 0;
  for (let n; (n = tw.nextNode());) {
    const s = n.textContent.replace(/\s+/g, ' ').trim();
    if (!s) continue;
    const el = n.parentElement, cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    let rects = [...rg.getClientRects()].filter(x => x.width > 0.5 && x.height > 0.5);
    if (!rects.length) { const b = el.getBoundingClientRect(); if (b.width > 0) rects = [b]; }
    const k = id++;
    for (const x of rects) boxes.push({ k, s: s.slice(0, 18), el, l: x.left, t: x.top, r: x.right, b: x.bottom });
  }
  const hit = (a, b, tol = 1) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > tol && Math.min(a.b, b.b) - Math.max(a.t, b.t) > tol;
  const issues = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.k !== b.k && hit(a, b)) issues.push(`글자 겹침: 「${a.s}」 ↔ 「${b.s}」`);
  }
  const marks = [...document.querySelectorAll('[data-mark]')].map(e => e.getBoundingClientRect());
  for (const a of boxes) for (const m of marks) if (hit(a, { l: m.left, t: m.top, r: m.right, b: m.bottom })) issues.push(`글자가 막대와 겹침: 「${a.s}」`);
  for (const a of boxes) {
    for (let p = a.el; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const q = p.getBoundingClientRect();
      if (a.l < q.left - 0.5 || a.r > q.right + 0.5 || a.t < q.top - 0.5 || a.b > q.bottom + 0.5) { issues.push(`잘림: 「${a.s}」`); break; }
    }
    if (a.l < 0 || a.t < 0 || a.r > W || a.b > H) issues.push(`카드 밖: 「${a.s}」`);
    else if (a.l < M - 0.5 || a.r > W - M + 0.5) issues.push(`좌우 여백 밖: 「${a.s}」 (${a.l.toFixed(0)}~${a.r.toFixed(0)}px)`);
  }
  return { overflow, issues: [...new Set(issues)] };
}
