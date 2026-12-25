// 회차 날짜(그 주 월요일) → 바탕색. 2026-12-25 대표 결정: 바탕이 1년에 무지개를 한 바퀴, 매주 조금씩 변한다.
// 〔12월 보라에서 1월 파랑으로 뚝 끊긴다〕는 지적으로, 달마다 색을 정하지 않고 «눈에 보이는 색 차이» 를 52주에
// 똑같이 나눈다. 해가 바뀌는 주도 같은 폭이다. 확인: node scripts/weekly-shorts/render/palette.mjs
const START = 245;   // 1월 1일의 색상각 = 파랑 한가운데. 12월과 1월이 둘 다 파랑이라 해가 바뀌는 자리가 안 보인다

// 어느 바탕에서도 읽히게 맞춘 글자색(큰 글 3:1 · 작은 글 4.5:1 이상). 오름 초록 · 내림 빨강(미국 증시 색, 2026-12-25 대표 결정), 강조 hi 는 방향 뜻이 없는 파랑. flat = 반응이 ±0.05% 미만인 사건(매니페스트 색 이름은 'hi')
export const INK = { text: '#14204A', muted: '#454E7C', dim: '#4C5583', sub: '#36406B', hi: '#1F46B8', up: '#0A6B34', down: '#B3161F', flat: '#7A4E00', brand: '#C93015' };

// OKLCH(밝기 L · 진하기 C · 색상각 h) → sRGB 직선값
const lin = (L, C, h) => {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
};
const over = (L, C, h) => lin(L, C, h).some((v) => v < 0 || v > 1);
const maxC = (L, C, h) => { if (!over(L, C, h)) return C; let a = 0, b = C; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (over(L, m, h)) b = m; else a = m; } return a; };
const hex = (p) => '#' + lin(...p).map((v) => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)).toString(16).padStart(2, '0'); }).join('');
// 노랑은 다른 색과 같은 밝기면 카키색으로 보인다. 노랑에 가까운 정도(0~1)만큼 더 밝고 진하게 한다
const yellow = (h) => { const d = Math.abs(((h - 98) % 360 + 540) % 360 - 180); return Math.exp(-((d / 32) ** 2)); };
// 화면 색 범위에 막혀 진하기가 꺾이는 곳을 둥글게 편다: 둘레 16도에서 가장 옅은 값 → 다시 둘레 16도 평균(범위를 넘지 않는다)
const ring = (L0, L1, C0, C1) => {
  const N = 360, w = Array.from({ length: 33 }, (_, k) => k - 16), at = (a, i) => a[(i % N + N) % N];
  const top = Array.from({ length: N }, (_, h) => maxC(L0 + L1 * yellow(h), C0 + C1 * yellow(h), h));
  const low = top.map((_, i) => Math.min(...w.map((k) => at(top, i + k)))), avg = low.map((_, i) => w.reduce((t, k) => t + at(low, i + k), 0) / w.length);
  return (h) => { const x = (h % N + N) % N, i = Math.floor(x), f = x - i; return [L0 + L1 * yellow(h), at(avg, i) * (1 - f) + at(avg, i + 1) * f, h]; };
};
const bgAt = ring(.913, .034, .056, .034), foldAt = ring(.872, .044, .078, .04);   // 위쪽 종이 · 아래에 접힌 종이
const lab = ([L, C, h]) => [L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)];
const dist = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
// 색 길을 0.1도씩 걸으며 길이를 재고, 날짜는 그 길이를 똑같이 나눠 갖는다
const PATH = [[0, START]];
for (let k = 1; k <= 3600; k++) PATH.push([PATH[k - 1][0] + dist(bgAt(START - (k - 1) / 10), bgAt(START - k / 10)), START - k / 10]);
export const hueOf = (d) => {
  const y = +d.slice(0, 4), a = Date.UTC(y, 0, 1), goal = (Date.parse(d + 'T00:00Z') - a) / (Date.UTC(y + 1, 0, 1) - a) * PATH[3600][0];
  let i = 0, j = 3600; while (j - i > 1) { const m = (i + j) >> 1; if (PATH[m][0] <= goal) i = m; else j = m; }
  return (PATH[i][1] + 360) % 360;
};
export const paletteOf = (d) => { const h = hueOf(d); return { bg: hex(bgAt(h)), fold: hex(foldAt(h)) }; };

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('render/palette.mjs')) {
  const lum = (x) => { const f = (v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(parseInt(x.slice(1, 3), 16)) + .7152 * f(parseInt(x.slice(3, 5), 16)) + .0722 * f(parseInt(x.slice(5, 7), 16)); };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const W = Array.from({ length: 157 }, (_, i) => new Date(Date.UTC(2026, 11, 14) + i * 7 * 864e5).toISOString().slice(0, 10));   // 3년치 — 해 바뀜 세 번
  const step = W.slice(1).map((d, i) => dist(bgAt(hueOf(W[i])), bgAt(hueOf(d))) * 100), seam = step.filter((_, i) => W[i].slice(0, 4) !== W[i + 1].slice(0, 4));
  let big = 99, small = 99;
  for (const d of W) for (const c of Object.values(paletteOf(d))) for (const [n, k] of Object.entries(INK)) { const v = contrast(k, c); if (['up', 'hi', 'brand'].includes(n)) big = Math.min(big, v); else small = Math.min(small, v); }
  console.log(`한 주 색 차이 ${Math.min(...step).toFixed(2)}~${Math.max(...step).toFixed(2)} · 해가 바뀌는 주 ${seam.map((v) => v.toFixed(2)).join(', ')} · 글자 대비 최저 큰 글 ${big.toFixed(2)} 작은 글 ${small.toFixed(2)}`);
  if (Math.max(...step) > Math.min(...step) * 1.1 || big < 3 || small < 4.5) { console.error('✖ 색 간격이나 글자 대비가 기준에서 벗어났다'); process.exit(1); }
}
