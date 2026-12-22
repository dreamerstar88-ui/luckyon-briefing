// render-cards-day.mjs
// 평일 브리핑(am·pm) 카드 10장. `render-cards.mjs <date> <lang> am|pm` 이 이 파일로 위임한다 (주말과 같은 패턴).
//
// 2026-12-07 「1안」 — 사용자가 고른 판(브리핑 모션그래픽 시안_2026-12-06/1안, 기사는 4건으로).
//   · 휴대폰에서 읽히게 글자를 키웠다: 가장 작은 글자 24px(머리 날짜·쪽수·영어 꼭지 이름·각주),
//     본문 32px, 장 제목 46~54px. 지금까지는 12~18px 이었다. 7·8장 기사는 제목 34px · 본문 26px(같은 날 시안 B).
//   · 위치를 하나하나 박지 않고 위에서 아래로 흐르게 놓는다(본문 칸 data-main). 제목이 두 줄이 돼도
//     부제가 밀려 내려가 겹칠 수 없다(전에는 4장에서 겹쳤다).
//   · 넘치면 글자를 줄이지 않고 항목을 줄인다. 장마다 후보 판을 순서대로 그려 보고 본문 칸을 넘지 않는
//     첫 판을 찍는다 — 어느 판을 썼는지 로그에 「· 카드N: …」로 남는다.
//   · 보이는 개수: 2장 지표 8칸 · 6장 8칸 · 7·8장 기사 5건 · 9장 일정 5건(cardkit LIMITS).
//   · 2026-12-09 움직이는 카드 확정판(12-08 사용자): 2장은 1안 이전 10칸 판 · 6장 10칸(발표 시각 순) · 9장 6건(운영시간 한 줄 상자).
//     움직이는 카드는 scripts/motion/animate-day.mjs 가 이 카드 HTML 로 장마다 mp4 를 만든다(FORMAT_BRIEFING §6).
//     같은 날 고침: 6장 8칸 · 7·8장 5건 · 4·5·6장은 아래가 비지 않게 줄 간격이 남는 자리만큼 벌어진다.
//   · 찍은 뒤 배치를 잰다(lib/card-check.mjs). 글자 겹침·잘림이 있으면 「배치 점검」 줄로 알린다.
//
// 장 구성 (고정)
//   1 표지 · 2 시장 한눈에 · 3 지수 기록 · 4 섹터별 등락 · 5 거래대금 상위
//   6 실적·지표 발표 · 7 AI·반도체 · 8 주요 소식 · 9 일정 · 10 아웃트로

import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  W, H as H0, M, PAL, FONT_CSS, LIMITS, esc, dirColor, pctColor, fmtPct,
  photoLayer, lineChart, proLine, firstSentence, pickSchedule, ICONS,
} from './lib/cardkit.mjs';
import { layoutProbe } from './lib/card-check.mjs';
import { lookupRef } from './lib/stat-refs.mjs';
import { igHandle } from './lib/ig-account.mjs';
import { isNy, nyContent, nyOffset } from './lib/ny-time.mjs';
import { nextBrief } from './skip-session.mjs';
// 릴스용 늘린 판(2026-12-22 사용자 「10장 모두 바꿔」): CARD_H=1388 이면 카드를 세로로 38px 늘리고 바닥 줄을 28px 내린다 — 본문 칸이 66px 커진다.
// 휴대폰 실측(12-22 아침 릴스 · 사용자 캡처)에서 바닥 줄과 인스타 아이디 사이가 132px 비어 있었다. 사진 카드(4:5 · 1350)는 그대로 — animate-day 만 이 값을 넘긴다
const H = +(process.env.CARD_H || H0), TALL = H > H0, MB = TALL ? 102 : 130;

const date = process.argv[2];
const lang = process.argv[3] || 'ko';
const session = process.argv[4];
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const C0 = JSON.parse(fs.readFileSync(path.join(root, 'content', `${date}-${session}.json`), 'utf8'));
const NY = isNy(lang, date);   // 영어판은 2026-12-23 회차부터 뉴욕 시각 · 영어 로고(lib/ny-time.mjs)
const C = NY ? nyContent(C0, date, session, nextBrief(date, session)?.en) : C0;
const outDir = path.join(root, 'cards', date, session, lang);
fs.mkdirSync(outDir, { recursive: true });

const ko = lang === 'ko';
const t = (k, e) => (ko ? k : e);
// 언어무관(invariant) 필드 자리에 {ko,en} 객체를 넣으면 번역, 문자열이면 그대로(invariant) —
// cover_kicker/cover_facts 와 같은 이유(§4). stats[].delta 에도 같은 탈출구를 둔다.
const tf = v => (v && typeof v === 'object') ? t(v.ko, v.en) : v;
const DATE_LABEL = t(C.dateLabel_ko, C.dateLabel_en);

// 영어 카드를 그릴 때 invariant 필드에 한글이 남아 있으면 **렌더 로그에 크게 경고한다.**
// rank_title/econ_title/rank_unit/sector_title 이 8/24~8/26 회차 영어 카드에 한글로 나간 것을
// 사용자가 발견했다(2026-08-26). 고치는 법은 그 필드를 {ko,en} 객체로 감싸는 것이다.
const HANGUL = /[ㄱ-ㆎ가-힣]/;
if (!ko) {
  const flat = v => (v && typeof v === 'object' && !Array.isArray(v)) ? '' : String(v ?? '');
  const bad = [];
  const chk = (name, v) => { if (HANGUL.test(flat(v))) bad.push(`${name}: ${flat(v)}`); };
  for (const k of ['chart_title', 'chart_sub', 'chart_note', 'sector_title', 'rank_title',
                   'econ_title', 'rank_unit', 'tile_lead', 'main_tile_note', 'sector_sub',
                   'rank_sub', 'econ_sub', 'schedule_sub', 'record_kicker', 'rank_kicker',
                   'econ_kicker', 'schedule_kicker', 'cover_kicker']) chk(k, C[k]);
  (C.markets || []).forEach((m, i) => { chk(`markets[${i}].label`, m.label); chk(`markets[${i}].delta`, m.delta); chk(`markets[${i}].value_sub`, m.value_sub); });
  (C.schedule || []).forEach((x, i) => chk(`schedule[${i}].time`, x.time));
  (C.sections || []).forEach(sec => {
    (sec.stats || []).forEach((x, i) => { chk(`${sec.title_ko}.stats[${i}].value`, x.value); chk(`${sec.title_ko}.stats[${i}].delta`, x.delta); });
    (sec.rows || []).forEach((x, i) => chk(`${sec.title_ko}.rows[${i}].value`, x.value));
    (sec.items || []).forEach((x, i) => { chk(`${sec.title_ko}.items[${i}].src`, x.src); chk(`${sec.title_ko}.items[${i}].time`, x.time); });
  });
  if (bad.length) {
    console.warn(`\n⚠️  영어 카드인데 언어무관 필드에 한글이 남아 있다 (${bad.length}건) — {ko,en} 객체로 감싸라:`);
    bad.forEach(b => console.warn(`   · ${b}`));
    console.warn('');
  }
}
const TOTAL = 10;

// 본문 섹션은 제목으로 찾는다. 없으면 null — 그날 재료가 없다고 브리핑 전체를 멈추지 않는다.
const sec = nameKo => (C.sections || []).find(s => s.title_ko === nameKo) || null;

// 배경 사진: 그날 만든 것이 1순위, 없으면 번들 사진으로 내려간다.
const FALLBACK = { 2: 'ticker.jpg', 3: 'nyse.jpg', 4: 'vaccine.jpg', 5: 'ticker.jpg',
                   6: 'datacenter.jpg', 7: 'semiconductor.jpg', 8: 'fed.jpg', 9: 'seoul.jpg' };
const TINT = { 2: '#96b4dc', 3: '#ffce8c', 4: '#96d7c8', 5: '#ffc88c',
               6: '#aacdf5', 7: '#c8d0e0', 8: '#c8c8d7', 9: '#ffc882' };

