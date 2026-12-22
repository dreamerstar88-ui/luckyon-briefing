// 주간 영상 화면 공통(mon.html · sat.html): 요일 띠 · 칸에 맞추기 · 넘침 점검. 자료는 build-reel.mjs 가 넣어 준 window.WK 하나.
const WK = window.WK, T = WK.T;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
const cls = v => v > 0 ? 'up' : v < 0 ? 'dn' : '';
const tri = v => `<span class="tri ${cls(v)}">${v > 0 ? '▲' : v < 0 ? '▼' : '–'}</span>`;
const nf = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SAFE = 1600;                 // 인스타 릴스 아래 가림선 1620 에서 20 위
window.WK_FIT = [];                // 줄여도 칸에 못 넣은 곳 — build-reel.mjs 가 읽어 멈춘다

const topBar = range => `<div class="top"><div class="brand">${T.brand}</div><div class="range num">${range}</div></div>`;
// 요일 띠: on = 켤 요일 번호들 · vals = 날짜 대신 넣을 값(토요일 편의 요일별 등락률)
function ribbon(days, on = [], vals) {
  return '<div class="ribbon">' + days.map((d, i) => `<div class="c ${on.includes(i) ? 'on' : ''} ${d.off ? 'off' : ''}"><span>${d.w}</span><small class="num">${vals ? vals[i] : d.dd}</small></div>`).join('')
    + (days.some(d => d.tag) ? days.map(d => `<div class="cap ${d.tag && !d.off ? 'warn' : ''}">${d.tag || ''}</div>`).join('') : '') + '</div>';
}
const track = p => `<div class="track"><div class="ma" style="left:calc(${p.ma200Pos}% - 2px)"></div><div class="now" style="left:${p.pos}%"></div><svg class="m20" style="left:calc(${p.ma20Pos}% - 17px)" width="34" height="30" viewBox="0 0 34 30"><path d="M3 3H31L17 27Z"/></svg></div>`;
const M20 = '<svg class="m20" width="34" height="30" viewBox="0 0 34 30"><path d="M3 3H31L17 27Z"/></svg>';

// 글이 길어 칸을 넘으면 그 칸만 같은 비율로 줄인다(0.7배까지). fixedH 가 있으면 그 높이 안에, 없으면 가림선 위에 들어올 때까지
function fitBox(el, fixedH) {
  if (!el) return;
  const W0 = el.offsetWidth, sc = el.closest('.scene');
  for (let z = 1; z >= .7; z -= .02) {
    el.style.transformOrigin = '0 0'; el.style.transform = z < 1 ? `scale(${z})` : ''; el.style.width = (W0 / z) + 'px';
    if (fixedH) { el.style.height = (fixedH / z) + 'px'; if (el.scrollHeight <= el.clientHeight + 1) return; }
    else if (el.getBoundingClientRect().bottom - sc.getBoundingClientRect().top <= SAFE) return;
  }
  window.WK_FIT.push(`${sc.id} ${el.className || el.id}: 0.7배로 줄여도 칸을 넘는다`);
}
// 제목 한 덩어리가 maxH 를 넘으면 글자 크기를 2px 씩 줄인다
function fitFont(el, maxH, min = 40) {
  if (!el) return;
  let fs = parseFloat(getComputedStyle(el).fontSize);
  while (el.offsetHeight > maxH && fs > min) { fs -= 2; el.style.fontSize = fs + 'px'; }
  if (el.offsetHeight > maxH) window.WK_FIT.push(`${el.closest('.scene').id} ${el.className}: ${min}px 로 줄여도 ${maxH}px 를 넘는다`);
}
// 넘침 점검: 글이 장면 좌우 40px 밖이나 가림선(1620) 아래로 나갔는지, 한 줄 안의 칸끼리 겹쳤는지
window.wkOverflow = () => {
  const r = [...window.WK_FIT];
  $$('.scene').forEach(s => { const sb = s.getBoundingClientRect();
    $$('*', s).forEach(e => { if (!e.children.length && e.textContent.trim()) { const b = e.getBoundingClientRect();
      if (b.width && (b.right > sb.right - 40 || b.left < sb.left + 40 || b.bottom > sb.top + 1620))
        r.push(`${s.id}: 「${e.textContent.trim().slice(0, 24)}」 오른쪽 ${Math.round(b.right - sb.left)} · 아래 ${Math.round(b.bottom - sb.top)}`); } });
    $$('[data-row]', s).forEach(row => { const tall = Math.max(0, ...[...row.children].map(c => c.offsetHeight)) - row.clientHeight; if (tall > 2) r.push(`${s.id}: 「${row.textContent.trim().slice(0, 24)}」 글이 줄 높이를 ${tall}px 넘어 아랫줄과 겹친다`);
      if (row.scrollWidth > row.clientWidth + 1) r.push(`${s.id}: 「${row.textContent.trim().slice(0, 24)}」 한 줄이 칸보다 ${row.scrollWidth - row.clientWidth}px 넓다`);
      const k = [...row.children].filter(c => c.textContent.trim()).map(c => { const g = document.createRange(); g.selectNodeContents(c); return g.getBoundingClientRect(); });
      for (let i = 1; i < k.length; i++) if (k[i - 1].width && k[i].width && k[i].left < k[i - 1].right - 2 && k[i].top < k[i - 1].bottom - 4 && k[i - 1].top < k[i].bottom - 4)
        r.push(`${s.id}: 「${row.textContent.trim().slice(0, 24)}」 칸끼리 겹침`); }); });
  return r; };
