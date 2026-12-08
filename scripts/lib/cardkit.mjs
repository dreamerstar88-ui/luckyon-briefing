// cardkit.mjs
// 평일 카드(am·pm)가 쓰는 공용 조각들. 2026-08-22 에 사용자와 확정한 디자인(색·사진 배경·아이콘)이 바탕이고,
// 2026-12-07 「1안」(휴대폰에서 읽히게 글자를 키운 판)으로 차트 조각을 흐름 배치용으로 바꿨다.
//
// 좌표 규약
//   1080x1350 논리 픽셀에 deviceScaleFactor=2 로 찍는다.

export const W = 1080, H = 1350;
export const M = 70;                        // 좌우 여백

// 확정 팔레트. 시안 fullset_am.py 의 P 를 그대로 옮겼다.
export const PAL = {
  bg: '#090a0c', text: '#f6f4f0', body: '#cecbc4', dim: '#92908a',
  faint: '#686662', accent: '#ffc400',
  up: '#e86048', down: '#609ee0', flat: '#787671',
  grid: 'rgba(246,244,240,0.10)', axis: 'rgba(246,244,240,0.25)',
  rule: 'rgba(246,244,240,0.16)',
  tile: 'rgba(255,255,255,0.047)', tile2: 'rgba(255,255,255,0.078)',
};

// 카드마다 보이는 개수(1안 · 2026-12-07 사용자 결정: 기사 4건 → 같은 날 6장 8칸 · 7·8장 5건). 문서(FORMAT_BRIEFING.md)와 같은 값이어야 한다.
export const LIMITS = { tiles: 8, econ: 10, items: 5, schedule: 6 };   // 6장 10칸 · 9장 6건(2026-12-09 움직이는 카드 확정판 — 12-08 사용자). tiles 는 2장 10칸 판에서 안 쓴다

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const dirColor = d => (d === 'up' ? PAL.up : d === 'down' ? PAL.down : PAL.dim);
export const pctColor = v => (v > 0 ? PAL.up : v < 0 ? PAL.down : PAL.dim);
export const fmtPct = v => `${v > 0 ? '▲' : v < 0 ? '▼' : '−'}${Math.abs(v).toFixed(2)}%`;

// ── 폰트 ────────────────────────────────────────────────────────────
// 카드 HTML 을 파일로 쓴 뒤 file:// 로 열기 때문에 상대경로가 그대로 통한다.
// base64 로 심으면 카드 한 장마다 4MB 가 붙어 렌더가 눈에 띄게 느려진다.
export const FONT_CSS = ['Regular', 'Medium', 'Bold', 'ExtraBold', 'Black'].map((w, i) => `
@font-face {
  font-family: 'Pretendard'; font-style: normal;
  font-weight: ${[400, 500, 700, 800, 900][i]};
  src: url('../../assets/fonts/Pretendard-${w}.woff2') format('woff2');
  font-display: block;
}`).join('');

// ── 사진 배경 ───────────────────────────────────────────────────────
// 시안 bg_photo(): 사진을 어둡게 깔고 색조(tint)를 얹은 뒤 비네팅으로 가장자리를 눌렀다.
// `src` 는 카드 HTML 이 놓이는 cards/.tmp/ 기준 상대경로다.
export function photoLayer(src, tint, { strength = 26, blur = 7 } = {}) {
  if (!src) return '';
  return `
  <div style="position:absolute; inset:0; overflow:hidden; z-index:0;">
    <div style="position:absolute; inset:-${blur * 3}px;
                background:url('${src}') center/cover no-repeat;
                filter:blur(${blur}px) grayscale(0.35) brightness(${(strength / 100).toFixed(3)});"></div>
    <div style="position:absolute; inset:0; background:${tint}; mix-blend-mode:overlay; opacity:0.30;"></div>
    <div style="position:absolute; inset:0;
                background:radial-gradient(120% 85% at 50% 42%, rgba(9,10,12,0.35) 0%, rgba(9,10,12,0.86) 68%, rgba(9,10,12,0.97) 100%);"></div>
  </div>`;
}