// 카드 HTML 은 cards/.tmp/ 에 놓이므로 assets·data 로 가는 상대경로는 ../.. 부터 시작한다.
function bg(n) {
  const gen = path.join(root, 'data', 'card-photos', `${date}-${session}`, `card${n}.jpg`);
  if (fs.existsSync(gen)) return photoLayer(`../../data/card-photos/${date}-${session}/card${n}.jpg`, TINT[n] || '#c8c8c8');
  return FALLBACK[n] ? photoLayer(`../../assets/photos/${FALLBACK[n]}`, TINT[n]) : '';
}
function coverSrc() {
  const gen = path.join(root, 'data', 'card-photos', `${date}-${session}`, 'card1.jpg');
  if (fs.existsSync(gen)) return `../../data/card-photos/${date}-${session}/card1.jpg`;
  return `../../assets/photos/${C.cover_photo || 'nyse.jpg'}`;
}

// ── 공통 조각 ───────────────────────────────────────────────────────
const LOGO = NY ? ['../../assets/brand/wordmark-briefing-en.png', 'luckyon briefing'] : ['../../assets/brand/wordmark-briefing.png', 'luckyon 브리핑'];
const BRAND_MAIN = `<img src="${LOGO[0]}" style="height:23px; display:block;" alt="${LOGO[1]}">`;
const BRAND_FOOT = `<img src="${LOGO[0]}" style="height:17px; display:block; opacity:0.62;" alt="${LOGO[1]}">`;

const header = () => `
  <div style="position:absolute; left:${M}px; right:${M}px; top:52px; display:flex; justify-content:space-between; align-items:center; z-index:2;">
    ${BRAND_MAIN}
    <div style="font-size:24px; font-weight:500; color:${PAL.dim};">${esc(DATE_LABEL)}</div>
  </div>`;

// 늘린 판: 쪽 번호를 로고 옆(왼쪽)으로 — 인스타 공유 단추가 오른쪽 아래를 덮는다(12-22 캡처의 「1/10」)
const footer = (n, left) => TALL ? `
  <div style="position:absolute; left:${M}px; right:${M}px; bottom:30px; z-index:2;">
    <div style="height:1px; background:${PAL.rule}; margin-bottom:20px;"></div>
    <div style="display:flex; align-items:center; gap:18px;">
      ${left ? `<div style="font-size:24px; color:${PAL.dim};">${esc(left)}</div>` : BRAND_FOOT}
      <div style="font-size:24px; font-weight:700; color:${PAL.text}; font-variant-numeric:tabular-nums;">${n} / ${TOTAL}</div>
    </div>
  </div>` : `
  <div style="position:absolute; left:${M}px; right:${M}px; bottom:58px; z-index:2;">
    <div style="height:1px; background:${PAL.rule}; margin-bottom:22px;"></div>
    <div style="display:flex; justify-content:space-between; align-items:center;">
      ${left ? `<div style="font-size:24px; color:${PAL.dim};">${esc(left)}</div>` : BRAND_FOOT}
      <div style="font-size:24px; font-weight:700; color:${PAL.text}; font-variant-numeric:tabular-nums;">${n} / ${TOTAL}</div>
    </div>
  </div>`;

// 본문 칸: 머리 아래(124px)부터 바닥 줄 위(H-MB — 1350-130 · 늘린 판 1388-102)까지. 안의 것은 위에서 아래로 흐른다.
const main = inner => `
  <div data-main="본문 칸" style="position:absolute; left:${M}px; right:${M}px; top:124px; bottom:${MB}px; display:flex; flex-direction:column; z-index:2;">${inner}
  </div>`;
const kicker = label => `
    <div style="flex:none; display:flex; align-items:center; gap:14px;">
      <div style="width:34px; height:2px; background:${PAL.accent};"></div>
      <div style="font-size:24px; font-weight:700; color:${PAL.accent}; letter-spacing:0.16em; line-height:1.2;">${esc(label)}</div>
    </div>`;
const title = (txt, size = 54) => `
    <div style="flex:none; font-size:${size}px; font-weight:900; color:${PAL.text}; line-height:1.16; letter-spacing:-0.02em; margin-top:14px; text-wrap:balance;">${esc(txt)}</div>`;   // balance: 두 줄이면 줄 길이를 고르게 — 끝 숫자만 둘째 줄로 떨어지지 않게(12-16 영어 3장 「… Down / 0.87%」)
const subline = txt => txt ? `
    <div style="flex:none; font-size:28px; color:${PAL.dim}; line-height:1.4; margin-top:12px;">${esc(txt)}</div>` : '';
// ※ 각주 — 본문 칸 맨 아래로 밀린다(margin-top:auto).
// tight: 넘칠 때 그림을 줄이기 전에 각주 위 여백부터 줄인다(22·18px → 4·6px, 2026-12-07 사용자)
const noteBlock = (txt, tight = false) => txt ? `
    <div style="flex:none; margin-top:auto; padding-top:${tight ? 4 : 22}px;">
      <div style="height:1px; background:${PAL.rule}; margin-bottom:${tight ? 6 : 18}px;"></div>
      <div style="font-size:24px; line-height:1.5; color:${PAL.body};">※ ${esc(String(txt).replace(/^※\s*/, ''))}</div>
    </div>` : '';
// 줄 끝에 「대비」·「기준」 한 낱말만 떨어지지 않게 붙인다.
const glue = s => esc(s).replace(/ (대비|기준|종가)$/, '&nbsp;$1');

const page = inner => `<!doctype html><html${NY ? ` data-ny="${nyOffset(date, session)}" data-day="${date}"` : ''}><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0;padding:0}
  ${FONT_CSS}
  html,body{width:${W}px;height:${H}px}
  body{font-family:'Pretendard',system-ui,sans-serif; background:${PAL.bg}; color:${PAL.text};
       width:${W}px; height:${H}px; position:relative; overflow:hidden;
       -webkit-font-smoothing:antialiased; word-break:keep-all; overflow-wrap:break-word;}
</style></head><body>${inner}</body></html>`;

// 후보 판: { html, note } — note 는 그 판이 무엇을 줄였는지(첫 판은 빈칸).
const V = (html, note = '') => ({ html, note });
const uniq = arr => [...new Set(arr)];

// ══════════════════════════════════════════════════════════
// 1 — 표지
// ══════════════════════════════════════════════════════════
function card1() {
  const ph = Math.round(H * 0.50);
  const kickerTxt = tf(C.cover_kicker);
  const subTxt = t(C.headline_sub_ko, C.headline_sub_en);
  const all = C.cover_facts || [];
  const fact = ([icon, a, b], last) => `
      <div style="display:flex; align-items:flex-start; gap:24px; ${last ? '' : `margin-bottom:${TALL ? 36 : 26}px;`}">
        <div style="flex:none; padding-top:2px;">${(ICONS[icon] || ICONS.chip)(TALL ? 48 : 44, PAL.accent)}</div>
        <div style="flex:1; min-width:0;">
          <div style="font-size:${TALL ? 38 : 34}px; font-weight:700; color:${PAL.text}; line-height:1.3;">${esc(tf(a))}</div>
          ${tf(b) ? `<div style="font-size:${TALL ? 29 : 26}px; color:${PAL.dim}; margin-top:6px; line-height:1.4;">${esc(tf(b))}</div>` : ''}
        </div>
      </div>`;
  const make = n => {
    const facts = all.slice(0, n);
    return `
  <div style="position:absolute; left:0; top:0; width:${W}px; height:${ph}px; overflow:hidden;">
    <div style="position:absolute; inset:0; background:url('${coverSrc()}') center/cover no-repeat; filter:grayscale(0.3) brightness(0.62) sepia(0.25);"></div>
    <div style="position:absolute; inset:0; background:linear-gradient(180deg, rgba(9,10,12,0.29) 0%, rgba(9,10,12,0.62) 55%, ${PAL.bg} 100%);"></div>
  </div>
  ${header()}
  <div data-main="표지 글 칸" data-toplimit="124" style="position:absolute; left:${M}px; right:${M}px; bottom:${MB}px; z-index:2;">
    ${kickerTxt ? `<div style="font-size:24px; font-weight:700; color:${PAL.accent}; letter-spacing:0.18em;">${esc(kickerTxt)}</div>` : ''}
    <div style="font-size:50px; font-weight:900; line-height:1.24; letter-spacing:-0.025em; color:${PAL.text}; margin-top:${kickerTxt ? 56 : 0}px;">${esc(t(C.headline_ko, C.headline_en))}</div>
    ${subTxt ? `<div style="font-size:28px; color:${PAL.dim}; line-height:1.45; margin-top:18px;">${esc(subTxt)}</div>` : ''}
    ${facts.length ? `<div style="height:1px; background:${PAL.rule}; margin:30px 0 28px;"></div>${facts.map((f, i) => fact(f, i === facts.length - 1)).join('')}` : ''}
  </div>
  ${footer(1)}`;   // 넘김 안내 대신 다른 장과 같은 로고 — 2026-12-14 아침부터 평일판은 캐러셀이 아니라 10장을 이은 릴스로 올린다(12-13 사용자 결정)
  };
  return uniq([3, 2, 1, 0].map(n => Math.min(n, all.length))).map(n => V(make(n), n < Math.min(3, all.length) ? `아래 줄 ${n}개로 줄임` : ''));
}

