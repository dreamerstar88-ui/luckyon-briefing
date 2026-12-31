// 글 떨림 검사(2026-12-30 사용자 「다른 페이지에서도 이런 류의 일이 발생하지 않게」) — 10장 모두, 영상을 한 화면씩 찍으면서 본다.
// 12-30 저녁 1장: 숫자가 올라가며 폭이 달라져 줄 끝 낱말이 다음 줄로 넘어갔다 돌아왔고, 제목이 0.6초 동안 위아래로 13번 튄 채 올라갔다.
// animate-card.mjs 가 runtime.js 보다 먼저 싣고, 화면마다 LAYOUT_STEP(초), 다 찍은 뒤 LAYOUT_BAD() 를 부른다. 하나라도 있으면 그 장은 실패(멈춘 그림으로 대신).
//   세로 — 글 상자의 세로 자리 · 높이가 바뀜 / 줄 — 글은 그대로인데 줄바꿈 자리가 바뀜 / 가로 — 글 상자가 좌우로 왔다 갔다 함
//   옆글 — 글은 그대로인데 화면 자리만 좌우로 4번 넘게 왔다 갔다 함(톡 커졌다 돌아오는 연출은 3번까지라 걸리지 않는다)
// translate · scale 로 일부러 움직인 것은 세로 · 줄 · 가로에서 세지 않는다.
(() => {
  const isText = e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && ![...e.querySelectorAll('*')].some(c => getComputedStyle(c).display !== 'inline');
  let W = [], prev = new Map(), side = [];
  // 지금 화면에 보이는 글자리를 적는다 — 장면이 바뀌는 주간 영상은 장면마다 다시 부른다
  window.LAYOUT_INIT = () => { prev = new Map(); side = []; W = [...document.body.querySelectorAll('*')].filter(e => e instanceof HTMLElement && e.offsetParent && e.textContent.trim() && getComputedStyle(e).display !== 'inline').map(e => ({ e, text: isText(e), txt: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40), p: null, ev: [] })); };
  const abs = e => { let x = 0, y = 0; for (let q = e; q; q = q.offsetParent) { x += q.offsetLeft + (q === e ? 0 : q.clientLeft); y += q.offsetTop + (q === e ? 0 : q.clientTop); } return [x, y]; };
  const r = document.createRange();
  // 줄마다 낱말이 몇 개인가 — 낱말 첫 글자의 높이가 글자 반 줄 넘게 내려가면 새 줄
  const lines = e => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n, all = '', at = []; while ((n = w.nextNode())) { for (let i = 0; i < n.length; i++) at.push([n, i]); all += n.data; }
    const out = []; let c = 0, top = null; for (const m of all.matchAll(/\S+/g)) { const [q, i] = at[m.index]; r.setStart(q, i); r.setEnd(q, i + 1); const b = r.getBoundingClientRect(); if (!b.height) return null; if (top !== null && b.top > top + b.height * .6) { out.push(c); c = 0; } if (top === null || b.top > top + b.height * .6) top = b.top; c++; } out.push(c); return out.join('/'); };
  // 글은 그대로인데 자리만 좌우로 왔다 갔다 하는 글(옆 숫자에 밀림)
  const sideStep = t => { const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { if (!n.data.trim() || n.parentElement.closest('script,style')) continue; r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (!b.width) { prev.delete(n); continue; }
    const q = prev.get(n); if (q && q.d === n.data) { const dx = b.left - q.x; if (Math.abs(dx) > .7) { if (q.dir && Math.sign(dx) !== q.dir) side.push([t, n.data.trim().slice(0, 30), dx]); q.dir = Math.sign(dx); } q.x = b.left; } else prev.set(n, { d: n.data, x: b.left, dir: 0 }); } };
  window.LAYOUT_SIDE = () => { const m = {}; for (const [t, x, d] of side) { const q = (m[x] ??= { k: '옆글', txt: x, n: 0, back: 0, max: 0, first: +t.toFixed(2), last: 0 }); q.n++; q.back++; q.max = Math.max(q.max, Math.abs(d)); q.last = +t.toFixed(2); } return Object.values(m).map(q => ({ ...q, max: q.max.toFixed(1) + 'px' })); };
  window.LAYOUT_STEP = t => { sideStep(t); for (const w of W) {
    if (!w.e.isConnected || !w.e.offsetParent) { w.p = null; continue; }
    const [x, y] = abs(w.e), q = { x, y, h: w.e.offsetHeight, l: w.text ? lines(w.e) : null, k: w.e.offsetWidth + '|' + w.e.textContent };
    if (w.p) { const a = w.p; if (Math.abs(q.y - a.y) > 2 || Math.abs(q.h - a.h) > 2) w.ev.push(['세로', t, (q.y - a.y) || (q.h - a.h)]); if (Math.abs(q.x - a.x) > 1) w.ev.push(['가로', t, q.x - a.x]); if (q.l && a.l && q.l !== a.l && q.k !== a.k) w.ev.push(['줄', t, a.l + '→' + q.l]); }
    w.p = q; } };
  window.LAYOUT_HOPS = () => LAYOUT_SIDE().concat(W.flatMap(w => ['세로', '가로', '줄'].map(k => { const v = w.ev.filter(z => z[0] === k); if (!v.length) return null; let back = 0; for (let i = 1; i < v.length; i++) if (k === '줄' || Math.sign(v[i][2]) !== Math.sign(v[i - 1][2])) back++;
    return { k, txt: w.txt, n: v.length, back, max: k === '줄' ? v[0][2] : Math.max(...v.map(z => Math.abs(z[2]))) + 'px', first: +v[0][1].toFixed(2), last: +v.at(-1)[1].toFixed(2) }; }).filter(Boolean)));
  window.LAYOUT_BAD = () => window.LAYOUT_HOPS().filter(q => q.k === '세로' || q.k === '줄' || (q.k === '가로' && q.back >= 2) || (q.k === '옆글' && q.back >= 4)).map(q => `${q.k} ${q.n}번 ${q.max} ${q.first}~${q.last}초 「${q.txt}」`);
  window.LAYOUT_INIT();
})();
