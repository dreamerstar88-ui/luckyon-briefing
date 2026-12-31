// 시각 t(초)만 넣으면 언제나 같은 화면이 나오는 시간표. 세 시안이 함께 쓴다.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const E = {
  lin: p => p,
  out3: p => 1 - (1 - p) ** 3,
  out5: p => 1 - (1 - p) ** 5,
  in2: p => p * p,
  in3: p => p ** 3,
  io3: p => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2,
  io5: p => p < .5 ? 16 * p ** 5 : 1 - (-2 * p + 2) ** 5 / 2,
  back: p => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2,
  spring: p => p >= 1 ? 1 : 1 - Math.exp(-6.2 * p) * Math.cos(9.5 * p),
};
export const seg = (t, s, d, e = E.out3) => e(clamp((t - s) / d));
export class TL {
  constructor() { this.a = []; }
  add(s, d, fn, e = E.out3) { this.a.push([s, d, fn, e]); return this; }
  seek(t) { for (const [s, d, fn, e] of this.a) fn(e(clamp((t - s) / d)), t); }
  get end() { return Math.max(0, ...this.a.map(([s, d]) => s + d)); }
}
// 문자열 속 첫 숫자를 0(또는 from)에서 세어 올린다 — 자릿수 · 쉼표 · 앞뒤 글자는 그대로
export function counter(text, from = null) {
  const m = String(text).match(/-?[\d,]+(\.\d+)?/);
  if (!m) return () => text;
  const raw = m[0], v = parseFloat(raw.replace(/,/g, '')), dec = (raw.split('.')[1] || '').length, comma = raw.includes(',');
  const a = from ?? 0, pre = text.slice(0, m.index), post = text.slice(m.index + raw.length);
  return p => p >= 1 ? text : pre + (comma ? (a + (v - a) * p).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : (a + (v - a) * p).toFixed(dec)) + post;
}
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
export const ICON = {
  shield: '<path d="M12 3l7 3v5c0 4.6-3 8.2-7 10-4-1.8-7-5.4-7-10V6z"/><path d="M9 12l2.2 2.2L15.2 10"/>',
  chip: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M10 7V3.5M14 7V3.5M10 20.5V17M14 20.5V17M7 10H3.5M7 14H3.5M20.5 10H17M20.5 14H17"/>',
  rate: '<path d="M4 17l5-5 4 3 7-8"/><path d="M15 7h5v5"/>',
  gavel: '<path d="M4 20h9M13 5l6 6M10.5 7.5l6 6M12 6l-4.5 4.5 5 5L17 11M10 13l-5.5 5.5"/>',
  drop: '<path d="M4 7l6 6 4-3 6 7"/><path d="M20 12v5h-5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17"/>',
  atom: '<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.8"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(120 12 12)"/>',
  bookmark: '<path d="M7 4h10v16l-5-4-5 4z"/>', share: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>',
  chat: '<path d="M4 5h16v11h-9l-4 4v-4H4z"/>', moon: '<path d="M19 14.5A8 8 0 0 1 9.5 5a7.5 7.5 0 1 0 9.500 9.500z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.400 1.400M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
};
export const icon = (n, s = 48, w = 1.9, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;
// 회차 내용(서버가 lib/content.mjs 로 시각 · 휴장 · 큰 숫자까지 채워 준다) → 장면이 쓰는 모양
export async function load(name = '2026-12-22-am', lang = 'ko') {
  const { C, META } = await (await fetch(`/content?s=${name}&l=${lang}`)).json();
  const S = Object.fromEntries(C.sections.map(s => [s.title_ko, s]));
  const M = Object.fromEntries(C.markets.map(m => [m.label, m]));
  return { C, META, S, M, dirOf: v => v > 0 ? 'up' : v < 0 ? 'down' : 'flat',
    tiles: [C.tile_main, ...C.tile_side, ...C.tile_rest].map(k => M[k]).filter(Boolean),
    rec: S[C.record_section], sec: S[C.sector_section], rank: C.sections.find(s => s.type === 'rank'),
    eco: S['실적 · 지표 발표'], ai: S[C.tech_section], news: S[C.stories_section], sched: C.schedule, hours: C.market_hours };
}