// ══════════════════════════════════════════════════════════
// 2 — 시장 한눈에 (지표 8칸, 2열)
// ══════════════════════════════════════════════════════════
// 보이는 칸: tile_main → tile_side → tile_rest 순서로 8칸. 선 차트는 3장에 같은 것이 크게 있어 여기서는 뺐다(1안).
function shownTiles(c) {
  const Mk = new Set((c.markets || []).map(m => m.label));
  const order = [c.tile_main || 'NASDAQ', ...(c.tile_side || ['S&P 500', 'KOSPI']), ...(c.tile_rest || []),
                 ...(c.markets || []).map(m => m.label)];
  return uniq(order).filter(k => Mk.has(k));
}
function card2() {
  // 2장은 1안(5405e45a) 이전의 10칸 디자인 — 큰 칸(9거래일 꺾은선) + 옆 2칸 + 아래 4칸 · 3칸(2026-12-09 되살림).
  // 사용자가 움직이는 카드 2장을 이 판으로 정함(12-08 「아침 저녁으로 둘 다 2 페이지 이걸로 만들고」 — 12/4 저녁 게시본 그림을 보여 주며).
  // 움직임(scripts/motion/runtime.js)이 이 배치(절대 좌표 칸)에 맞춰 짜여 있으므로 칸 크기 · 자리를 바꾸면 움직이는 카드를 다시 확인한다.
  // 머리 · 바닥 줄만 지금 판(24px)을 쓴다 — 다른 장과 넘겨 볼 때 크기가 튀지 않게.
  const kickerAt = (y, label) => `
  <div style="position:absolute; left:${M}px; top:${y}px; display:flex; align-items:center; gap:14px; z-index:2;">
    <div style="width:34px; height:2px; background:${PAL.accent};"></div>
    <div style="font-size:14px; font-weight:700; color:${PAL.accent}; letter-spacing:0.16em;">${esc(label)}</div>
  </div>`;
  const titleAt = (y, txt, size = 42) => `
  <div style="position:absolute; left:${M}px; right:${M}px; top:${y}px; font-size:${size}px; font-weight:900;
              color:${PAL.text}; line-height:1.16; letter-spacing:-0.02em; z-index:2;">${esc(txt)}</div>`;
  const sublineAt = (y, txt) => txt ? `
  <div style="position:absolute; left:${M}px; right:${M}px; top:${y}px; font-size:17px; color:${PAL.dim}; z-index:2;">${esc(txt)}</div>` : '';
  // 각주는 칸 자리(gy ~ 칸 끝 + 24px)를 잡아 둔 틀의 바닥에 붙인다 — 칸을 키우다 각주와 겹치면 틀이 넘쳐(data-main) 다음 판으로 간다(2026-12-21)
  const noteAt = (txt, gridH, bottom = 132) => txt ? `
  <div data-main="2장 칸 · 각주" style="position:absolute; left:${M}px; right:${M}px; top:${gy}px; bottom:${bottom}px; display:flex; flex-direction:column; z-index:2; pointer-events:none;">
    <div style="flex:none; height:${gridH + 24}px;"></div>
    <div style="flex:none; margin-top:auto;">
    <div style="height:1px; background:${PAL.rule}; margin-bottom:22px;"></div>
    <div style="font-size:18px; line-height:1.55; color:${PAL.body};">※ ${esc(txt)}</div>
    </div>
  </div>` : '';

  const Mk = Object.fromEntries((C.markets || []).map(m => [m.label, m]));
  const mainKey = C.tile_main || 'NASDAQ';
  const m = Mk[mainKey] || { value: '—', delta: '', dir: 'flat' };
  const side = (C.tile_side || ['S&P 500', 'KOSPI']).filter(k => Mk[k]);
  const rest = (C.tile_rest || []).filter(k => Mk[k]);

  const gy = 292, gap = 16, total = W - M * 2;
  const bw = Math.round(total * 0.585), sw = total - bw - gap;
  // 2026-12-21 사용자 〔아래 공간을 너무 비웠다〕 → 「그려준 대로 고쳐」: 남는 자리만큼 칸을 키운다(큰 칸 380 · 작은 칸 211 부터)
  const make2 = (bh, h2) => {

  const chart = C.chart_series_values
    ? proLine(C.chart_series_values, C.chart_series_labels, {
        x: 28, y: 212, w: bw - 56, h: bh - 230, yTicks: 3, lw: 3, labelEvery: 2,
      })
    : '';

  const sideTiles = side.map((k, i) => {
    const mm = Mk[k], sh = (bh - gap) / 2;
    return `
    <div style="position:absolute; left:0; top:${i * (sh + gap)}px; width:${sw}px; height:${sh}px;
                background:${PAL.tile}; border-radius:16px; padding:22px 24px;">
      <div style="font-size:16px; font-weight:700; color:${PAL.dim}; letter-spacing:0.06em;">${esc(t(mm.label_ko || k, mm.label_en || k))}</div>
      <div style="font-size:42px; font-weight:800; color:${PAL.text}; margin-top:4px; line-height:1.15;">${esc(mm.value)}${mm.value_sub ? `<span style="font-size:15px; font-weight:600; color:${PAL.dim}; margin-left:6px;">${esc(tf(mm.value_sub))}</span>` : ''}</div>
      <div style="font-size:23px; font-weight:700; color:${dirColor(mm.dir)}; margin-top:6px;">${esc(tf(mm.delta))}</div>
      <div style="font-size:15px; color:${PAL.faint}; margin-top:7px; line-height:1.4;">${esc(t(mm.note_ko, mm.note_en))}</div>
    </div>`;
  }).join('');

  // 작은 칸은 아래 두 줄 모두 4칸(2026-12-10 사용자 「숫자 크기를 키워주고, 제일 아래칸 4칸이 되게」).
  // 「A → B」 값은 A 를 작게 · 흐리게 앞에 두고 B 만 크게 — 큰 글자로 둘 다 쓰면 칸 폭(181px)을 넘어 두 줄이 된다.
  const tileVal = (v, big, small) => {
    const s = String(v ?? ''), ar = s.indexOf('→');
    if (ar < 0) return esc(s);
    return `<span style="font-size:${small}px; font-weight:700; color:${PAL.dim};">${esc(s.slice(0, ar).trim())} →&nbsp;</span>${esc(s.slice(ar + 1).trim())}`;
  };
  const tile = (k, i, cols, h2, y) => {
    const mm = Mk[k], u = (total - (cols - 1) * gap) / cols;
    return `
    <div style="position:absolute; left:${M + i * (u + gap)}px; top:${y}px; width:${u}px; height:${h2}px;
                background:${PAL.tile}; border-radius:14px; padding:18px 21px; z-index:2;">
      <div style="font-size:15px; font-weight:700; color:${PAL.dim}; letter-spacing:0.06em;">${esc(t(mm.label_ko || k, mm.label_en || k))}</div>
      <div style="font-size:34px; font-weight:800; color:${PAL.text}; margin-top:6px; line-height:1.2; white-space:nowrap;">${tileVal(mm.value, 34, 17)}${mm.value_sub ? `<span style="font-size:13px; font-weight:600; color:${PAL.dim}; margin-left:5px;">${esc(tf(mm.value_sub))}</span>` : ''}</div>
      <div style="font-size:21px; font-weight:700; color:${dirColor(mm.dir)}; margin-top:6px;">${esc(tf(mm.delta))}</div>
      <div style="font-size:14px; color:${PAL.faint}; margin-top:8px; line-height:1.4;">${esc(t(mm.note_ko, mm.note_en))}</div>
    </div>`;
  };

  const y2 = gy + bh + gap, y3 = y2 + h2 + gap;
  return `
  ${bg(2)}${header()}
  ${kickerAt(132, 'MARKETS AT A GLANCE')}
  ${titleAt(168, t('시장 한눈에', 'Markets at a Glance'))}
  ${sublineAt(226, tf(C.tile_lead))}
  <div style="position:absolute; left:${M}px; top:${gy}px; width:${bw}px; height:${bh}px;
              background:${PAL.tile}; border-radius:20px; z-index:2;">
    <div style="position:absolute; left:28px; top:26px; font-size:17px; font-weight:700; color:${PAL.dim}; letter-spacing:0.06em;">${esc(mainKey)}</div>
    <div style="position:absolute; left:28px; top:52px; font-size:62px; font-weight:900; color:${PAL.text};">${esc(m.value)}${m.value_sub ? `<span style="font-size:22px; font-weight:600; color:${PAL.dim}; margin-left:8px;">${esc(tf(m.value_sub))}</span>` : ''}</div>
    <div style="position:absolute; left:28px; top:132px; font-size:30px; font-weight:800; color:${dirColor(m.dir)};">${esc(tf(m.delta))}</div>
    <div style="position:absolute; left:28px; top:176px; font-size:17px; color:${PAL.dim};">${esc(tf(C.main_tile_note) || '')}</div>
    ${chart}
  </div>
  <div style="position:absolute; left:${M + bw + gap}px; top:${gy}px; width:${sw}px; height:${bh}px; z-index:2;">${sideTiles}</div>
  ${rest.slice(0, 4).map((k, i) => tile(k, i, 4, h2, y2)).join('')}
  ${rest.slice(4, 8).map((k, i, a) => tile(k, i, a.length >= 4 ? 4 : 3, h2, y3)).join('')}
  ${noteAt(t(C.market_note_ko, C.market_note_en), bh + 2 * (gap + h2), 150 - (130 - MB))}
  ${footer(2)}`;
  };
  return [...(TALL ? [V(make2(420, 228), '칸 키움 420 · 228'), V(make2(400, 220), '칸 키움 400 · 220')] : []), V(make2(380, 211), '칸 키움 380 · 211'), V(make2(360, 204), '칸 키움 360 · 204'), V(make2(340, 196))];
}