// ── 눈금 고르기 ─────────────────────────────────────────────────────
// 축 눈금이 1·2·2.5·5·10 배수에 떨어지게 만든다. 안 하면 "26,412.7" 같은 눈금이 나온다.
export function niceTicks(lo, hi, n = 4) {
  if (!(hi > lo)) { hi = lo + 1; }
  const raw = (hi - lo) / n;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  const start = Math.ceil(lo / step) * step;
  const out = [];
  for (let v = start; v <= hi + step * 0.001; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

// ── 선 차트 (흐름 배치용) ───────────────────────────────────────────
// 격자·축·눈금·면적 채움·마지막 점 강조. 눈금 글자가 커져(24px) 칸 폭을 글자 길이로 잡고,
// 가로축 날짜는 서로 닿지 않게 건너뛰어 찍는다(첫 날짜는 왼쪽 맞춤 · 마지막은 오른쪽 맞춤 — 여백 밖으로 안 나가게).
export function lineChart(vals, labels, {
  w = W - M * 2, h = 256, font = 24, yTicks = 3, lw = 4,
  color = PAL.up, fill = 'rgba(232,96,72,0.16)', fmt = v => v.toLocaleString('en-US'),
} = {}) {
  if (!vals || vals.length < 2) return '';
  const cw = font * 0.62;                                    // 숫자 한 글자 폭(넉넉히)
  const lo0 = Math.min(...vals), hi0 = Math.max(...vals);
  const pad = (hi0 - lo0) * 0.18 || Math.abs(hi0) * 0.01 || 1;
  const lo = lo0 - pad, hi = hi0 + pad;
  const ticks = niceTicks(lo, hi, yTicks);
  const padL = Math.ceil(Math.max(...ticks.map(v => fmt(v).length)) * cw) + 12;
  const padT = 10, padB = font + 18;
  const px0 = padL, px1 = w - 4, py0 = padT, py1 = h - padB;
  const Y = v => py1 - (v - lo) / (hi - lo) * (py1 - py0);
  const X = i => px0 + (px1 - px0) * i / (vals.length - 1);

  const grid = ticks.map(v => `
    <line x1="${px0}" y1="${Y(v).toFixed(1)}" x2="${px1}" y2="${Y(v).toFixed(1)}" stroke="${PAL.grid}" stroke-width="1"/>
    <text x="${px0 - 10}" y="${(Y(v) + font * 0.34).toFixed(1)}" fill="${PAL.faint}" font-size="${font}" font-weight="500" text-anchor="end">${esc(fmt(v))}</text>`).join('');

  const pts = vals.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const area = `${px0},${py1} ${pts} ${px1},${py1}`;
  const n = vals.length;
  const dots = vals.map((v, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${i === n - 1 ? 8 : 5}"
      fill="${i === n - 1 ? '#ffffff' : color}" stroke="${color}" stroke-width="${i === n - 1 ? 4 : 0}"/>`).join('');

  // 날짜는 점 밑 가운데에 찍되 양 끝은 차트 안으로 당긴다. k칸마다 찍어 이웃과 16px 넘게 떨어지는 가장 작은 k 를 고른다.
  const labs = (labels || []).slice(0, n).map(String);
  const labW = Math.max(0, ...labs.map(s => s.length)) * cw;
  const LX = i => Math.min(Math.max(X(i), px0 + labW / 2), px1 - labW / 2);
  let show = [];
  for (let k = 1; k <= n; k++) {
    show = [];
    for (let i = 0; i < n; i += k) show.push(i);
    if (show[show.length - 1] !== n - 1) { if (LX(n - 1) - LX(show[show.length - 1]) < labW + 16) show.pop(); show.push(n - 1); }
    if (show.every((i, j) => j === 0 || LX(i) - LX(show[j - 1]) >= labW + 16)) break;
  }
  const xlab = labs.map((l, i) => show.includes(i)
    ? `<text x="${LX(i).toFixed(1)}" y="${(py1 + font + 8).toFixed(1)}" fill="${PAL.faint}" font-size="${font}" font-weight="500" text-anchor="middle">${esc(l)}</text>`
    : '').join('');

  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="flex:none; display:block; overflow:visible;">
    ${grid}
    <polygon points="${area}" fill="${fill}"/>
    <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="${lw}" stroke-linejoin="round" stroke-linecap="round"/>
    ${dots}
    <line x1="${px0}" y1="${py1}" x2="${px1}" y2="${py1}" stroke="${PAL.axis}" stroke-width="1"/>
    ${xlab}
  </svg>`;
}

// ── 글 줄이기 ───────────────────────────────────────────────────────
// 넘치는 장은 글자를 줄이지 않고 본문을 첫 문장까지만 싣는다(2안에서 쓴 방식).
const EN_ABBR = /(?:\b(?:U\.S|U\.K|E\.U|Inc|Corp|Co|Ltd|Mr|Ms|Dr|vs|No|St|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|e\.g|i\.e|approx|est)|\b[A-Z])\.$/;
export function firstSentence(s, ko) {
  s = String(s ?? '').trim();
  if (ko) { const m = s.match(/^.+?(?:다|요|음|함)\.(?=\s|$)/); return m ? m[0] : s; }
  const re = /[.!?]["”’)]?(?=\s+["“‘(]?[A-Z0-9$])/g;
  for (let m; (m = re.exec(s));) {
    const end = m.index + m[0].length;
    if (m[0][0] === '.' && EN_ABBR.test(s.slice(0, m.index + 1))) continue;
    return s.slice(0, end);
  }
  return s;
}

// ── 일정 고르기 ─────────────────────────────────────────────────────
// 다 못 실으면 주목(importance:high) 일정을 먼저 남기고, 남긴 것은 시각 순서 그대로 둔다.
export function pickSchedule(rows, n) {
  if (rows.length <= n) return rows;
  const keep = rows.map((r, i) => ({ r, i, hi: r.importance === 'high' ? 1 : 0 }))
    .sort((a, b) => b.hi - a.hi || a.i - b.i).slice(0, n).sort((a, b) => a.i - b.i);
  return keep.map(x => x.r);
}

// ── 아이콘 (선화) ───────────────────────────────────────────────────
const ico = (s, col, inner) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="1.7"
        stroke-linecap="round" stroke-linejoin="round" style="flex:none; display:block;">${inner}</svg>`;

export const ICONS = {
  chip: (s, c) => ico(s, c, `<rect x="7" y="7" width="10" height="10" rx="1.5"/><rect x="10" y="10" width="4" height="4"/>
    <path d="M10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3"/>`),
  bond: (s, c) => ico(s, c, `<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>`),
  shield: (s, c) => ico(s, c, `<path d="M12 3l7 3v5c0 4.4-3 8-7 10-4-2-7-5.6-7-10V6z"/><path d="M9.5 12l1.8 1.8L15 10"/>`),
  rate: (s, c) => ico(s, c, `<path d="M4 17l5-5 3 3 7-7"/><path d="M15 8h4v4"/>`),
  ai: (s, c) => ico(s, c, `<rect x="5" y="5" width="14" height="14" rx="3"/><circle cx="9.5" cy="10.5" r="1.2"/><circle cx="14.5" cy="10.5" r="1.2"/><path d="M9 15h6"/>`),
  globe: (s, c) => ico(s, c, `<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 2.4 14 0 17M12 3.5c-2.4 2.5-2.4 14 0 17"/>`),
  clock: (s, c) => ico(s, c, `<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/>`),
  target: (s, c) => ico(s, c, `<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>`),
};

// 2장 「시장 한눈에」 큰 칸 안의 9거래일 꺾은선 — 1안(5405e45a) 이전 디자인에서 되살림(2026-12-09).
// 사용자가 움직이는 카드 2장을 이 10칸 판으로 정함(12-08 「아침 저녁으로 둘 다 2 페이지 이걸로 만들고」). 위치는 칸 안 절대 좌표.
export function proLine(vals, labels, {
  x = M, y = 0, w = W - M * 2, h = 240,
  color = PAL.up, fill = 'rgba(232,96,72,0.16)',
  yTicks = 4, lw = 4, labelEvery = 1, fmt = v => v.toLocaleString(),
} = {}) {
  if (!vals || vals.length < 2) return '';
  const padL = 74, padB = 34, padT = 10, padR = 12;
  const px0 = x + padL, px1 = x + w - padR;
  const py0 = y + padT, py1 = y + h - padB;

  const lo0 = Math.min(...vals), hi0 = Math.max(...vals);
  const pad = (hi0 - lo0) * 0.18 || Math.abs(hi0) * 0.01 || 1;
  const lo = lo0 - pad, hi = hi0 + pad;
  const Y = v => py1 - (v - lo) / (hi - lo) * (py1 - py0);
  const X = i => px0 + (px1 - px0) * i / (vals.length - 1);

  const ticks = niceTicks(lo, hi, yTicks);
  const grid = ticks.map(t => `
    <line x1="${px0}" y1="${Y(t).toFixed(1)}" x2="${px1}" y2="${Y(t).toFixed(1)}" stroke="${PAL.grid}" stroke-width="1"/>
    <text x="${px0 - 14}" y="${(Y(t) + 5).toFixed(1)}" fill="${PAL.faint}" font-size="14" font-weight="500" text-anchor="end">${esc(fmt(t))}</text>`).join('');

  const pts = vals.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const area = `${px0},${py1} ${pts} ${px1},${py1}`;
  const dots = vals.map((v, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${i === vals.length - 1 ? 7 : 4}"
      fill="${i === vals.length - 1 ? '#ffffff' : color}" stroke="${color}" stroke-width="${i === vals.length - 1 ? 4 : 0}"/>`).join('');

  const xlab = (labels || []).map((l, i) =>
    (i % labelEvery === 0 || i === vals.length - 1)
      ? `<text x="${X(i).toFixed(1)}" y="${py1 + 26}" fill="${PAL.faint}" font-size="14" font-weight="500" text-anchor="middle">${esc(l)}</text>`
      : '').join('');

  return `<svg width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" style="position:absolute; left:${x}px; top:${y}px; overflow:visible;">
    ${grid}
    <polygon points="${area}" fill="${fill}"/>
    <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="${lw}" stroke-linejoin="round" stroke-linecap="round"/>
    ${dots}
    <line x1="${px0}" y1="${py1}" x2="${px1}" y2="${py1}" stroke="${PAL.axis}" stroke-width="1"/>
    ${xlab}
  </svg>`;
}
