// 1년 365일 × 두 계열: 흰 판 위 대비 4.5 이상 · 상승 빨강과 하락 파랑에서 색 차이(OKLab × 100) 각각 15 · 11.5 이상(11.5 는 12-31 사용자가 고른 겨울 저녁 보라가 파랑과 12 떨어져 있어서) · 하루 사이 급변 없음. 틀리면 끝값 1
import { toneOf } from './tone.js';
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lin = h => rgb(h).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), lum = h => lin(h).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
const lab = h => { const [r, g, b] = lin(h), [l, m, s] = [.4122214708 * r + .5363325363 * g + .0514459929 * b, .2119034982 * r + .6806995451 * g + .1073969566 * b, .0883024619 * r + .2817188376 * g + .6299787005 * b].map(Math.cbrt); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const dE = (a, b) => 100 * Math.hypot(...lab(a).map((v, i) => v - lab(b)[i])); let bad = 0;
const day = d => new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(5, 10);
for (const n of [false, true]) { let c = [99], u = [999], w = [999], st = [0], p = null;
  for (let d = 0; d < 366; d++) { const f = toneOf(d % 365, n)[0], at = day(d % 365), x = 1.05 / (lum(f) + .05), y = dE(f, '#ff4b3a'), z = dE(f, '#2f6bff'); if (x < c[0]) c = [x, at]; if (y < u[0]) u = [y, at, f]; if (z < w[0]) w = [z, at, f]; if (p) { const s = Math.hypot(...rgb(f).map((v, i) => v - rgb(p)[i])); if (s > st[0]) st = [s, at]; } p = f; }
  const ok = c[0] >= 4.5 && u[0] >= 15 && w[0] >= 11.5 && st[0] < 12; if (!ok) bad++;
  console.log(`${ok ? '맞음' : '✕'} ${n ? '밤으로 끝나는 판' : '아침으로 끝나는 판'}: 흰 판 대비 최저 ${c[0].toFixed(1)}(${c[1]}) · 빨강과 최소 ${u[0].toFixed(0)}(${u[1]} ${u[2]}) · 파랑과 최소 ${w[0].toFixed(0)}(${w[1]} ${w[2]}) · 하루 최대 변화 ${st[0].toFixed(1)}(${st[1]})`); } process.exit(bad ? 1 : 0);