// ══════════════════════════════════════════════════════════
// 3 — 지수 기록 (차트 + 지수 2개 + 등락 종목수 + 수급)
// ══════════════════════════════════════════════════════════
// 두 줄 막대 묶음(등락 종목수 · 투자자별 순매수). 이름 칸은 가장 긴 이름에 맞춘다(grid max-content).
const barGrid = rows => `
    <div style="flex:none; display:grid; grid-template-columns:max-content 1fr minmax(220px, max-content); column-gap:20px; align-items:center;">${rows}
    </div>`;
function card3() {
  const s = sec(C.record_section || '미국장 기록') || sec('코스피 · 코스닥 기록') || { stats: [] };
  const stats = (s.stats || []).slice(0, 2);
  const idx = st => `
      <div style="flex:1; min-width:0;">
        <div style="font-size:26px; font-weight:700; color:${PAL.dim}; letter-spacing:0.04em;">${esc(t(st.label_ko, st.label_en))}</div>
        <div style="display:flex; align-items:baseline; flex-wrap:wrap; row-gap:4px; column-gap:16px; margin-top:8px;">
          <span style="font-size:50px; font-weight:900; color:${PAL.text}; line-height:1.15;">${esc(st.value)}</span>
          <span style="font-size:30px; font-weight:800; color:${dirColor(st.dir)};">${esc(tf(st.delta))}</span>
        </div>
        ${t(st.sub_ko, st.sub_en) ? `<div style="font-size:24px; color:${PAL.faint}; margin-top:8px; line-height:1.4;">${esc(t(st.sub_ko, st.sub_en))}</div>` : ''}
      </div>`;
  const label = txt => `
    <div style="flex:none; font-size:26px; font-weight:700; color:${PAL.dim}; letter-spacing:0.04em; margin-top:24px; margin-bottom:6px;">${esc(txt)}</div>`;

  const breadth = (s.breadth || []).slice(0, 2).map(b => {
    const up = b.up || 0, fl = b.flat || 0, dn = b.down || 0, tot = Math.max(up + fl + dn, 1);
    const seg = (v, c) => `<div style="width:${(v / tot * 100).toFixed(3)}%; background:${c};"></div>`;
    return `
      <div style="height:48px; display:flex; align-items:center; font-size:28px; font-weight:700; color:${PAL.text};">${esc(t(b.label_ko, b.label_en))}</div>
      <div data-mark="막대" style="display:flex; height:26px; border-radius:3px; overflow:hidden;">${seg(up, PAL.up)}${seg(fl, PAL.flat)}${seg(dn, PAL.down)}</div>
      <div style="display:flex; gap:18px; font-variant-numeric:tabular-nums; font-size:26px; font-weight:700;">
        <span style="color:${PAL.up};">▲${up.toLocaleString('en-US')}</span><span style="color:${PAL.faint}; font-weight:400;">${fl.toLocaleString('en-US')}</span><span style="color:${PAL.down};">▼${dn.toLocaleString('en-US')}</span>
      </div>`;
  }).join('');

  const f = s.flows;
  const fr = (f && f.rows) || [];
  for (const r of fr) if (typeof r.value !== 'number') throw new TypeError(`flows.rows[].value 는 숫자여야 한다: ${JSON.stringify(r.value)}`);
  const fmax = Math.max(...fr.map(r => Math.abs(r.value)), 0.0001);
  // dir('up'|'down')이 있는 행은 금액(아침판 오른 · 내린 종목 거래대금 — 둘 다 0보다 크다): 색은 dir 로, 막대는 왼쪽부터, 「+」 없음.
  // dir 이 없는 행은 부호 있는 순매수(저녁판 개인 · 외국인 · 기관): 가운데 축에서 좌우로, 「+」 붙임 — 2026-12-16 아침판 「내린 종목」이 빨강 · +238.5 로 나온 결함
  const flows = fr.map(r => {
    const amt = r.dir === 'up' || r.dir === 'down';
    const c = amt ? (r.dir === 'up' ? PAL.up : PAL.down) : (r.value >= 0 ? PAL.up : PAL.down);
    const pct = Math.abs(r.value) / fmax * (amt ? 92 : 46);   // 금액은 칸 폭 92%, 순매수는 반폭 50% 중 46% 까지만
    const bar = amt ? `left:0; width:${pct.toFixed(2)}%;` : `${r.value >= 0 ? 'left' : 'right'}:50%; width:${pct.toFixed(2)}%;`;
    return `
      <div style="height:48px; display:flex; align-items:center; font-size:28px; font-weight:700; color:${PAL.text};">${esc(t(r.label_ko, r.label_en))}</div>
      <div style="position:relative; height:28px;">
        ${amt ? '' : `<div style="position:absolute; left:50%; top:-10px; bottom:-10px; width:1px; background:${PAL.axis};"></div>`}
        <div data-mark="막대" style="position:absolute; ${bar} top:0; height:28px; background:${c}; border-radius:2px;"></div>
      </div>
      <div style="font-size:28px; font-weight:700; color:${c}; font-variant-numeric:tabular-nums;">${!amt && r.value > 0 ? '+' : ''}${r.value.toLocaleString('en-US', { maximumFractionDigits: 2 })}</div>`;
  }).join('');
  const flowLabel = f ? [t(f.label_ko, f.label_en), String(t(f.unit_ko, f.unit_en) || '').trim()].filter(Boolean)
    .reduce((a, u) => (a.includes(`(${u})`) ? a : `${a} (${u})`)) : '';

  const make = ({ chartH = 256, withBreadth = true, tightNote = false } = {}) => `
  ${bg(3)}${header()}${main(`
    ${kicker(tf(C.record_kicker) || 'TODAY')}
    ${title(tf(C.chart_title) || '', 50)}
    ${subline(tf(C.chart_sub))}
    ${C.chart_series_values ? `<div style="flex:none; margin-top:14px;">${lineChart(C.chart_series_values, C.chart_series_labels, { h: chartH })}</div>` : ''}
    ${tf(C.chart_note) ? `<div style="flex:none; font-size:26px; font-weight:700; color:${PAL.accent}; margin-top:12px; line-height:1.35;">${esc(tf(C.chart_note))}</div>` : ''}
    <div style="flex:none; height:1px; background:${PAL.rule}; margin-top:20px;"></div>
    <div style="flex:none; display:flex; gap:24px; margin-top:20px;">${stats.map(idx).join('')}
    </div>
    ${withBreadth && breadth ? `${label(t('등락 종목수', 'Advancers / Decliners'))}${barGrid(breadth)}
    <div data-with-prev="1" style="flex:none; font-size:22px; color:${PAL.faint}; margin-top:8px; line-height:1.4;">${t(`<span style="color:${PAL.up};">▲</span> 오른 종목 수 · 회색은 보합(그대로) · <span style="color:${PAL.down};">▼</span> 내린 종목 수 · 막대는 세 수의 비율`, `<span style="color:${PAL.up};">▲</span> advancers · gray = unchanged · <span style="color:${PAL.down};">▼</span> decliners · the bar shows their share`)}</div>` : ''}
    ${flows ? `${label(flowLabel)}${barGrid(flows)}` : ''}
    ${noteBlock(t(s.note_ko, s.note_en), tightNote)}`)}
  ${footer(3)}`;
  // 2026-12-21: 남는 자리가 있으면 차트를 키운다(480 → 256) — 넘치지 않는 첫 판. 그래도 넘치면 아래 판(각주 여백 · 차트 줄임)
  return [...(TALL ? [V(make({ chartH: 560 }), '차트 560'), V(make({ chartH: 520 }), '차트 520')] : []), V(make({ chartH: 480 }), '차트 480'), V(make({ chartH: 440 }), '차트 440'), V(make({ chartH: 400 }), '차트 400'), V(make({ chartH: 360 }), '차트 360'), V(make({ chartH: 320 }), '차트 320'),
          V(make()), V(make({ tightNote: true }), '각주 위 여백 줄임'), V(make({ chartH: 210 }), '차트 높이 줄임'), V(make({ chartH: 180 }), '차트 높이 줄임'),
          V(make({ withBreadth: false }), '등락 종목수 뺌'), V(make({ chartH: 210, withBreadth: false }), '등락 종목수 뺌 · 차트 높이 줄임')];
}

// ══════════════════════════════════════════════════════════
// 4 — 섹터별 등락 (0 기준 막대)
// ══════════════════════════════════════════════════════════
function card4() {
  const s = sec(C.sector_section || '섹터별 등락') || sec('업종별 등락') || { bars: [] };
  const all = (s.bars || []).map(b => ({ label: t(b.label_ko, b.label_en).split(' (')[0], value: Number(b.value) }));
  const neg = all.some(r => r.value < 0), pos = all.some(r => r.value > 0);
  const axis = neg && pos ? 50 : neg ? 100 : 0;                    // 다 내린 날은 오른쪽 끝, 다 오른 날은 왼쪽 끝이 0
  const span = Math.max(...all.map(r => Math.abs(r.value)), 0.01);
  const room = neg && pos ? 48 : 98;                                // 막대가 차지하는 최대 폭(%)
  // 줄 높이는 rh 가 바닥이고, 본문 칸에 남는 자리만큼 줄 간격이 벌어진다(84px 까지) — 막대 굵기 · 글자는 그대로.
  // flex-basis 0 + min-height: 격자 높이를 「남는 자리」로 정한다(auto 면 줄마다 84px 로 잡아 넘친다).
  // 2026-12-07 사용자: 「4페이지, 5페이지 아래쪽 공간이 너무 많아. 각 항목 간격을 넓혀서 아래 공간을 줄여줘」
  const row = r => {
    const c = pctColor(r.value), wp = Math.abs(r.value) / span * room, bh = 25;
    const side = r.value < 0 ? `right:${(100 - axis).toFixed(2)}%;` : `left:${axis}%;`;
    return `
      <div style="display:flex; align-items:center; justify-content:flex-end; font-size:26px; font-weight:600; color:${PAL.text}; white-space:nowrap;">${esc(r.label)}</div>
      <div style="position:relative;">
        <div style="position:absolute; left:${axis}%; top:0; bottom:0; width:1px; margin-left:${axis === 100 ? -1 : 0}px; background:${PAL.axis};"></div>
        <div data-mark="막대" style="position:absolute; ${side} top:calc(50% - ${bh / 2}px); height:${bh}px; width:${wp.toFixed(2)}%; background:${c}; border-radius:3px;"></div>
      </div>
      <div style="display:flex; align-items:center; justify-content:flex-end; font-size:26px; font-weight:700; color:${c}; font-variant-numeric:tabular-nums;">${r.value > 0 ? '+' : ''}${r.value.toFixed(2)}</div>`;
  };
  const make = (rh, n) => `
  ${bg(4)}${header()}${main(`
    ${kicker('SECTOR PERFORMANCE')}
    ${title(tf(C.sector_title) || t('섹터별 등락', 'Sector Performance'), 46)}
    ${subline(tf(C.sector_sub))}
    <div style="flex:1 1 0px; min-height:${Math.min(n, all.length) * rh}px; margin-top:22px; display:grid; grid-template-columns:max-content 1fr max-content; grid-template-rows:repeat(${Math.min(n, all.length)}, minmax(${rh}px, 84px)); align-content:start; column-gap:18px;">${all.slice(0, n).map(row).join('')}
    </div>
    ${noteBlock(t(s.note_ko, s.note_en))}`)}
  ${footer(4)}`;
  const N = all.length;
  return [V(make(41, N)), V(make(37, N), '줄 간격 줄임'), V(make(34, N), '줄 간격 줄임'),
          V(make(34, Math.min(N, 12)), '12개로 줄임'), V(make(34, Math.min(N, 10)), '10개로 줄임')];
}

// ══════════════════════════════════════════════════════════
// 5 — 거래대금 상위
// ══════════════════════════════════════════════════════════
function card5() {
  const s = sec('거래대금 상위') || { rows: [] };
  const src = (s.rows || []).slice(0, 5);
  const num = r => Number(String(r.value).replace(/[^0-9.]/g, '')) || 0;
  const mx = Math.max(...src.map(num), 0.01);
  const hasShort = src.some(r => r.short != null);
  const head = txt => `<div style="font-size:24px; font-weight:700; color:${PAL.dim}; letter-spacing:0.04em; text-align:right;">${txt}</div>`;
  const make = rh => {
    const rows = src.map(r => {
      const pc = pctColor(r.pct ?? 0);
      const sc = r.short == null ? PAL.dim : r.short >= 52 ? PAL.down : r.short <= 42 ? PAL.up : PAL.body;   // 공매도는 표본 평균(약 47%)과의 거리로 읽는다
      return `
      <div style="display:flex; align-items:center; justify-content:flex-end; font-size:28px; font-weight:700; color:${PAL.text}; white-space:nowrap;">${esc(t(r.name_ko, r.name_en))}</div>
      <div style="display:flex; align-items:center; gap:14px; min-width:0;">
        <div data-mark="막대" style="flex:none; height:38px; width:calc((100% - 190px) * ${(num(r) / mx).toFixed(4)}); background:${PAL.accent}; border-radius:4px;"></div>
        <div style="font-size:28px; font-weight:800; color:${PAL.text}; white-space:nowrap;">${esc(r.value)}</div>
      </div>
      <div style="font-size:28px; font-weight:700; color:${pc}; text-align:right;">${r.pct != null ? fmtPct(r.pct) : '—'}</div>
      ${hasShort ? `<div style="font-size:28px; font-weight:700; color:${sc}; text-align:right;">${r.short != null ? r.short.toFixed(1) + '%' : '—'}</div>` : ''}`;
    }).join('');
    const sh = s.share || {};
    const segs = sh.segments || [];
    let share = '';
    if (segs.length && sh.mode === 'compare') {
      // 서로 독립인 값 — 한 줄에 이어 붙이면 "합쳐서 100%" 로 읽힌다. 각자 제 막대로 그린다.
      share = `
    <div style="flex:none; display:grid; grid-template-columns:max-content 1fr max-content; column-gap:18px; row-gap:14px; align-items:center; margin-top:22px;">${segs.map(g => `
      <div style="font-size:26px; font-weight:700; color:${PAL.body};">${esc(t(g.label_ko, g.label_en))}</div>
      <div style="height:30px; background:${PAL.tile}; border-radius:6px; overflow:hidden;"><div data-mark="막대" style="width:${g.pct}%; height:100%; background:${g.color}; border-radius:6px;"></div></div>
      <div style="font-size:28px; font-weight:800; color:${g.color};">${g.pct.toFixed(1)}%</div>`).join('')}
    </div>`;
    } else if (segs.length) {
      // 포함관계 — 큰 것부터 깔고 작은 것을 덮는다.
      // 단 조각 합이 100% 면 서로 나눈 몫이다(상승 23.9 + 하락 76.1) — 겹쳐 그리면 하락이 23.9~76.1% 자리에만 보였다(12/7 아침 게시본, 12-08 발견). 옆으로 이어 그린다.
      const split = segs.length > 1 && Math.abs(segs.reduce((a, g) => a + g.pct, 0) - 100) < 0.6;
      let at = 0;
      share = `
    <div style="flex:none; position:relative; height:44px; background:${PAL.tile}; border-radius:8px; overflow:hidden; margin-top:24px;">
      ${split ? segs.map(g => { const l = at; at += g.pct; return `<div data-mark="막대" style="position:absolute; left:${l}%; top:0; height:44px; width:${g.pct}%; background:${g.color};"></div>`; }).join('')
              : [...segs].reverse().map(g => `<div data-mark="막대" style="position:absolute; left:0; top:0; height:44px; width:${g.pct}%; background:${g.color}; border-radius:8px;"></div>`).join('')}
    </div>
    <div style="flex:none; display:flex; flex-wrap:wrap; row-gap:4px; column-gap:34px; row-gap:8px; margin-top:18px;">
      ${segs.map(g => `<span style="font-size:24px; font-weight:700; color:${PAL.body}; display:flex; align-items:center;">
        <span style="display:inline-block; width:16px; height:16px; border-radius:50%; background:${g.color}; margin-right:12px;"></span>${esc(t(g.label_ko, g.label_en))} ${g.pct}%</span>`).join('')}
    </div>`;
    }
    const shareLabel = t(sh.label_ko, sh.label_en);
    return `
  ${bg(5)}${header()}${main(`
    ${kicker(tf(C.rank_kicker) || 'TOP TURNOVER')}
    ${title(tf(C.rank_title) || t('거래대금 상위', 'Top Value Traded'), 50)}
    ${subline(tf(C.rank_sub))}
    <div style="flex:1 1 0px; min-height:${src.length * rh + (hasShort ? 34 : 0)}px; margin-top:30px; display:grid; grid-template-columns:max-content 1fr max-content${hasShort ? ' max-content' : ''}; grid-template-rows:${hasShort ? 'auto ' : ''}repeat(${src.length}, minmax(${rh}px, 140px)); align-content:start; column-gap:22px; align-items:center;">
      ${hasShort ? `<div></div><div></div>${head(t('등락률', 'Change'))}${head(t('공매도', 'Short'))}` : ''}${rows}
    </div>
    ${tf(C.rank_unit) ? `<div style="flex:none; font-size:24px; color:${PAL.faint}; margin-top:14px;">${esc(tf(C.rank_unit))}</div>` : ''}
    ${shareLabel || share ? `<div style="flex:none; height:1px; background:${PAL.rule}; margin-top:28px;"></div>` : ''}
    ${shareLabel ? `<div style="flex:none; font-size:32px; font-weight:700; color:${PAL.text}; line-height:1.4; margin-top:28px; text-wrap:balance;">${esc(shareLabel)}</div>` : ''}
    ${share}
    ${noteBlock(t(s.note_ko, s.note_en))}`)}
  ${footer(5)}`;
  };
  // 줄 높이는 rh 가 바닥이고 남는 자리만큼 벌어진다(140px 까지) — 4장과 같은 2026-12-07 지시.
  return [V(make(76)), V(make(64), '줄 간격 줄임'), V(make(54), '줄 간격 줄임')];
}

// ══════════════════════════════════════════════════════════
// 6 — 실적 · 지표 발표 (2열 타일, 8칸까지)
// ══════════════════════════════════════════════════════════
function card6() {
  const s = sec('실적 · 지표 발표') || { stats: [] };
  // 12-08 사용자 「①로 바로 해」: 칸을 발표 · 마감 시각 순서(이른 것이 위)로 — 자리와 움직이는 카드에서 켜지는 순서가 같은 뜻(시간)이 되게.
  // 시각은 sub_ko 의 마지막 「M/D HH:MM」(시각이 없으면 그날 끝), 없으면 「○○ 마감」 도시의 마감 시각(한국시간). 둘 다 없으면 맨 뒤. 같은 시각은 원래 순서.
  // 마감 시각표는 scripts/motion/runtime.js 의 CLOSE 와 같다(출처도 거기).
  const CLOSE_KST = { 시드니: 1400, 타이베이: 1430, 도쿄: 1530, 상하이: 1600, 홍콩: 1700, 뭄바이: 1900, 런던: 130, 프랑크푸르트: 130, 뉴욕: 600 };
  const [, cm, cd] = date.split('-').map(Number);
  const tkey = x => {
    const st = x.sub_ko || '', ds = [...st.matchAll(/(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?/g)];
    let M, D, hm;
    if (ds.length) { const d = ds[ds.length - 1]; M = +d[1]; D = +d[2]; hm = d[3] != null ? +d[3] * 100 + +d[4] : 2359; }
    else { const city = (st.match(/(\S+)\s*마감/) || [])[1]; if (!CLOSE_KST[city]) return Infinity; M = cm; D = cd; hm = CLOSE_KST[city]; }
    if (M - cm > 6) M -= 12; else if (cm - M > 6) M += 12;   // 해 넘김(12월 발표를 1월 카드에)
    return M * 1e6 + D * 1e4 + hm;
  };
  // 2026-12-21 사용자: 발표된 실적 · 지표가 먼저(시각 순), 남는 칸의 주요 지수(group "index")는 그 뒤에 내용 파일 순서 그대로
  const all = (s.stats || []).map((x, i) => [x, x.group === 'index' ? 1e12 + i : tkey(x), i]).sort((a, b) => (a[1] - b[1]) || (a[2] - b[2])).map(a => a[0]);
  // ref 는 회차마다 달라지지 않는 '읽는 법'이라 data/stat-refs.json 에 모아 두고 라벨로 찾아 채운다.
  // 콘텐츠가 직접 쓴 ref 가 있으면 그쪽이 이긴다.
  const autofilled = [];
  const refOf = x => {
    const own = t(x.ref_ko, x.ref_en);
    if (own) return own;
    const hit = lookupRef(x.label_ko, x.label_en);
    if (hit) { autofilled.push(`${x.label_ko || x.label_en} → ${hit.key}`); return t(hit.ref_ko, hit.ref_en); }
    return '';
  };
  const refs = all.map(refOf);
  if (autofilled.length && ko) console.log(`· 카드6 기준문구 자동 채움 ${autofilled.length}건: ${autofilled.join(' / ')}`);
  // 2026-12-21 사용자 「카드 마다 빈공간이 많은데 … 수치 크기를 키우던가 해서 공간이 허전하지 않게」 → 「적용해」:
  // 글자 단계(값 · 꼬리표 · 이름 · 보조 · 읽는 법 px)를 큰 것부터 넣어 보고 칸이 넘치면(세로 · 가로) 다음 단계. 마지막(38 …)이 12-07 사용자 「글씨크기 좀 줄이고」 크기
  const Z = [[76, 40, 30, 26, 24], [68, 37, 29, 25, 23], [64, 35, 28, 24, 22], [60, 34, 28, 24, 22], [56, 32, 27, 23, 22], [52, 30, 26, 23, 22], [44, 28, 25, 22, 22], [38, 26, 24, 22, 22]];
  // 「이전 → 실제」: 이전 값은 작고 흐리게(data-pre), 실제 값만 크게(data-cur) — 움직임(runtime.js dataBoard)이 이 표시로 찾아 실제 값만 센다
  const bigVal = (v, z) => { const s0 = String(v ?? ''), ar = s0.indexOf('→');
    return (ar < 0 ? '' : `<span data-pre="1" style="font-size:${Math.round(z * 0.42)}px; font-weight:700; color:${PAL.dim};">${esc(s0.slice(0, ar).trim())} →&nbsp;</span>`)
      + `<span data-cur="1">${esc((ar < 0 ? s0 : s0.slice(ar + 1)).trim())}</span>`; };
  const tile = (x, i, withRef, [zv, zd, zl, zs, zr]) => {
    const ref = withRef ? refs[i] : '';
    return `
      <div data-box="타일 ${esc(t(x.label_ko, x.label_en))}" style="background:${PAL.tile}; border-radius:16px; padding:12px 22px; overflow:hidden; display:flex; flex-direction:column;">
        <div style="flex:none; font-size:${zl}px; font-weight:700; color:${PAL.dim}; line-height:1.3; display:flex; align-items:center; gap:10px; white-space:nowrap;">${esc(t(x.label_ko, x.label_en))}${x.group === 'index' ? `<span style="font-size:${Math.round(zl * 0.72)}px; font-weight:700; color:${PAL.bg}; background:${PAL.dim}; border-radius:6px; padding:2px 8px; line-height:1.3;">${ko ? '주요 지수' : 'Index'}</span>` : ''}</div>
        <div style="flex:1 0 auto; display:flex; flex-direction:column; justify-content:center; padding:2px 0;">
          <div data-val="1" style="font-size:${zv}px; font-weight:900; color:${PAL.text}; line-height:1.1; white-space:nowrap; letter-spacing:-0.01em;">${bigVal(x.value, zv)}</div>
          <div style="display:flex; align-items:baseline; flex-wrap:wrap; column-gap:14px; row-gap:2px; margin-top:${Math.round(zv * 0.12)}px;">
            ${tf(x.delta) ? `<span data-dl="1" style="font-size:${zd}px; font-weight:800; color:${dirColor(x.dir)}; line-height:1.2; white-space:nowrap;">${esc(tf(x.delta))}</span>` : ''}
            ${t(x.sub_ko, x.sub_en) ? `<span data-sub="1"${x.kst ? ` data-kst="${x.kst}"` : ''} style="font-size:${zs}px; color:${PAL.faint}; line-height:1.35;">${esc(t(x.sub_ko, x.sub_en))}</span>` : ''}
          </div>
        </div>
        ${ref ? `<div data-ref="1" style="flex:none; padding-top:10px;"><div style="height:1px; background:${PAL.rule}; margin-bottom:8px;"></div>
          <div style="font-size:${zr}px; color:${PAL.dim}; line-height:1.35;">${esc(ref)}</div></div>` : ''}
      </div>`;
  };
  // 타일 줄은 본문 칸 남는 자리까지 늘어난다(같은 높이로) — 아래가 비지 않게.
  const make = (n, withRef, z) => `
  ${bg(6)}${header()}${main(`
    ${kicker(tf(C.econ_kicker) || 'EARNINGS · DATA')}
    ${title(tf(C.econ_title) || t('실적 · 지표 발표', 'Earnings & Data'), 50)}
    ${subline(tf(C.econ_sub))}
    <div style="flex:1 0 auto; display:grid; grid-template-columns:1fr 1fr; grid-auto-rows:1fr; gap:14px; margin-top:26px;">${all.slice(0, n).map((x, i) => tile(x, i, withRef, z)).join('')}
    </div>
    ${noteBlock(t(s.note_ko, s.note_en))}`)}
  ${footer(6)}`;
  // 6장 10칸(12-08 사용자 「실적.지표발표 10칸으로」)
  const N = Math.min(all.length, LIMITS.econ), N6 = Math.min(all.length, 6), N4 = Math.min(all.length, 4);
  return uniq([N, N6, N4]).flatMap(n => [true, false].flatMap(r => Z.map(z =>
    V(make(n, r, z), `값 ${z[0]}px${r ? '' : ' · 읽는 법 줄 뺌'}${n < N ? ` · ${n}칸으로 줄임` : ''}`))));
}

// ══════════════════════════════════════════════════════════
// 7 · 8 — 글 카드 (아이콘형 / 번호형) — 기사 5건
// ══════════════════════════════════════════════════════════
function cardItems(n, sectionName, kick, ttl, style) {
  const s = sec(sectionName) || { items: [] };
  const icons = ['ai', 'chip', 'globe', 'target', 'rate', 'shield'];
  const mark = i => style === 'icon'
    ? ICONS[icons[i]](40, PAL.accent)
    : `<span style="font-size:32px; font-weight:900; color:${PAL.accent}; line-height:1.28;">${String(i + 1).padStart(2, '0')}</span>`;
  // 글자: 제목 34px · 본문 26px — 2026-12-07 사용자가 시안 B 를 고름(40/32 에서 뒤 기사 본문이 자주 빠졌다).
  // withBody: 본문을 싣는 항목 수(앞에서부터). 넘치면 건수를 지키고 본문을 뒤 항목부터 뺀다
  // (2026-12-07 사용자 「기사 4개」 → 같은 날 「7,8페이지 5칸으로」).
  const make = (cnt, short, gap, withBody = cnt) => {
    const items = (s.items || []).slice(0, cnt);
    return `
  ${bg(n)}${header()}${main(`
    ${kicker(kick)}
    ${title(ttl)}
    <div style="flex:none; margin-top:36px;">${items.map((it, i) => {
      const body = i < withBody ? t(it.body_ko, it.body_en) : '';
      return `
      <div style="display:flex; gap:24px; ${i < items.length - 1 ? `padding-bottom:${gap}px; border-bottom:1px solid ${PAL.rule}; margin-bottom:${gap}px;` : ''}">
        <div style="flex:none; width:${style === 'icon' ? 40 : 48}px; padding-top:4px;">${mark(i)}</div>
        <div style="flex:1; min-width:0;">
          <div style="font-size:34px; font-weight:700; color:${PAL.text}; line-height:1.28;">${esc(t(it.headline_ko, it.headline_en))}</div>
          ${body ? `<div style="font-size:26px; color:${PAL.body}; line-height:1.5; margin-top:10px;">${esc(short ? firstSentence(body, ko) : body)}</div>` : ''}
        </div>
      </div>`;
    }).join('')}
    </div>`)}
  ${footer(n)}`;
  };
  const N = Math.min((s.items || []).length, LIMITS.items);
  // 2026-12-21: 남는 자리가 있으면 항목 간격을 벌린다(48 → 30) — 넘치지 않는 첫 판
  return [...(TALL ? [V(make(N, false, 56), '간격 56'), V(make(N, false, 52), '간격 52')] : []), V(make(N, false, 48), '간격 48'), V(make(N, false, 44), '간격 44'), V(make(N, false, 40), '간격 40'), V(make(N, false, 36), '간격 36'),
          V(make(N, false, 30)), V(make(N, true, 30), '본문 첫 문장까지'), V(make(N, true, 22), '본문 첫 문장까지 · 간격 줄임'),
          ...Array.from({ length: N }, (_, k) => N - 1 - k).map(b => V(make(N, true, 22, b), b ? `본문은 앞 ${b}건만` : '제목만')),
          V(make(Math.min(N, 4), true, 30), '4건으로 줄임')];
}

// ══════════════════════════════════════════════════════════
// 9 — 일정 (6건 — 12-08 사용자 「증시 운영시간 부분 공간을 줄이고 상한을 6개로」 → 「① 바탕 있는 한 줄」.
//     전에는 5건 · 200px 상자. 6건이면 목록 끝 984px, 상자 66px → 움직이는 카드 시간 띠 자리 170px)
// ══════════════════════════════════════════════════════════
function card9() {
  const all = C.schedule || [];
  const mh = C.market_hours;
  // 시각 범위가 줄 끝에서 갈리지 않게 — 영어판 「6:00 PM - 11:30 PM」이 「- 11:30 PM」만 다음 줄로 떨어졌다(12-08, 상자 한 줄 24px)
  const nb = s => esc(s).replace(/ ~ /g, '&nbsp;~&nbsp;').replace(/ - /g, '&nbsp;-&nbsp;').replace(/(\d) (AM|PM)\b/g, '$1&nbsp;$2');
  const make = cnt => {
    const rows = pickSchedule(all, cnt);
    return `
  ${bg(9)}${header()}${main(`
    ${kicker(tf(C.schedule_kicker) || 'SCHEDULE')}
    ${title(t(C.schedule_title_ko, C.schedule_title_en) || t('주요 일정', 'Key Schedule'))}
    ${subline(tf(C.schedule_sub))}
    <div style="flex:none; margin-top:34px;">${rows.map((r, i) => {
      const hot = r.importance === 'high', last = i === rows.length - 1, detail = t(r.detail_ko, r.detail_en);
      return `
      <div style="display:flex; gap:24px; position:relative; padding-bottom:${last ? 0 : 30}px;">
        <div${r.kst ? ` data-kst="${r.kst}"` : ''} style="flex:none; width:${NY ? 124 : 104}px; text-align:right; font-size:28px; font-weight:900; line-height:1.25; color:${hot ? PAL.accent : PAL.dim}; font-variant-numeric:tabular-nums; padding-top:2px;">${NY ? esc(r.time).replace(/(\d{1,2}:\d{2}) ([AP]M)$/, '<span style="white-space:nowrap">$1<span style="font-size:21px"> $2</span></span>') : esc(r.time)}</div>
        <div style="position:relative; width:2px; background:${PAL.rule}; flex:none;">
          <div style="position:absolute; left:-7px; top:10px; width:16px; height:16px; border-radius:50%; background:${hot ? PAL.accent : PAL.bg}; border:3px solid ${hot ? PAL.accent : PAL.dim};"></div>
          ${last ? `<div style="position:absolute; left:-1px; top:28px; bottom:0; width:2px; background:${PAL.bg};"></div>` : ''}
        </div>
        <div style="flex:1; min-width:0; padding-left:6px;">
          <div style="font-size:34px; font-weight:700; color:${PAL.text}; line-height:1.3;">${esc(t(r.title_ko, r.title_en))}</div>
          ${detail ? `<div style="font-size:26px; color:${PAL.dim}; line-height:1.4; margin-top:6px;">${esc(detail)}</div>` : ''}
        </div>
      </div>`;
    }).join('')}
    </div>
    ${mh ? `
    <div style="flex:none; margin-top:auto; background:${PAL.tile}; border-radius:16px; padding:16px 24px; display:flex; gap:12px; align-items:center;">
      ${ICONS.clock(28, PAL.accent)}
      <div style="flex:1; min-width:0; display:flex; flex-wrap:wrap; align-items:baseline; column-gap:12px;">
        <div style="font-size:24px; font-weight:700; color:${PAL.text}; line-height:1.4;">${esc(t(mh.title_ko, mh.title_en))}</div>
        <div${mh.kst ? ` data-kst="${esc(mh.kst)}"` : ''} style="font-size:24px; color:${PAL.body}; line-height:1.4;">${(t(mh.lines_ko, mh.lines_en) || []).map(nb).join('<br>')}</div>
      </div>
    </div>` : ''}`)}
  ${footer(9)}`;
  };
  const N = Math.min(all.length, LIMITS.schedule);   // 6건. 넘치면 5 → 4 → 3건으로 줄여 본다(앞 판 [N, 4, 3] 은 6이면 5를 건너뛴다)
  return uniq([N, 5, 4, 3].map(n => Math.min(n, N))).map(n => V(make(n), n < N ? `일정 ${n}건으로 줄임` : ''));
}

// ══════════════════════════════════════════════════════════
// 10 — 아웃트로
// ══════════════════════════════════════════════════════════
function card10() {
  const nb = t(C.next_brief_ko, C.next_brief_en);
  return [V(`
  <div data-main="마무리" style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;
              text-align:center; padding:80px ${M}px; z-index:2;">
    <img src="${LOGO[0]}" style="height:44px; margin-bottom:40px;" alt="${LOGO[1]}">
    <div style="font-size:56px; font-weight:900; line-height:1.3; color:${PAL.text};">${esc(t(C.outro_tagline_ko, C.outro_tagline_en) || t('매일 아침·저녁, 경제와 AI를 한눈에 정리합니다', 'Economy & AI at a glance, every morning & night'))}</div>
    ${nb ? `<div style="font-size:34px; font-weight:700; color:${PAL.accent}; margin-top:44px;">${esc(nb)}</div>` : ''}
    <div style="font-size:36px; color:${PAL.body}; margin-top:56px; line-height:1.5;">
      ${t('팔로우하고 놓치지 마세요', 'Follow so you never miss it')}<br>🔖 ${t('저장', 'Save')} · 📤 ${t('공유', 'Share')} · 💬 ${t('댓글', 'Comment')}
    </div>
    <div style="font-size:32px; font-weight:700; color:${PAL.dim}; margin-top:56px;">${igHandle(lang, date)}</div>
    <div style="font-size:26px; color:${PAL.faint}; margin-top:20px;">${t('정보 제공 목적 · 투자 조언 아님', 'For information only · not investment advice')}</div>
  </div>
  ${footer(10)}`)];
}

// ── 렌더 ────────────────────────────────────────────────────────────
const cards = [
  card1(), card2(), card3(), card4(), card5(), card6(),
  cardItems(7, C.tech_section || 'AI · 반도체 기술', 'AI · SEMICONDUCTOR', t('AI · 반도체', 'AI & Semiconductors'), 'icon'),
  cardItems(8, C.stories_section || '주요 소식', 'TOP STORIES', t('주요 소식', 'Top Stories'), 'num'),
  card9(), card10(),
];

// HTML 을 파일로 쓰고 file:// 로 연다. setContent 를 쓰면 상대경로가 풀리지 않아
// 폰트·사진을 전부 base64 로 심어야 하고, 카드 한 장이 5MB 를 넘겨 렌더가 느려진다.
const tmpDir = path.join(root, 'cards', process.env.CARD_TMP || '.tmp');   // 여러 회차를 한꺼번에 그릴 때 서로 덮지 않게(같은 깊이라 ../.. 경로는 그대로)
fs.mkdirSync(tmpDir, { recursive: true });
if (process.env.CARD_PNG_DIR) fs.mkdirSync(process.env.CARD_PNG_DIR, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const pg = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
const problems = [];
for (let i = 0; i < cards.length; i++) {
  const f = path.join(tmpDir, `card${i + 1}.html`);
  let probe, used;
  for (const v of cards[i]) {          // 넘치지 않는 첫 판을 쓴다
    used = v;
    fs.writeFileSync(f, page(v.html));
    await pg.goto('file://' + f.replace(/\\/g, '/'), { waitUntil: 'networkidle' });
    await pg.evaluate(() => document.fonts.ready);
    probe = await pg.evaluate(layoutProbe);
    if (process.env.CARD_DEBUG && probe.overflow.length) console.log(`  (카드${i + 1} ${v.note || '첫 판'}: ${probe.overflow.join(' / ')})`);
    if (process.env.CARD_DEBUG) fs.writeFileSync(f.replace(/\.html$/, `.v${cards[i].indexOf(v)}.html`), page(v.html));   // 판마다 남긴다(넘친 판을 그림으로 보이려고)
    if (!probe.overflow.length) break;
  }
  if (used.note) console.log(`· 카드${i + 1}: ${used.note}`);
  for (const x of [...probe.overflow, ...probe.issues]) problems.push(`카드${i + 1} ${x}`);
  const out = path.join(process.env.CARD_PNG_DIR || outDir, `card${i + 1}.png`);
  await pg.screenshot({ path: out, clip: { x: 0, y: 0, width: W, height: H } });
  console.log('wrote', path.relative(root, out));
}
await browser.close();
if (!process.env.KEEP_CARD_HTML) fs.rmSync(tmpDir, { recursive: true, force: true });   // KEEP_CARD_HTML=1 이면 남긴다(움직이는 카드 scripts/motion/animate-day.mjs 가 이 HTML 을 다시 쓴다)
if (problems.length) {
  console.log(`\n배치 점검 — 문제 ${problems.length}건 (해당 카드 이미지를 열어 확인한다):`);
  problems.forEach(p => console.log(`   · ${p}`));
}
console.log(`\n✅ ${lang.toUpperCase()} ${session.toUpperCase()} ${cards.length}장 생성 완료 -> ${path.relative(root, outDir)}/`);
