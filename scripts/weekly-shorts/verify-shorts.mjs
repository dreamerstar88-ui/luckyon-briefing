// verify-shorts.mjs
// 주간 쇼츠 회차의 수치를 원본에서 다시 뽑아 매니페스트와 대조한다.
//
// 이 스크립트는 "만든 값을 다시 읽는" 것이 아니라 **원본 데이터를 새로 받아 독립적으로
// 재계산**한다. 만든 세션의 중간 산출물(us5m_*.json, events_collapsed.json 등)은 쓰지 않는다.
// ROUTINE_COMMON.md §3 이 요구하는 독립 검증의 기계 검사 부분이다.
//
// 사용법: node scripts/weekly-shorts/verify-shorts.mjs <manifest.json> [--srt <dir>]
//   예)   node scripts/weekly-shorts/verify-shorts.mjs content/weekly-shorts/2026-08-31.json \
//              --srt docs/samples/weekly-shorts/v7-test-video
//
// 종료코드 0 = 전부 통과, 1 = 하나라도 불일치(발행 금지).

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// node 의 전역 fetch 는 HTTPS_PROXY 환경변수를 스스로 타지 않는다. 그대로 두면 에이전트
// 프록시를 건너뛰고 방화벽에 직접 부딪혀 "Host not in allowlist" 403 이 돌아온다 —
// 허용 목록과는 아무 상관이 없는 오류다. (2026-09-08 에 이걸 허용 목록 문제로 오진했다.)
// NODE_USE_ENV_PROXY 는 시작 전에 정해져야 하므로, 없으면 그 값을 켜고 자기 자신을 다시 띄운다.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && process.env.NODE_USE_ENV_PROXY !== '1') {
  const r = spawnSync(process.execPath, [process.argv[1], ...process.argv.slice(2)],
    { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  process.exit(r.status ?? 1);
}

const argv = process.argv.slice(2);
const manifestPath = argv.find((a) => !a.startsWith('--'));
if (!manifestPath) {
  console.error('Usage: node scripts/weekly-shorts/verify-shorts.mjs <manifest.json> [--srt <dir>]');
  process.exit(1);
}
const srtDirIdx = argv.indexOf('--srt');
const srtDir = srtDirIdx >= 0 ? argv[srtDirIdx + 1] : null;
// 글자 파일은 줄바꿈 문자를 맞춘 뒤에 본다.
// 윈도우에서 받으면 깃이 줄 끝을 CRLF 로 바꿔 놓는다(core.autocrlf). 그대로 대조하면
// 내용이 같은데도 «다르다»가 나오고, 정규식도 안 맞아 발행 관문이 헛되이 막힌다.
const readText = (p) => fs.readFileSync(p, 'utf8').split('\r\n').join('\n');

const M = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36';
let fails = 0, passes = 0;
const ok = (label, got, want) => { passes++; console.log(`  ✅ ${label}: ${got}`); };
const bad = (label, got, want) => { fails++; console.log(`  ❌ ${label}: 매니페스트 ${want} · 재계산 ${got}`); };
const warn = (label, msg) => { console.log(`  ⚠ ${label}: ${msg}`); };
const cmp = (label, got, want, tol = 0) => {
  const same = typeof want === 'number' ? Math.abs(got - want) <= tol : String(got) === String(want);
  // 오차 범위로 통과했는데 값이 다르면 그 사실을 숨기지 않는다.
  // 예전에는 주간 최고 29705(재계산) vs 29704(매니페스트)가 ✅ 뒤에 가려졌다.
  if (same && String(got) !== String(want)) ok(`${label} (오차 내)`, `${got} · 매니페스트 ${want}`);
  else if (same) ok(label, got);
  else bad(label, got, want);
  return same;
};

// ── 1. 5분봉 원본을 새로 받는다 ───────────────────────────────────────────────
console.log(`\n[1] 5분봉 원본 재수집 — ${M.window.symbol} ${M.window.interval}`);
// 미 동부 시각 문자열 «YYYY-MM-DD HH:MM». 서머타임(3월 둘째 일요일 ~ 11월 첫 일요일)을 스스로 따른다.
// 예전에는 −4시간을 고정으로 더해 겨울(EST) 봉이 전부 한 시간 늦게 적혔다. 2년치 1시간봉으로
// 과거 분포를 세다가 겨울 주를 금요일 15:00 에서 잘랐다(2026-09-26 검증에서 발견).
const ET_FMT = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const etStr = (sec) => ET_FMT.format(new Date(sec * 1000)).replace(',', '').slice(0, 16);
const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(M.window.symbol)}?interval=${M.window.interval}&range=1mo`;
let BARS;
try {
  const j = await (await fetch(url, { headers: { 'User-Agent': UA } })).json();
  const res = j.chart?.result?.[0];
  if (!res) throw new Error('야후 응답에 chart.result 가 없다');
  const ts = res.timestamp, q = res.indicators.quote[0];
  BARS = ts.map((t, i) => ({
    d: etStr(t),
    o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i],
  })).filter((x) => x.c != null && x.d >= M.window.from_et && x.d <= M.window.to_et);
} catch (e) {
  console.log(`  ❌ 원본 수집 실패: ${e.message}`);
  console.log('     야후 5분봉은 약 1개월치만 준다. 회차가 그보다 오래됐으면 이 검사는 불가능하다.');
  process.exit(1);
}

// CNBC 5분봉(@ND.1 = 나스닥100 선물 근월물). 미 동부 시각 문자열 from~to(끝 봉 포함).
const cnbcBars = async (from, to) => {
  const tsOf = (d) => d.replace(/[- :]/g, '') + '00';
  const end = new Date(Date.parse(to.replace(' ', 'T') + ':00Z') + 5 * 60e3).toISOString().slice(0, 16).replace('T', ' ');
  const cj = await (await fetch(`https://ts-api.cnbc.com/harmony/app/bars/@ND.1/5M/${tsOf(from)}/${tsOf(end)}/unadjusted/EST5EDT.json`, { headers: { 'User-Agent': 'Mozilla/5.0' } })).json();
  const t2d = (t) => `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)} ${t.slice(8, 10)}:${t.slice(10, 12)}`;
  return (cj?.barData?.priceBars || []).map((b) => ({ d: t2d(b.tradeTime), o: +b.open, h: +b.high, l: +b.low, c: +b.close }))
    .filter((b) => from <= b.d && b.d <= to);
};

// ── 1-0. 야후가 통째로 빠뜨린 구간을 CNBC 로 채운다 (12회차부터) ─────────────────
// 12회차(11/23 주) 추수감사절 목요일은 주식시장은 쉬었지만 나스닥100 선물은 00:00~13:00 · 18:00~ 거래했다.
// 야후는 그 목요일과 금요일 개장 전 봉을 5분봉·1시간봉 모두 주지 않았다(342개). 대표 결정(2026-11-28)
// «채워야지 cnbc로 채워줘». 매니페스트 window.gap_fill({source:'cnbc', from_et, to_et, count, reason})이 있을 때만,
// 그 구간에서 야후에 없는 봉만 CNBC 봉으로 넣는다. 넣은 봉은 src:'cnbc' 로 표시하고 [1-2] 두 출처 대조에서는 뺀다.
const GF = M.window.gap_fill;
if (GF) {
  console.log(`\n[1-0] 빈 구간 채우기 (${GF.source} · ${GF.from_et} ~ ${GF.to_et})`);
  if (GF.source !== 'cnbc' || !GF.from_et || !GF.to_et || !GF.reason) {
    bad('빈 구간 채우기 설정', JSON.stringify(GF).slice(0, 80), 'source:cnbc · from_et · to_et · reason');
  } else {
    try {
      const have = new Set(BARS.map((b) => b.d));
      const yIn = BARS.filter((b) => b.d >= GF.from_et && b.d <= GF.to_et).length;
      const fill = (await cnbcBars(GF.from_et, GF.to_et)).filter((b) => !have.has(b.d)).map((b) => ({ ...b, src: 'cnbc' }));
      BARS = [...BARS, ...fill].sort((a, b) => (a.d < b.d ? -1 : 1));
      yIn ? warn('채우는 구간 안의 야후 봉', `${yIn}개 — 야후 값을 그대로 두고 빈 자리만 채웠다`) : ok('채우는 구간 안의 야후 봉', '없음(통째로 빠짐)');
      if (GF.count != null) cmp('CNBC 로 채운 봉 수', fill.length, GF.count);
      else ok('CNBC 로 채운 봉 수', `${fill.length}개`);
    } catch (e) { bad('빈 구간 채우기', `CNBC 수집 실패 — ${e.message}`, '채운 봉'); }
  }
}

// ── 1-1. 월물 교체(롤오버)가 구간 안에 섞였는지 ─────────────────────────────
// 야후의 연속 심볼 `NQ=F` 는 만기가 다가오면 다음 월물로 갈아탄다. 그 순간 가격이
// 월물 간 가격차만큼 통째로 뛰는데, 캔들만 보면 시장이 움직인 것과 구별되지 않는다.
// 2026-09-14 11:30(동부)에 실제로 +1.295% 짜리 봉이 찍혔고, 그게 그 주 5분 변동
// 1위였다. 같은 시각 QQQ 는 +0.286% 였다 — 시장이 아니라 데이터가 움직인 것이다.
// 그대로 갔으면 "그 주 가장 큰 움직임"이 통째로 허구인 회차가 나갈 뻔했다.
//
// 막는 법: 지수 ETF(QQQ)와의 배율을 본다. 같은 지수를 따라가므로 배율은 하루에
// 0.05% 도 안 움직인다. 한 봉에 0.3% 이상 튀면 그건 시장이 아니라 월물 교체다.
console.log(`\n[1-1] 월물 교체 혼입 검사 (QQQ 대조)`);
try {
  const qurl = `https://query1.finance.yahoo.com/v8/finance/chart/QQQ?interval=${M.window.interval}&range=1mo`;
  const qj = await (await fetch(qurl, { headers: { 'User-Agent': UA } })).json();
  const qres = qj.chart?.result?.[0];
  if (!qres) throw new Error('QQQ 응답에 chart.result 가 없다');
  const QC = new Map();
  qres.timestamp.forEach((t, i) => {
    const c = qres.indicators.quote[0].close[i];
    if (c != null) QC.set(etStr(t), c);
  });
  // QQQ 는 정규장(09:30~15:55 봉)에만 거래된다. 야후는 가장 최근 날에만 16:00 점(종가)을 하나 더 붙여 주는데,
  // 선물 16:00 봉은 16:00~16:05 의 움직임이라 둘을 나누면 배율이 튄다(10회차 11/13 16:00 -0.648% → 0.65% 튐, 월물 교체 아님).
  const pairs = BARS.filter((b) => QC.has(b.d) && b.d.slice(11) >= '09:30' && b.d.slice(11) <= '15:55').map((b) => ({ d: b.d, r: b.c / QC.get(b.d) }));
  if (pairs.length < 50) {
    warn('월물 교체 검사', `QQQ 와 겹치는 봉이 ${pairs.length}개뿐이라 판정하지 않는다`);
  } else {
    let worst = { j: 0, d: '' };
    for (let i = 1; i < pairs.length; i++) {
      const j = Math.abs(pairs[i].r / pairs[i - 1].r - 1);
      if (j > worst.j) worst = { j, d: pairs[i].d };
    }
    if (worst.j > 0.003) {
      bad('월물 교체 혼입', '한 봉에 0.3% 미만', `${worst.d} 에 배율이 ${(worst.j * 100).toFixed(2)}% 튀었다 — 월물 교체로 보인다. 연속 심볼(NQ=F) 대신 그 주의 실제 월물(예: NQZ26.CME)로 다시 받아라`);
    } else {
      ok('월물 교체 혼입', `없음 (배율 최대 변동 ${(worst.j * 100).toFixed(3)}% @${worst.d})`);
    }
  }
} catch (e) {
  console.log(`  ⛔ QQQ 대조 실패 — ${e.message}`);
  console.log('     이 검사를 못 했으면 통과가 아니라 미검증이다. 월물 교체가 섞였는지 사람이 직접 확인한다.');
  fails++;
}

// ── 1-2. 두 번째 출처(CNBC 5분봉) 대조 ─────────────────────────────────────────
// 4회차 독립 검증 에이전트(30분 · 50만 토큰)가 한 일의 핵심을 여기로 옮겼다 — 2026-09-26 대표 지시로
// 검증 에이전트를 없앴다. 그 검증이 잡은 것: 야후는 일요일 첫 10분과 매일 자정 첫 5분 봉을 주지 않는다.
// 빠진 봉이 시가나 정답을 바꾸면 발행하지 않는다. (@ND.1 은 CNBC 의 나스닥100 선물 근월물이다.)
console.log(`\n[1-2] 두 번째 출처 대조 (CNBC 5분봉)`);
try {
  const tsOf = (d) => d.replace(/[- :]/g, '') + '00';
  const end = new Date(Date.parse(M.window.to_et.replace(' ', 'T') + ':00Z') + 5 * 60e3).toISOString().slice(0, 16).replace('T', ' ');
  const url = `https://ts-api.cnbc.com/harmony/app/bars/@ND.1/5M/${tsOf(M.window.from_et)}/${tsOf(end)}/unadjusted/EST5EDT.json`;
  const cj = await (await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })).json();
  const t2d = (t) => `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)} ${t.slice(8, 10)}:${t.slice(10, 12)}`;
  const CB = (cj?.barData?.priceBars || []).map((b) => ({ d: t2d(b.tradeTime), o: +b.open, h: +b.high, l: +b.low, c: +b.close }))
    .filter((b) => M.window.from_et <= b.d && b.d <= M.window.to_et);
  if (!CB.length) throw new Error('창 안의 봉을 못 받았다');
  // [1-0] 에서 CNBC 로 채운 봉은 야후 봉이 아니다 — 대조에서 뺀다.
  const Y = new Map(BARS.filter((b) => b.src !== 'cnbc').map((b) => [b.d, b]));
  const filledN = BARS.length - Y.size;
  if (filledN) console.log(`  · [1-0] 에서 CNBC 로 채운 봉 ${filledN}개는 «야후에 없는 봉»·종가 대조에서 뺀다`);
  if (CB[0].d === BARS[0].d) cmp('첫 봉 시가 (야후 = CNBC)', CB[0].o, BARS[0].o, 0.001);
  else bad('첫 봉 시각', `CNBC ${CB[0].d}`, `야후 ${BARS[0].d}`);
  const filledSet = new Set(BARS.filter((b) => b.src === 'cnbc').map((b) => b.d));
  const onlyC = CB.filter((b) => !Y.has(b.d) && !filledSet.has(b.d));
  onlyC.length ? warn('야후에 없는 봉', `${onlyC.length}개 — ${onlyC.map((b) => b.d).join(', ')}`) : ok('야후에 없는 봉', '없음');
  // 야후가 다음 봉을 통째로 빠뜨린 자리는 그 앞 봉의 종가도 몇 분 일찍 끊겨 있다(8회차 금 14:50 봉 — 14:55 봉이
  // 없고 14:50 종가가 1분봉 14:53 값이었다, CNBC 와 31.5포인트 차이). 그런 봉은 따로 보이고 기준에서 뺀다.
  // 빠진 봉 자체는 위 «야후에 없는 봉» 에 나오고, 정답은 아래에서 CNBC 봉으로 다시 센다.
  const plus5 = (d) => new Date(Date.parse(d.replace(' ', 'T') + ':00Z') + 5 * 60e3).toISOString().slice(0, 16).replace('T', ' ');
  const cset = new Set(CB.map((b) => b.d));
  const cut = new Set(CB.filter((b) => Y.has(b.d) && cset.has(plus5(b.d)) && !Y.has(plus5(b.d))).map((b) => b.d));
  // 매니페스트 window.cnbc_close_exceptions([{d, reason}])에 이유를 적은 봉도 따로 보이고 뺀다(9회차 목 15:55 —
  // 마감 1분에 0.2% 씩 움직이던 봉이라 두 출처의 마지막 체결이 31포인트 갈렸다). 이유 없이 빼지 않는다.
  const EXC = new Map((M.window.cnbc_close_exceptions || []).filter((x) => x.d && x.reason).map((x) => [x.d, x.reason]));
  for (const [d, why] of EXC) { const cb = CB.find((b) => b.d === d); if (cb && Y.has(d)) warn('이유를 적고 뺀 봉', `${d} 야후 ${Y.get(d).c} · CNBC ${cb.c} (차이 ${Math.abs(cb.c - Y.get(d).c)}포인트) — ${why}`); }
  const both = CB.filter((b) => Y.has(b.d) && !cut.has(b.d) && !EXC.has(b.d));
  const same = both.filter((b) => b.c === Y.get(b.d).c).length;
  const maxd = Math.max(0, ...both.map((b) => Math.abs(b.c - Y.get(b.d).c)));
  if (cut.size) warn('다음 봉이 빠져 잘렸을 수 있는 야후 봉', [...cut].map((d) => `${d} 차이 ${Math.abs(CB.find((b) => b.d === d).c - Y.get(d).c)}포인트`).join(', ') + ' — 종가 대조에서 뺐다');
  maxd <= 25 ? ok('종가 대조', `${both.length}봉 중 ${same}봉 같음 · 최대 차이 ${maxd}포인트`)
             : bad('종가 대조', `최대 차이 ${maxd}포인트`, '25포인트 이하(넘으면 월물이 다른지 본다)');
  if (M.question) {
    const { QUESTIONS, buildCtx } = await import('./questions.mjs');
    const Q = QUESTIONS.find((q) => q.id === M.question.id);
    // 사상 최고가 질문은 창 이전 최고가를 hist 로 받아야 셀 수 있다(아래 [2] 와 같은 값).
    const PH0 = M.question.prior_high, QH0 = PH0 ? [{ d: PH0.et, o: PH0.value, h: PH0.value, l: PH0.value, c: PH0.value }] : (M.question.drop_basis ? M.question.drop_basis.days : (M.question.rank_basis ? M.question.rank_basis.weeks : []));
    const gotC = Q ? Q.fn(buildCtx(CB, QH0, M.events)) : null;
    if (typeof gotC === 'number') cmp('정답을 CNBC 봉으로 다시 셈', +gotC.toFixed(1), +(+M.question.answer_value).toFixed(1), 0.05);
  }
  const wkC = (CB.at(-1).c / CB[0].o - 1) * 100;
  Math.abs(wkC - M.numbers.week_pct) <= 0.02 ? ok('주간 등락률 (CNBC)', `${wkC.toFixed(3)}%`)
                                             : warn('주간 등락률 (CNBC)', `${wkC.toFixed(3)}% — 매니페스트 ${M.numbers.week_pct}%`);
} catch (e) {
  console.log(`  ⛔ CNBC 대조 실패 — ${e.message}. 통과가 아니라 미검증이다.`);
  fails++;
}

// ── 2. 봉 개수·주간 등락률·최대낙폭을 독립 재계산 ─────────────────────────────
console.log(`\n[2] 기본 수치 재계산`);
cmp('봉 개수', BARS.length, M.numbers.bars);
cmp('변화 개수', BARS.length - 1, M.numbers.changes);
cmp('주간 등락률(%)', +((BARS.at(-1).c / BARS[0].o - 1) * 100).toFixed(2), M.numbers.week_pct, 0.01);

let peak = -Infinity, peakIdx = 0, mdd = 0, mp = 0, mt = 0;
BARS.forEach((b, i) => {
  if (b.h > peak) { peak = b.h; peakIdx = i; }
  const dd = b.l / peak - 1;
  if (dd < mdd) { mdd = dd; mp = peakIdx; mt = i; }
});
cmp('최대낙폭(%)', +(mdd * 100).toFixed(2), M.numbers.mdd_pct, 0.01);
cmp('낙폭 시작 고점', Math.round(BARS[mp].h), M.numbers.peak, 1);
cmp('낙폭 바닥 저점', Math.round(BARS[mt].l), M.numbers.trough, 1);
cmp('주간 최고', Math.round(Math.max(...BARS.map((b) => b.h))), M.numbers.week_high, 1);
cmp('주간 최저', Math.round(Math.min(...BARS.map((b) => b.l))), M.numbers.week_low, 1);

// 불변식: 정답 보기와 실제 값이 어긋나면 퀴즈가 거짓말이 된다.
// 회차마다 질문이 다르므로(1·2회차처럼 매번 최대 낙폭을 묻지 않는다) 질문 은행에서
// 그 회차 질문을 찾아 원본 봉으로 다시 계산해 맞춘다.
const answer = M.quiz.options[M.quiz.answer_index - 1];
const answerNum = parseFloat(answer);
if (M.question) {
  const { QUESTIONS, buildCtx } = await import('./questions.mjs');
  const Q = QUESTIONS.find((q) => q.id === M.question.id);
  if (!Q) bad('질문 은행', M.question.id, '은행에 없는 id');
  else {
    // 사상 최고가 질문(athbars)은 창 이전 최고가를 hist 한 봉으로 받는다(6회차부터). 아래 [2-1] 이 그 값을 다시 확인한다.
    const PH = M.question.prior_high, QH = PH ? [{ d: PH.et, o: PH.value, h: PH.value, l: PH.value, c: PH.value }] : (M.question.drop_basis ? M.question.drop_basis.days : (M.question.rank_basis ? M.question.rank_basis.weeks : []));
    let got; try { got = Q.fn(buildCtx(BARS, QH, M.events)); } catch (e) { got = null; }
    if (got === null) bad('질문 재계산', '계산 실패', M.question.id);
    else {
      cmp('질문 답 재계산', typeof got === 'number' ? +got.toFixed(2) : got,
          typeof M.question.answer_value === 'number' ? +M.question.answer_value.toFixed(2) : M.question.answer_value, 0.01);
      if (typeof M.question.answer_value === 'string') {
        // 고르는 형 질문은 정답 보기가 그 답을 담고 있어야 한다
        if (answer.includes(M.question.answer_value)) ok('퀴즈 정답 보기', `${answer} ⊇ ${M.question.answer_value}`);
        else bad('퀴즈 정답 보기', answer, `"${M.question.answer_value}" 를 담은 보기`);
      } else if (Number.isFinite(answerNum) && Number.isFinite(+M.question.answer_value)) {
        if (Math.abs(answerNum - +M.question.answer_value) <= 0.51)
          ok('퀴즈 정답 보기', `${answer} ≈ ${M.question.answer_value}${M.question.unit || ''}`);
        else bad('퀴즈 정답 보기', answer, `${M.question.answer_value}${M.question.unit || ''}`);
      }
    }
    // 자명한 질문을 거르는 근거가 적혀 있는지 본다. 2회차에서 "바닥도 꼭대기도 한국 밤에
    // 나왔다"(미국 정규장 = 한국 밤이라 정의상 참)를 발견인 양 쓸 뻔했다.
    if (M.question.guard && M.question.guard.length > 20) ok('질문 자명성 근거', '적혀 있음');
    else bad('질문 자명성 근거', '없음', '이 질문의 답이 미리 정해져 있지 않은 이유');
    // guard 에 적은 분포 수치가 맞는지는 문자열 길이로는 알 수 없다. 과거 봉을 주면 다시 센다.
    const histIdx = argv.indexOf('--hist');
    if (M.question.dist && histIdx >= 0) {
      const D = M.question.dist;
      const HB = JSON.parse(fs.readFileSync(argv[histIdx + 1], 'utf8'));
      let weeks;
      if (D.week === 'session') {
        // (옛 방식 — 4회차 첫 판에서 창을 «일요일 선물 개장 ~ 금 16:00» 으로 잘못 잡았을 때 쓴 것. 지금은 premarket 을 쓴다.)
        // 과거 분포를 월요일 0시 기준으로 세면 이번 주 답과 다른 기준의 숫자를 나란히 놓게 된다.
        // 그래서 주말 공백(24시간 넘게 빈 자리)으로 주를 나누고 금요일 16:00 에서 자른다.
        // 검증하는 그 주는 «과거» 에 넣지 않는다.
        const ms = (d) => new Date(d.replace(' ', 'T') + 'Z').getTime();
        const segs = []; let cur = [];
        for (let i = 0; i < HB.length; i++) {
          if (i && ms(HB[i].d) - ms(HB[i - 1].d) > 24 * 3600e3) { segs.push(cur); cur = []; }
          cur.push(HB[i]);
        }
        if (cur.length) segs.push(cur);
        const endDay = M.window.to_et.slice(0, 10);
        weeks = segs.map((seg) => {
          const fri = seg.find((x) => new Date(x.d.slice(0, 10) + 'T00:00:00Z').getUTCDay() === 5);
          return fri ? seg.filter((x) => x.d <= `${fri.d.slice(0, 10)} 16:00`) : [];
        }).filter((v) => v.length && v.at(-1).d.slice(0, 10) < endDay);
      } else if (D.week === 'premarket') {
        // 4회차부터 창은 «월요일 프리장(미 동부 04:00) ~ 금요일 16:00» 이다 — 대표 지시
        // «주가 변화 프리장부터»(2026-09-26). 한때 «일요일 선물 개장» 으로 바꿔 적었다가 지적받았다.
        // 과거 주도 같은 창으로 자른다. 1시간봉의 d 는 서머타임을 맞춘 미 동부 시각이어야 한다
        // (fetch-week.mjs 의 etStr). 월요일 04:00 봉이 없거나 금요일까지 닿지 않는 주는 뺀다.
        // 검증하는 그 주는 과거에 넣지 않는다.
        const byMon = new Map();
        for (const b0 of HB) {
          const dd = new Date(b0.d.slice(0, 10) + 'T00:00:00Z');
          const mo = new Date(dd); mo.setUTCDate(dd.getUTCDate() - ((dd.getUTCDay() + 6) % 7));
          const k = mo.toISOString().slice(0, 10);
          if (!byMon.has(k)) byMon.set(k, []); byMon.get(k).push(b0);
        }
        const startDay = M.window.from_et.slice(0, 10);
        weeks = [...byMon.entries()].filter(([k]) => k < startDay).map(([k, v]) => {
          const fr = new Date(k + 'T00:00:00Z'); fr.setUTCDate(fr.getUTCDate() + 4);
          const f = fr.toISOString().slice(0, 10);
          const s = v.filter((x) => x.d >= `${k} 04:00` && x.d <= `${f} 16:00`);
          return (s.length && s[0].d === `${k} 04:00` && s.at(-1).d.slice(0, 10) === f) ? s : [];
        });
      } else {
        const wk = new Map();
        for (const b0 of HB) {
          const dd = new Date(b0.d.slice(0, 10) + 'T00:00:00Z'), dw = dd.getUTCDay();
          if (dw === 0 || dw === 6) continue;
          const mo = new Date(dd); mo.setUTCDate(dd.getUTCDate() - (dw - 1));
          const k = mo.toISOString().slice(0, 10);
          if (!wk.has(k)) wk.set(k, []); wk.get(k).push(b0);
        }
        weeks = [...wk.values()];
      }
      const RQ = QUESTIONS.find((q) => q.id === (D.ref_id || M.question.id));
      const minBars = D.min_bars ?? 40;
      const vs = weeks.filter((v) => v.length >= minBars).map((v) => RQ.fn(buildCtx(v, []))).sort((x, y) => x - y);
      const qq = (p) => vs[Math.floor(vs.length * p)];
      cmp('분포 표본 수', vs.length, D.n);
      cmp('분포 중앙값', +qq(0.5).toFixed(1), D.median, 0.2);
      cmp('분포 10%', +qq(0.1).toFixed(1), D.p10, 0.2);
      cmp('분포 90%', +qq(0.9).toFixed(1), D.p90, 0.2);
      if (D.zero_weeks !== undefined) cmp('0 인 주 수', vs.filter((v) => v === 0).length, D.zero_weeks);
    } else if (M.question.dist) {
      warn('분포 주장 재계산', '--hist <시간봉json> 을 주면 다시 센다');
    }
  }
} else if (Math.abs(answerNum - M.numbers.mdd_pct) <= 0.1) ok('퀴즈 정답 보기', `${answer} ≈ ${M.numbers.mdd_pct}%`);
else bad('퀴즈 정답 보기', `${answer}`, `${M.numbers.mdd_pct}% 에 가장 가까운 보기`);

// ── 2-1. 사상 최고가 기준 재확인 (6회차부터) ─────────────────────────────────
// 질문이 «사상 최고가를 새로 쓴 봉» 이면 기준값(창 이전 최고가)이 틀리는 순간 답이 통째로 틀린다.
// 야후 연속물 일봉 10년으로 다시 재고, 나스닥100 지수(^NDX)가 같은 날 신고가를 썼는지 두 번째 출처로 본다.
if (M.question?.prior_high) {
  console.log(`
[2-1] 사상 최고가 기준 재확인 (야후 일봉 10년)`);
  try {
    const daily = async (s) => { const r = await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=1d&range=10y`, { headers: { 'User-Agent': UA } })).json();
      const x = r.chart.result[0], q = x.indicators.quote[0]; return x.timestamp.map((t, i) => ({ d: new Date(t * 1000).toISOString().slice(0, 10), h: q.high[i] })).filter((b) => b.h != null); };
    const start = M.window.from_et.slice(0, 10), end = M.window.to_et.slice(0, 10);
    const nq = await daily('NQ=F'), before = nq.filter((b) => b.d < start), mx = before.reduce((a, b) => (b.h > a.h ? b : a));
    cmp('창 이전 최고가(NQ=F 일봉)', mx.h, M.question.prior_high.value, 0.01);
    cmp('창 이전 최고가 날짜', mx.d, M.question.prior_high.et.slice(0, 10));
    const ndx = await daily('^NDX'); let m2 = Math.max(...ndx.filter((b) => b.d < start).map((b) => b.h)); const rec = [];
    for (const b of ndx.filter((b) => b.d >= start && b.d <= end)) if (b.h > m2) { rec.push(b.d); m2 = b.h; }
    cmp('나스닥100 지수도 신고가를 쓴 날', rec.join(','), (M.question.prior_high.ndx_record_days || []).join(','));
    // 화면·설명에 적은 날별 개수와 «최근 104주 중 신고가를 쓴 주» 도 다시 센다(손으로 적은 숫자라서).
    const PHv = M.question.prior_high;
    if (PHv.by_day) {
      let m = PHv.value; const got = {};
      for (const b of BARS) if (b.h > m) { m = b.h; got[b.d.slice(0, 10)] = (got[b.d.slice(0, 10)] || 0) + 1; }
      cmp('날별 신고가 5분봉', JSON.stringify(got), JSON.stringify(PHv.by_day));
    }
    if (PHv.record_weeks) {
      const mon = (d) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
      let mm = 0; const wk = new Map();
      for (const b of nq) { const k = mon(b.d); if (!wk.has(k)) wk.set(k, 0); if (b.h > mm) { mm = b.h; wk.set(k, wk.get(k) + 1); } }
      const keys = [...wk.keys()].filter((k) => k < start).slice(-PHv.record_weeks.n);
      cmp(`최근 ${PHv.record_weeks.n}주 중 신고가를 쓴 주`, keys.filter((k) => wk.get(k) > 0).length, PHv.record_weeks.weeks);
    }
  } catch (e) { bad('사상 최고가 재확인', `실패 — ${e.message}`, '야후 일봉'); }
}

// ── 2-1b. 주간 하락폭 순위의 바탕 다시 만들기 (7회차부터) ─────────────────────
// 매니페스트에 적은 과거 주간 등락률 목록을 1시간봉 파일로 다시 만들어 대조하고(같은 창 규칙),
// 나스닥100 지수(^NDX) 주간 종가로도 순위를 다시 센다(두 번째 출처).
if (M.question?.rank_basis) {
  console.log('\n[2-1b] 주간 하락폭 순위 바탕 재확인');
  const RB = M.question.rank_basis, hi2 = argv.indexOf('--hist');
  if (hi2 < 0) bad('순위 바탕', '--hist 가 없다', '1시간봉 파일');
  else {
    const HB2 = JSON.parse(fs.readFileSync(argv[hi2 + 1], 'utf8')), start = M.window.from_et.slice(0, 10), bm = new Map();
    for (const b0 of HB2) { const dd = new Date(b0.d.slice(0, 10) + 'T00:00:00Z'); const mo = new Date(dd); mo.setUTCDate(dd.getUTCDate() - ((dd.getUTCDay() + 6) % 7)); const k = mo.toISOString().slice(0, 10); if (!bm.has(k)) bm.set(k, []); bm.get(k).push(b0); }
    // rank_basis.from 이 있으면(예: «올해 중», 7회차) 그날 이후 주만 비교한다.
    const from = RB.from || '0000-00-00';
    const re = [...bm.entries()].filter(([k]) => k < start && k >= from).map(([k, v]) => { const f = new Date(k + 'T00:00:00Z'); f.setUTCDate(f.getUTCDate() + 4); const F = f.toISOString().slice(0, 10);
      const s = v.filter((x) => x.d >= `${k} 04:00` && x.d <= `${F} 16:00`); return (s.length >= 80 && s[0].d === `${k} 04:00` && s.at(-1).d.slice(0, 10) === F) ? { k, wp: (s.at(-1).c / s[0].o - 1) * 100 } : null; }).filter(Boolean);
    cmp('순위 바탕 주 수', re.length, RB.weeks.length);
    if (RB.down_days !== undefined) {
      // 그날 마지막 16:00 전 봉 종가(=16:00 가격)가 전날보다 낮은 날. 월요일은 직전 금요일과 비교한다.
      const c16 = (d) => { const S = HB2.filter((b) => b.d.startsWith(d) && b.d.slice(11) < '16:00'); return S.length ? S.at(-1).c : null; };
      const ds = [-3, 0, 1, 2, 3, 4].map((i) => { const x = new Date(start + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + i); return x.toISOString().slice(0, 10); });
      const cs = ds.map(c16); let n = 0; for (let i = 1; i < cs.length; i++) if (cs[i] != null && cs[i - 1] != null && cs[i] < cs[i - 1]) n++;
      cmp('전날보다 낮게 끝난 날(1시간봉)', n, RB.down_days);
    }
    const want = new Map(RB.weeks.map((w) => [w.k, w.wp]));
    const diff = Math.max(...re.map((w) => Math.abs(w.wp - (want.get(w.k) ?? 999))));
    diff <= 0.01 ? ok('순위 바탕 주간 등락률', `${re.length}주 모두 0.01%p 안 (최대 ${diff.toFixed(4)})`) : bad('순위 바탕 주간 등락률', `최대 차이 ${diff.toFixed(3)}%p`, '0.01%p 이하');
    if (RB.ndx) {
      try {
        const r = await (await fetch('https://query1.finance.yahoo.com/v8/finance/chart/%5ENDX?interval=1d&range=5y', { headers: { 'User-Agent': UA } })).json();
        const x = r.chart.result[0], q = x.indicators.quote[0], wk = new Map();
        x.timestamp.forEach((t, i) => { if (q.close[i] == null) return; const d = new Date(t * 1000); const mo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); mo.setUTCDate(mo.getUTCDate() - ((mo.getUTCDay() + 6) % 7)); wk.set(mo.toISOString().slice(0, 10), q.close[i]); });
        const ks = [...wk.keys()].sort(), ch = ks.slice(1).map((k, i) => ({ k, p: (wk.get(k) / wk.get(ks[i]) - 1) * 100 }));
        const me = ch.find((w) => w.k === start), past = ch.filter((w) => w.k < start && w.k >= from).slice(-RB.ndx.weeks);
        if (RB.from) cmp(`나스닥100 지수 비교 주 수(${RB.from} 부터)`, past.length, RB.ndx.weeks);
        cmp(`나스닥100 지수 순위(${RB.from ? RB.from + ' 부터 ' : '지난 '}${RB.ndx.weeks}주 중)`, 1 + past.filter((w) => w.p < me.p).length, RB.ndx.rank);
      } catch (e) { bad('나스닥100 지수 순위', `실패 — ${e.message}`, '야후 일봉'); }
    }
  }
}

// ── 2-1c. «몇 년 만의 하루 하락» 비교 자료 재확인 (9회차부터) ─────────────────
// 매니페스트에 적은 나스닥100 지수 일봉 목록(이번 주 날짜 전부 + min_p 이하 큰 하락)을 야후 ^NDX 일봉으로
// 다시 만들어 빠진 날·틀린 값이 없는지 보고, 나스닥100 선물 연속(NQ=F) 일봉으로 «마지막으로 더 크게 빠진 날» 을
// 다시 찾는다(두 번째 출처). 목록에서 하루만 빠져도 답(몇 년 만)이 통째로 바뀐다.
if (M.question?.drop_basis) {
  console.log(`\n[2-1c] 하루 하락 비교 자료 재확인 (야후 ^NDX · NQ=F 일봉)`);
  const DB = M.question.drop_basis;
  const daily = async (s) => { const u = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=1d&period1=${Math.floor(Date.parse(DB.from + 'T00:00:00Z') / 1000) - 10 * 86400}&period2=${Math.floor(Date.parse(M.window.to_et.slice(0, 10) + 'T00:00:00Z') / 1000) + 2 * 86400}`;
    const x = (await (await fetch(u, { headers: { 'User-Agent': UA } })).json()).chart.result[0], q = x.indicators.quote[0];
    const rows = x.timestamp.map((t, i) => ({ d: new Date(t * 1000).toISOString().slice(0, 10), c: q.close[i] })).filter((r) => r.c != null);
    return rows.slice(1).map((r, i) => ({ d: r.d, p: (r.c / rows[i].c - 1) * 100 })).filter((r) => r.d >= DB.from); };
  try {
    const days = [...new Set(BARS.map((b) => b.d.slice(0, 10)))];
    const N = await daily(DB.series || '^NDX');
    const want = N.filter((r) => days.includes(r.d) || (r.d < days[0] && r.p <= DB.min_p));
    const have = new Map(DB.days.map((r) => [r.d, r.p]));
    const miss = want.filter((r) => !have.has(r.d)), off = want.filter((r) => have.has(r.d) && Math.abs(have.get(r.d) - r.p) > 0.01);
    const extra = DB.days.filter((r) => !want.find((w) => w.d === r.d));
    (miss.length || off.length || extra.length)
      ? bad('비교 목록(야후 ^NDX 재수집)', `빠짐 ${miss.map((r) => r.d).join(',') || 0} · 값 다름 ${off.map((r) => r.d).join(',') || 0} · 남는 날 ${extra.map((r) => r.d).join(',') || 0}`, `${DB.from} 부터 ${DB.min_p}% 이하 전부 + 이번 주 ${days.length}일`)
      : ok('비교 목록(야후 ^NDX 재수집)', `${want.length}일 일치 (${DB.from} 부터 ${DB.min_p}% 이하 + 이번 주)`);
    const wk = N.filter((r) => days.includes(r.d)), w = wk.reduce((a, b) => (b.p < a.p ? b : a));
    const prev = N.filter((r) => r.d < w.d && r.p <= w.p).at(-1);
    cmp('이번 주 가장 큰 하루 하락(^NDX)', `${w.d} ${w.p.toFixed(2)}%`, `${DB.worst.d} ${DB.worst.p.toFixed(2)}%`);
    cmp('그보다 크게 빠진 마지막 날(^NDX)', prev ? prev.d : '없음', DB.prev.d);
    const F = await daily('NQ=F'), wf = F.filter((r) => days.includes(r.d)).reduce((a, b) => (b.p < a.p ? b : a));
    const pf = F.filter((r) => r.d < wf.d && r.p <= wf.p).at(-1);
    cmp('두 번째 출처 NQ=F — 그보다 크게 빠진 마지막 날', pf ? `${pf.d}` : '없음', DB.prev.d);
    console.log(`  · NQ=F 이번 주 가장 큰 하루 하락 ${wf.d} ${wf.p.toFixed(2)}% · 직전 더 큰 날 ${pf ? pf.d + ' ' + pf.p.toFixed(2) + '%' : '없음'}`);
  } catch (e) { bad('하루 하락 비교 자료', `재수집 실패 — ${e.message}`, '야후 일봉'); }
}

// 영어 줄은 26px 까지 줄여도 가로 968px 안에 들어와야 한다. 넘치면 말없이 잘린다.
// 2회차에서 88자짜리 훅이 "…above the ope…" 로 잘린 채 표지에까지 들어갔다.
// 글자 폭을 여기서 정확히 잴 수는 없으니 글자 수로 막는다(26px 기준 약 74자가 한계).
const EN_MAX = 72;
console.log(`\n[2-2] 영어 줄 길이(최대 ${EN_MAX}자)`);
for (const e of M.events) {
  if (!e.en) continue;
  if (e.en.length <= EN_MAX) ok(`사건${e.n} 영어 줄`, `${e.en.length}자`);
  else bad(`사건${e.n} 영어 줄`, `${e.en.length}자`, `${EN_MAX}자 이하`);
}

// ── 3. 사건별 등락률·순위를 독립 재계산 ──────────────────────────────────────
console.log(`\n[3] 사건별 반응 재계산`);
const chg = [];
for (let i = 1; i < BARS.length; i++) chg.push({ d: BARS[i].d, pct: (BARS[i].c / BARS[i - 1].c - 1) * 100 });
const ranked = [...chg].sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
const rank = new Map(ranked.map((x, i) => [x.d, i + 1]));
const byD = new Map(chg.map((x) => [x.d, x.pct]));
for (const e of M.events) {
  if (!byD.has(e.et)) { bad(`사건${e.n} 봉 존재`, '없음', e.et); continue; }
  cmp(`사건${e.n} 등락률(%)`, +byD.get(e.et).toFixed(3), e.pct, 0.001);
  cmp(`사건${e.n} 순위`, rank.get(e.et), e.rank);
  // 사건 색은 그 봉의 반응을 따른다 — |등락률| 0.05% 미만이면 노랑(hi), 상승이면 초록(up),
  // 하락이면 빨강(down). 2회차에서 +0.19% 짜리 사건이 노랑으로 나갈 뻔했는데 검사 항목이
  // 없어 49건 통과가 그걸 잡지 못했다. 그래서 여기에 넣는다.
  const p0 = byD.get(e.et);
  const want = Math.abs(p0) < 0.05 ? 'hi' : (p0 > 0 ? 'up' : 'down');
  cmp(`사건${e.n} 색`, want, e.color);
}

// ── 3-1. 훑었다는 기록이 있는지 (지침서 4-1 확인 목록) ─────────────────────
// 이 검사만 «만든 것» 이 아니라 «안 만든 것» 을 본다. 나머지 검사는 매니페스트에
// 적힌 사건을 대조할 뿐이라, 애초에 후보로 올리지 않은 것은 영원히 안 걸린다.
// 3회차 준비에서 경제 캘린더만 보고 기업 실적과 뉴스를 확인하지 않은 채
// «규칙대로 골랐다» 고 보고했다. 지침서 4장에서 그 두 규칙이 빠져 있었고,
// 빠진 걸 아무도 못 봤다. 훑었다는 사실 자체를 적게 하고, 없으면 막는다.
console.log(`\n[3-1] 확인 목록 (지침서 4-1)`);
{
  const need = {
    econ_calendar: '경제 캘린더 — 스냅샷 경로와 파싱한 행 수',
    earnings: '기업 실적 — 그 주 발표한 나스닥100 종목. 없으면 «없음» 과 확인 경로',
    news_scan: '뉴스 — 5분 변동 상위 10개를 훑은 결과',
    data_crosscheck: '주가 대조 — 어느 두 소스와 맞춰 봤는지',
  };
  const cov = M.coverage || {};
  for (const [k, what] of Object.entries(need)) {
    const v = cov[k];
    if (!v || String(v).trim().length < 10) bad(`확인 목록 ${k}`, what, v ? `너무 짧다: ${v}` : '없음');
    else ok(`확인 목록 ${k}`, String(v).slice(0, 60) + (String(v).length > 60 ? '…' : ''));
  }
  // 뉴스 훑기는 상위 10개를 실제로 다뤘는지까지 본다
  const ns = String(cov.news_scan || '');
  const hit = (ns.match(/\d{2}-\d{2} \d{2}:\d{2}/g) || []).length;
  if (cov.news_scan && hit < 10) bad('확인 목록 news_scan 항목 수', '상위 10개 시각을 각각 적어라 (MM-DD HH:MM)', `${hit}개만 적혀 있다`);
  else if (cov.news_scan) ok('확인 목록 news_scan 항목 수', `${hit}개 시각`);
}

// ── 3-2. 요약 표가 범위를 속이지 않는가 ────────────────────────────────────
// 요약 화면의 1~3위는 «고른 사건» 중 순위다. 그 주 5분봉 전체의 순위가 아니다.
// 2회차는 영어 줄이 «The three biggest reactions of the week» 이었고 그 표의
// 실제 주간 순위는 1·6·17위였다 — 틀린 채로 발행됐다. 3회차도 같은 줄이었고
// 3위 금리 결정은 주 전체로는 53위였다. 더구나 2.1초 앞 정답 화면이 같은 사건을
// 두고 «1,178개 중 3위» 라고 말해 두 화면이 서로 어긋났다.
// 주간 순위가 1,2,3 이 아니면 머리말이 «그 주 최대» 라고 주장해선 안 된다.
console.log(`\n[3-2] 요약 표 범위`);
{
  const S = M.summary;
  if (!S) bad('요약 표 범위', 'summary 블록에 범위와 머리말을 적어라', '없음');
  else if (S.kind === 'buytime') {
    // 15회차: 요약 표를 «언제 샀느냐»(그때 산 사람의 금요일 마감 수익)로 바꿨다 — 사건 1~3위가 0.01%p 안이라 뜻이 없었다.
    const C = BARS.at(-1).c, loI = BARS.reduce((a, b, i) => (b.l < BARS[a].l ? i : a), 0);
    const buy = { open: BARS[0].o, prelow_high: Math.max(...BARS.slice(0, loI).map((b) => b.h)), low: BARS[loI].l };
    S.rows.forEach((r, k) => {
      const p = (C / buy[r.basis] - 1) * 100;
      cmp(`요약 ${k + 1}줄 ${r.basis} 재계산`, +p.toFixed(2), r.pct, 0.005);
      cmp(`요약 ${k + 1}줄 화면 값`, M.copy.screen.rows[k][1], (r.pct >= 0 ? '+' : '') + r.pct.toFixed(2) + '%');
    });
    cmp('금요일 종가보다 낮게 끝난 봉', BARS.filter((b) => b.c < C).length, S.wins.n);
    cmp('봉 수(요약 문구)', BARS.length, S.wins.of);
  } else if (S.kind === 'roundtrip') {
    // 16회차: 주간 시가 → 저점 → 시가 회복에 걸린 시간. 질문 은행 backtostart 와 같은 두 봉으로 잰다.
    const lo = BARS.reduce((a, b, i) => (b.l < BARS[a].l ? i : a), 0), back = BARS.findIndex((b, i) => i > lo && b.c >= BARS[0].o);
    const span = (i, j) => { const m = (Date.parse(BARS[j].d.replace(' ', 'T') + 'Z') - Date.parse(BARS[i].d.replace(' ', 'T') + 'Z')) / 6e4; return `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`; };
    const wk = (BARS.at(-1).c / BARS[0].o - 1) * 100;
    [span(0, lo), span(lo, back), (wk >= 0 ? '+' : '') + wk.toFixed(2) + '%'].forEach((v, k) => cmp(`요약 ${k + 1}줄 ${S.rows[k].basis} 재계산`, v, M.copy.screen.rows[k][1]));
    const rise = (M.copy.screen.ansSub2.match(/([\d.]+)%/) || [])[1];
    if (rise) cmp('정답 둘째 줄 상승률(저점 → 시가)', ((BARS[0].o / BARS[lo].l - 1) * 100).toFixed(1), rise);
    cmp('저점 봉 · 회복 봉', `${BARS[lo].d} · ${BARS[back].d}`, `${S.low_et} · ${S.back_et}`);
  } else {
    const want = [...M.events].sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, 3);
    const same = S.rows && S.rows.length === 3 && S.rows.every((r, k) => r.tag === want[k].tag && Math.abs(r.pct - want[k].pct) < 1e-9);
    same ? ok('요약 표 행', S.rows.map((r) => `${r.tag} ${r.pct >= 0 ? '+' : ''}${r.pct}%`).join(' / '))
         : bad('요약 표 행', want.map((e) => `${e.tag} ${e.pct}%`).join(' / '), (S.rows || []).map((r) => `${r.tag} ${r.pct}%`).join(' / '));
    S.rows && S.rows.forEach((r, k) => cmp(`요약 ${k + 1}위 주간 순위`, want[k] ? want[k].rank : '없음', r.week_rank));
    const weekTrue = S.rows && S.rows.every((r, k) => r.week_rank === k + 1);
    // «scheduled events» 는 그 주 예정 발표 전부로 읽힌다. 4회차 검증에서 이 문장이 빠져나갔다(고른 6개 중인데).
    const claim = /of the week|week'?s (three )?biggest|scheduled events|그\s*주 (전체|최대)|이번\s*주 (전체|최대)/i;
    const heads = [S.ko || '', S.en || ''].join(' | ');
    if (!weekTrue && claim.test(heads)) {
      bad('요약 머리말 범위', `주간 순위가 ${S.rows.map((r) => r.week_rank).join('·')} 위다 — 머리말이 그 주 전체를 주장하면 안 된다`, heads);
    } else if (!S.ko || !S.en) {
      bad('요약 머리말 범위', 'ko·en 머리말을 둘 다 적어라', heads);
    } else {
      ok('요약 머리말 범위', `${S.ko} / ${S.en}`);
    }
  }
}

// 규칙 검사: 요일당 최소 1개
console.log(`\n[4] 사건 선정 규칙`);
const days = new Set(M.events.map((e) => e.et.slice(0, 10)));
// 주식시장 휴장일(window.closed_days)은 선물 봉이 09:30~ 에 있어도 거래일로 세지 않는다 — 12회차 추수감사절 목요일.
const CLOSED = new Set(M.window.closed_days || []);
const winDays = new Set(BARS.map((b) => b.d.slice(0, 10)).filter((d) => {
  return !CLOSED.has(d) && BARS.some((b) => b.d.startsWith(d) && b.d.slice(11) >= '09:30' && b.d.slice(11) <= '16:00');
}));
if (CLOSED.size) console.log(`  · 주식시장 휴장일 ${[...CLOSED].join(', ')} 은 거래일에서 뺀다(사건 없음이 맞다 — 지침 4장 7번)`);
cmp('사건이 있는 요일 수', days.size, winDays.size);
// 규칙: 「같은 조건이면 장중 우선」은 동점일 때의 우선순위지 필수 조건이 아니다.
// 그날 후보가 하나뿐이면 프리장이어도 정당하다. 그래서 실패가 아니라 확인 항목으로 남기고,
// 장 밖 사건에는 매니페스트에 사유(session_exception)를 적어 두게 한다.
for (const e of M.events) {
  const hhmm = e.et.slice(11);
  if (hhmm >= '09:30' && hhmm <= '16:00') { ok(`사건${e.n} 장중 발표`, hhmm); continue; }
  if (e.session_exception) ok(`사건${e.n} 장 밖 발표(사유 있음)`, `${hhmm} — ${e.session_exception}`);
  else bad(`사건${e.n} 장 밖 발표`, `${hhmm} · 사유 없음`, 'session_exception 에 그날 후보가 하나뿐인 이유를 적어라');
}
// 시장 사건(9회차부터). 캘린더 지표도 보도도 아닌 «그 봉의 움직임 자체»(예: 목요일 정규장 개장 투매)는
// 지침 4장 5·6번상 사건이 아니다. 대표가 예외로 넣은 경우만 받는다 — rule_exception 에 «대표» 결정과 이유가 있어야 한다.
for (const e of M.events.filter((x) => x.kind === 'market')) {
  const why = e.rule_exception || '';
  /대표/.test(why) && why.length > 30 ? ok(`사건${e.n} 시장 사건(대표 예외)`, why.slice(0, 80) + '…')
                                      : bad(`사건${e.n} 시장 사건`, '예외 사유 없음', 'rule_exception 에 대표 결정과 이유');
}
// 뉴스 사건(지침 4장 5번 · 2-8-1). 최초 보도 시각이 그 5분봉 안에 있어야 하고, 시각이 찍힌 출처가
// 둘 이상이어야 한다. 5회차에서 처음 넣었다 — 그전에는 뉴스 사건이 없어 검사도 없었다.
const etOfUtc = (u) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(u)).replace(',', '');
for (const e of M.events.filter((x) => x.kind === 'news')) {
  const N = e.news || {};
  const src = (N.sources || []).filter((s) => s.name && s.utc && s.url);
  const names = new Set(src.map((s) => s.name));
  if (names.size >= 2) ok(`사건${e.n} 뉴스 출처 수`, [...names].join(' · '));
  else { bad(`사건${e.n} 뉴스 출처 수`, `${names.size}곳`, '시각이 찍힌 출처 둘 이상(이름·utc·url)'); continue; }
  const first = src.map((s) => s.utc).sort()[0];
  cmp(`사건${e.n} 최초 보도 시각(미 동부)`, etOfUtc(first), N.first_report_et);
  const barEnd = new Date(Date.parse(e.et.replace(' ', 'T') + ':00Z') + 5 * 60e3).toISOString().slice(0, 16).replace('T', ' ');
  // 10회차: 보도가 선물이 쉬는 시간(미 동부 17:00~18:00)에 나오면 그 시각에 봉이 없다. 반응은 다시 열린 첫 봉에
  // 한꺼번에 담긴다(11/11 17:01 뉴욕타임스 · 17:30 월스트리트저널 → 18:00 봉). 그 봉이 정말 «쉰 뒤 첫 봉» 이고
  // 보도가 쉬는 사이에 있으며 news.halt_gap 에 사유가 있을 때만 받는다.
  const iBar = BARS.findIndex((b) => b.d === e.et);
  const prevEnd = iBar > 0 ? new Date(Date.parse(BARS[iBar - 1].d.replace(' ', 'T') + ':00Z') + 5 * 60e3).toISOString().slice(0, 16).replace('T', ' ') : null;
  if (N.first_report_et >= e.et && N.first_report_et < barEnd) ok(`사건${e.n} 보도가 그 봉 안`, `${N.first_report_et} ∈ [${e.et}, ${barEnd})`);
  else if (N.halt_gap && prevEnd && prevEnd < e.et && N.first_report_et >= prevEnd && N.first_report_et < e.et)
    ok(`사건${e.n} 보도가 장 쉬는 사이`, `${N.first_report_et} ∈ [${prevEnd}, ${e.et}) — 다시 열린 첫 봉에 반영 · ${String(N.halt_gap).slice(0, 50)}…`);
  else bad(`사건${e.n} 보도가 그 봉 안`, N.first_report_et, `[${e.et}, ${barEnd})${prevEnd && prevEnd < e.et ? ` 또는 쉰 구간 [${prevEnd}, ${e.et}) + news.halt_gap 사유` : ''}`);
  const later = src.filter((s) => s.utc !== first && Date.parse(s.utc) - Date.parse(first) <= 15 * 60e3);
  if (later.length) ok(`사건${e.n} 시각을 받쳐 주는 별도 보도`, later.map((s) => `${s.name} ${etOfUtc(s.utc).slice(11)}`).join(' · '));
  else bad(`사건${e.n} 시각을 받쳐 주는 별도 보도`, '없음', '최초 보도 15분 안의 다른 출처');
}

// ── 5. 트레이딩이코노믹스 캘린더로 별표·실제값·예상값 대조 ────────────────────
const FXS = M.calendar_source === 'fxstreet';
console.log(`\n[5] ${FXS ? 'FXStreet' : '트레이딩이코노믹스'} 캘린더 대조`);
const d1 = M.window.from_et.slice(0, 10), d2 = M.window.to_et.slice(0, 10);
let CAL = null;   // 캘린더 파싱 결과 (6장에서 재사용)
// 사건이 가리키는 캘린더 항목 이름. 10회차부터 FXStreet 를 쓰면 cal_event 에 적는다(9회차까지는 te_event).
const evKey = (e) => e.cal_event || e.te_event;
try {
  const table = new Map();
  const all = [];
  let outOfRange = 0;
  if (FXS) {
    // 10회차(2026-11-14): 트레이딩이코노믹스가 지난 주 일정을 안 내주게 돼(받기 요청에 보안 확인 페이지)
    // 대표 결정으로 FXStreet 공개 캘린더 API 로 바꿨다. 지난 날짜도 실제값까지 다시 준다 — 그래서 매번 다시 받아 대조하고,
    // 막히면 제작 때 저장한 원본 응답(calendar_snapshot)으로 대조한다. 등급은 volatility HIGH=3 · MEDIUM=2 · 그 밖=1.
    let rows = null;
    try {
      const nx = new Date(d2 + 'T00:00:00Z'); nx.setUTCDate(nx.getUTCDate() + 1);
      const r = await fetch(`https://calendar-api.fxstreet.com/en/api/v1/eventDates/${d1}T00:00:00Z/${nx.toISOString().slice(0, 10)}T06:00:00Z`,
        { headers: { Origin: 'https://www.fxstreet.com', Referer: 'https://www.fxstreet.com/', 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      rows = (await r.json()).filter((x) => String(x.countryCode).toUpperCase() === 'US');
      console.log(`  · FXStreet 다시 받음 · 미국 ${rows.length}건`);
    } catch (e1) {
      if (!M.calendar_snapshot || !fs.existsSync(M.calendar_snapshot)) throw new Error(`BLOCKED:FXStreet ${e1.message} · 사본 없음`);
      rows = JSON.parse(readText(M.calendar_snapshot)).events;
      console.log(`  ⚠ FXStreet 를 다시 못 받아(${e1.message}) 제작 시점 사본으로 대조한다 — ${M.calendar_snapshot}`);
    }
    const etFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    const fmtV = (v, unit) => (v == null ? '' : `${v}${unit === '%' ? '%' : ''}`);
    for (const x of rows) {
      const et = etFmt.format(new Date(x.dateUtc)).replace(',', '');
      const day = et.slice(0, 10);
      if (day < d1 || day > d2) { outOfRange++; continue; }
      const vol = String(x.volatility || '').toUpperCase();
      const rec = { name: x.name, day, at: x.isAllDay ? '' : et, stars: vol === 'HIGH' ? 3 : vol === 'MEDIUM' ? 2 : 1,
        actual: fmtV(x.actual, x.unit), previous: fmtV(x.previous, x.unit), consensus: fmtV(x.consensus, x.unit),
        // 직전값이 발표 때 고쳐지면 previous 는 옛 값, revised 가 새 값이다(10회차 기존주택 판매 +1.5% → +1.0%).
        revised: fmtV(x.revised, x.unit) };
      // 같은 이름이 한 주에 여러 번 나온다(연준 인사 연설). 시각까지 붙인 열쇠로도 찾을 수 있게 둘 다 넣는다.
      if (!table.has(x.name)) table.set(x.name, rec);
      table.set(`${x.name}@${et}`, rec);
      all.push(rec);
    }
  } else {
  const resp = await fetch(`https://tradingeconomics.com/united-states/calendar?d1=${d1}&d2=${d2}`,
    { headers: { 'User-Agent': UA } });
  let html = await resp.text();
  if (!resp.ok || /Host not in allowlist/.test(html)) {
    throw new Error(`BLOCKED:${resp.status} ${html.slice(0, 120)}`);
  }
  // 사이트가 대상 주를 안 주면(지난 주는 GET 으로 못 받는다) 제작 시점에 받아 둔 스냅샷을 쓴다.
  // 스냅샷은 사이트가 준 원본 HTML 이지 우리가 만든 값이 아니다. 다만 실시간 재조회보다
  // 증거력이 약하므로 그 사실을 반드시 화면에 남긴다.
  if (!new RegExp(`class='\\s*${d1}'`).test(html) && M.calendar_snapshot && fs.existsSync(M.calendar_snapshot)) {
    html = readText(M.calendar_snapshot);
    console.log(`  ⚠ 사이트가 대상 주를 주지 않아 제작 시점 스냅샷으로 대조한다 — ${M.calendar_snapshot}`);
  }
  const rows = html.split(/<tr\s+data-url=/).slice(1);
  for (const r0 of rows) {
    const r = r0.replace(/\s+/g, ' ');
    const name = (r.match(/data-event="([^"]*)"/) || [])[1];
    const imp = (r.match(/calendar-date-(\d)/) || [])[1];
    const day = (r.match(/class='\s*(\d{4}-\d{2}-\d{2})'/) || [])[1];
    // 캘린더가 찍는 시각은 협정세계시다(동부 08:30 → 12:30 PM). 같은 시각에 걸린
    // 지표들을 한 사건으로 묶으려면 이 값이 필요하다.
    const tm = (r.match(/calendar-date-\d"?>\s*([\d:]+\s*[AP]M)/) || [])[1];
    if (!name || !imp) continue;
    // 트레이딩이코노믹스는 GET 의 d1/d2 를 무시하고 현재 주를 돌려줄 때가 있다.
    // 행에 찍힌 날짜를 확인하지 않으면 다른 주의 값과 대조하게 된다 — 실제로 그런 적이 있다.
    if (!day || day < d1 || day > d2) { outOfRange++; continue; }
    const get = (id) => { const m = r.match(new RegExp(`id='${id}'[^>]*>([^<]*)<`)); return m ? m[1].trim() : ''; };
    const rec = { name, day, at: tm ? `${day} ${tm}` : '', stars: +imp,
      actual: get('actual'), previous: get('previous'), consensus: get('consensus') };
    table.set(name, rec);
    all.push(rec);
  }
  }   // 트레이딩이코노믹스 갈래 끝
  CAL = table;   // 아래 6장에서 «값이 없는 사건» 을 캘린더로 확인할 때 쓴다
  if (table.size === 0) {
    throw new Error(outOfRange > 0
      ? `RANGE:대상 주(${d1}~${d2}) 행이 하나도 없다. 받은 ${outOfRange}건은 전부 다른 날짜다`
      : '캘린더 행을 하나도 파싱하지 못했다 (페이지 구조 변경 의심)');
  }
  console.log(`  · 캘린더 ${table.size}건 파싱`);
  for (const e of M.events) {
    if (e.kind === 'news') { ok(`사건${e.n} 캘린더 항목`, '뉴스 사건 — 캘린더 대신 [4] 에서 출처·시각 확인'); continue; }
    if (e.kind === 'market') { ok(`사건${e.n} 캘린더 항목`, '시장 사건 — 캘린더 항목 없음, [4] 에서 대표 예외 확인'); continue; }
    const row = table.get(evKey(e));
    // 캘린더가 발표일을 다른 주로 잘못 올린 경우(16회차 소비자신뢰지수 — 12/22 발표인데 FXStreet 는 12/29 로 적음).
    // cal_missing 에 사유 · 잘못 적힌 날(listed_on) · 시각이 찍힌 통신사 2곳 이상이 있고, 그 시각이 사건 봉 안에서 시작할 때만 경고로 넘긴다.
    if (!row && e.cal_missing?.listed_on && e.cal_missing.reason) {
      const src = (e.cal_missing.sources || []).filter((s) => s.name && s.url && s.utc), first = src.map((s) => s.utc).sort()[0];
      const gap = first ? Date.parse(etOfUtc(first).replace(' ', 'T') + 'Z') - Date.parse(e.et.replace(' ', 'T') + 'Z') : NaN;
      if (src.length >= 2 && gap >= 0 && gap < 3e5) warn(`사건${e.n} 캘린더 발표일이 다름`, `캘린더 ${e.cal_missing.listed_on} · 실제 ${e.et} — 통신사 ${src.length}곳으로 확인`);
      else bad(`사건${e.n} 캘린더 항목`, `시각이 찍힌 출처 ${src.length}곳 · 첫 보도 ${first}`, '출처 2곳 이상, 첫 보도가 사건 봉 안');
      continue;
    }
    if (!row) { bad(`사건${e.n} 캘린더 항목`, '없음', evKey(e).split("@")[0]); continue; }
    cmp(`사건${e.n} 별표`, row.stars, e.stars);
    // 캘린더에 항목은 있는데 값이 통째로 비어 있는 경우(12회차 FXStreet 소비자신뢰지수 — 발표됐는데 실제·예상·직전값이 null).
    // 값을 지어내지 않도록 매니페스트 cal_missing({reason, sources: 통신사 2곳 이상 {name, utc, url}})이 있을 때만 경고로 넘긴다.
    if (!row.actual && !row.consensus && !row.previous && e.actual) {
      const CM = e.cal_missing;
      if (!CM || !CM.reason) { bad(`사건${e.n} 실제값`, '캘린더 값이 비어 있다', 'cal_missing 에 사유와 출처를 적어라'); continue; }
      const srcN = (CM.sources || []).filter((s) => s.name && s.url).length;
      if (srcN < 2) { bad(`사건${e.n} 값 출처`, `${srcN}곳`, '캘린더가 비었으면 통신사 2곳 이상'); continue; }
      warn(`사건${e.n} 캘린더 값 비어 있음`, `실제 ${e.actual} · ${e.compare_field} ${e.compare} 는 통신사 ${srcN}곳으로 확인 — ${CM.reason}`);
      continue;
    }
    // FXStreet 는 고용처럼 천 단위로 내는 값에 단위를 안 붙인다(ADP 76 = 7.6만 명). 매니페스트 cal_scale:'K' 인 사건만
    // 캘린더 값 끝에 K 를 붙여 대조한다(13회차부터). 사건마다 적어야 하므로 다른 지표 값이 말없이 바뀌지 않는다.
    // 10억 달러 단위 값(소비자 신용 6.15 = 61.5억 달러)은 cal_scale:'B' 로 같은 방식(14회차부터).
    if (e.cal_scale === 'K' || e.cal_scale === 'B') for (const k of ['actual', 'previous', 'consensus', 'revised']) if (row[k] && !/[KMB%]$/.test(row[k])) row[k] = `${row[k]}${e.cal_scale}`;
    cmp(`사건${e.n} 실제값`, row.actual, e.actual);
    // 기자회견·연설은 발표값이 없어 비교 필드도 비어 있다. 6장에서 캘린더가 정말로
    // 비어 있는지 따로 확인하므로 여기서는 건너뛴다.
    if (e.compare_field) cmp(`사건${e.n} ${e.compare_field}`, row[e.compare_field], e.compare);
    else ok(`사건${e.n} 비교값`, '발표값 없는 사건 — 6장에서 확인');
  }

  // ── 5-1. 같은 시각에 여러 지표가 걸렸을 때 대표를 제대로 골랐는지 ──────────
  // 지침서 4장 3번. 최고 등급이 여럿이면 예상을 벗어난 것을 대표로 쓴다.
  // 2회차 금요일 협정세계시 12:30 에 ★★★ 네 건이 동시에 걸렸고 그중 예상을
  // 벗어난 건 근원 소비자물가 전월비 하나뿐이었다. 그때는 규칙이 없어 제작자
  // 판단으로 골랐다 — 다음 회차에서 달라지지 않도록 기계가 본다.
  const num = (v) => { const m = String(v).match(/-?[\d.]+/); return m ? parseFloat(m[0]) : null; };
  for (const e of M.events) {
    if (e.kind === 'news' || e.kind === 'market') continue;
    const row = table.get(evKey(e));
    if (!row || !row.at) continue;
    const group = all.filter((r) => r.at === row.at);
    const maxStars = Math.max(...group.map((r) => r.stars));
    if (row.stars < maxStars) {
      bad(`사건${e.n} 대표 등급`, `같은 시각 최고 등급은 ★${maxStars}`, `★${row.stars}`);
      continue;
    }
    const top = group.filter((r) => r.stars === maxStars);
    if (top.length === 1) { ok(`사건${e.n} 같은 시각 묶음`, `★${maxStars} 단독`); continue; }
    const missed = top.filter((r) => r.consensus && r.actual && r.actual !== r.consensus);
    if (missed.length > 0) {
      if (!missed.some((r) => r.name === evKey(e).split("@")[0])) {
        bad(`사건${e.n} 대표 선정`, `예상을 벗어난 ${missed.map((r) => r.name).join(' / ')} 중에서 골라야 한다`,
          `${evKey(e).split("@")[0]}(예상대로 나옴)`);
        continue;
      }
      if (missed.length > 1 && !e.tiebreak) {
        bad(`사건${e.n} 타이브레이크 사유`, `예상을 벗어난 게 ${missed.length}건이다 — tiebreak 에 고른 근거를 적어라`,
          '없음');
        continue;
      }
      ok(`사건${e.n} 대표 선정`, `★${maxStars} ${top.length}건 중 예상을 벗어난 ${missed.length}건 — 대표 맞음`);
    } else {
      // 예상을 벗어난 게 하나도 없다(전부 예상과 같거나, 국채 입찰처럼 애초에 예상치가 없다).
      // 이때는 직전값에서 가장 많이 움직인 것을 대표로 쓴다.
      const why0 = top.every((r) => !r.consensus) ? '예상치 없음' : '전부 예상대로';
      // 단위가 서로 다르면(% 와 만 채) 움직인 정도를 비교할 수 없다. 사람이 고르고 사유를 적는다.
      const unit = (v) => (String(v).match(/[%KMB]|만|억/) || [''])[0];
      const units = new Set(top.map((r) => unit(r.actual)));
      if (units.size > 1) {
        if (!e.tiebreak) { bad(`사건${e.n} 대표 선정`, `단위가 다른 ★${maxStars} ${top.length}건이라 tiebreak 에 사람이 고른 근거가 있어야 한다`, '사유 없음'); continue; }
        ok(`사건${e.n} 대표 선정`, `단위가 달라 기계 비교 불가 — tiebreak 사유로 확인`);
      } else {
        const moved = top.map((r) => ({ r, d: Math.abs((num(r.actual) ?? 0) - (num(r.previous) ?? 0)) }));
        const best = moved.reduce((a, b) => (b.d > a.d ? b : a));
        // 동률이면 규칙으로 못 가른다. 0.17000000000000037 과 0.17000000000000015 의
        // 차이로 승자를 정하면 안 된다 — 사람이 고르고 사유를 남긴 것을 인정한다.
        const tied = moved.filter((x) => Math.abs(x.d - best.d) < 1e-9);
        if (tied.length > 1) {
          if (!e.tiebreak) { bad(`사건${e.n} 대표 선정`, `직전값 변동이 ${tied.length}건 동률(${best.d.toFixed(3)})이라 규칙으로 못 가른다 — tiebreak 에 사람이 고른 근거를 적어라`, '사유 없음'); continue; }
          if (!tied.some((x) => x.r.name === evKey(e).split("@")[0])) {
            bad(`사건${e.n} 대표 선정`, `동률인 ${tied.map((x) => x.r.name).join(' / ')} 중에서 골라야 한다`, evKey(e).split("@")[0]); continue;
          }
          ok(`사건${e.n} 대표 선정`, `★${maxStars} ${top.length}건 ${why0} · 직전값 변동 ${best.d.toFixed(3)} 동률 — tiebreak 사유로 확인`);
        } else if (best.r.name !== evKey(e).split("@")[0]) {
          bad(`사건${e.n} 대표 선정`, `${why0} 이니 직전값에서 가장 많이 움직인 ${best.r.name} 를 써야 한다`,
            evKey(e).split("@")[0]);
          continue;
        } else {
          ok(`사건${e.n} 대표 선정`, `★${maxStars} ${top.length}건 ${why0} — 직전값 변동 최대 선택`);
        }
      }
    }
    if (!e.tiebreak) bad(`사건${e.n} 타이브레이크 사유`, '같은 시각 최고 등급이 여럿이면 tiebreak 를 적어라', '없음');
    else ok(`사건${e.n} 타이브레이크 사유`, e.tiebreak.slice(0, 40) + '…');
  }
} catch (err) {
  fails++;
  if (err.message.startsWith('RANGE:')) {
    console.log(`  ⛔ ${err.message.slice(6)}`);
    console.log('     트레이딩이코노믹스는 지난 주 구간을 GET 으로 주지 않는다(항상 현재 주부터 돌려준다).');
    console.log('     → 캘린더 HTML 은 그 주가 끝난 직후 제작 단계에서 받아 두고,');
    console.log('        검증은 지표별 페이지(예: /united-states/non-manufacturing-pmi)에서 확인한다.');
    console.log('     대조하지 못한 항목은 통과가 아니다.');
  } else if (err.message.startsWith('BLOCKED:')) {
    console.log(`  ⛔ 캘린더에 접속하지 못했다 — ${err.message.slice(8)}`);
    console.log('     이 세션의 네트워크 허용 목록에 tradingeconomics.com 이 없다.');
    console.log('     클로드 환경 편집 > 접속 가능 사이트에 추가해야 별표·실제값·예상값을 대조할 수 있다.');
    console.log('     대조하지 못한 항목은 통과가 아니다. 사람이 캘린더를 직접 열어 확인하거나');
    console.log('     허용 목록을 고친 뒤 다시 돌린다.');
  } else {
    console.log(`  ❌ 캘린더 대조 실패: ${err.message}`);
  }
}

// ── 6. 화면 문구가 그 숫자를 실제로 담고 있는지 ──────────────────────────────
console.log(`\n[6] 화면 문구와 숫자 일치`);
// 캘린더는 162K·7.271M 로, 화면은 16.2만·727만 으로 쓴다. 같은 값인지 보려면 단위를 맞춰야 한다.
const toNum = (raw) => {
  // «천» 은 13회차부터(비농업 고용 -6천 명 — 만 단위로는 -0.6만이 된다).
  const m = String(raw).match(/(-?[\d.,]+)\s*([KMB만억천%]?)/);
  if (!m) return null;
  const v = parseFloat(m[1].replace(/,/g, ''));
  if (Number.isNaN(v)) return null;
  const mul = { K: 1e3, M: 1e6, B: 1e9, '천': 1e3, '만': 1e4, '억': 1e8 }[m[2]] || 1;
  return v * mul;
};
const near = (a, b) => a != null && b != null && Math.abs(a - b) <= Math.max(Math.abs(b) * 0.005, 1e-9);
const lineHas = (line, want) => {
  const w = toNum(want);
  for (const tok of line.match(/-?[\d.,]+\s*[KMB만억천]?/g) || []) if (near(toNum(tok), w)) return true;
  return false;
};
for (const e of M.events) {
  // 기자회견·연설처럼 애초에 발표값이 없는 사건이 있다. 그런 사건은 숫자 대조를 할 수 없다.
  // 다만 «값이 없다» 를 매니페스트가 스스로 주장하게 두면 숫자 검사를 피하는 구멍이 된다.
  // 그래서 캘린더 원본에 정말로 실제값·예상값·직전값이 전부 비어 있는지 확인하고 넘어간다.
  if (e.kind === 'news') { ok(`사건${e.n} 값 없음`, '뉴스 사건 — 발표값이 없다. 출처·시각은 [4]'); continue; }
  if (e.kind === 'market') { ok(`사건${e.n} 값 없음`, '시장 사건 — 발표값이 없다. 예외 사유는 [4]'); continue; }
  if (!e.actual && !e.compare) {
    if (!e.no_value) { bad(`사건${e.n} 값 없음`, '실제값·비교값이 비어 있다', 'no_value 에 사유를 적어라'); continue; }
    const row = CAL && CAL.get(evKey(e));
    if (!row) { warn(`사건${e.n} 값 없음`, `캘린더로 확인하지 못했다 — ${e.no_value}`); continue; }
    if (row.actual || row.consensus || row.previous) {
      bad(`사건${e.n} 값 없음`, `캘린더에 값이 있다 (실 ${row.actual} / 예 ${row.consensus} / 직전 ${row.previous})`, '값이 있으면 화면에 적어라');
    } else {
      ok(`사건${e.n} 값 없음`, `캘린더도 비어 있다 — ${e.no_value}`);
    }
    continue;
  }
  lineHas(e.l1, e.actual) ? ok(`사건${e.n} 첫 줄에 실제값`, `${e.l1} ← ${e.actual}`)
                          : bad(`사건${e.n} 첫 줄에 실제값`, e.l1, e.actual);
  lineHas(e.l2, e.compare) ? ok(`사건${e.n} 둘째 줄에 비교값`, `${e.l2} ← ${e.compare}`)
                           : bad(`사건${e.n} 둘째 줄에 비교값`, e.l2, e.compare);
}

// ── 7. 영상 타임라인 산술 ────────────────────────────────────────────────────
console.log(`\n[7] 타임라인 산술`);
const S = M.video.sections, order = ['hook', 'replay', 'answer', 'summ'];
let contiguous = true;
for (let i = 1; i < order.length; i++) if (S[order[i]][0] !== S[order[i - 1]][1]) contiguous = false;
contiguous ? ok('구간 연속', order.map((k) => S[k].join('~')).join(' ')) : bad('구간 연속', '끊김', '앞 구간 끝 = 뒤 구간 시작');
cmp('전체 길이', S.summ[1], M.video.duration, 0.001);
// 예전 검사는 (a-b)-((a-b)-c) === c 라는 항등식이라 무엇도 검증하지 않았다.
// 이제 scene.js 에 박힌 실제 상수를 읽어 매니페스트와 대조한다.
const sceneCandidates = [
  process.env.SCENE_JS,
  srtDir && path.join(srtDir, 'scene.js'),
].filter(Boolean).filter((f) => fs.existsSync(f));
if (sceneCandidates.length === 0) {
  console.log('  ⛔ scene.js 를 못 찾아 훅 정지 시간을 대조하지 못했다 (SCENE_JS 로 경로를 주면 된다)');
  fails++;
} else {
  const src = readText(sceneCandidates[0]);
  const hh = src.match(/const\s+HOOK_HOLD\s*=\s*([\d.]+)/);
  const hk = src.match(/const\s+HOOK\s*=\s*\[\s*([\d.]+)\s*,\s*([\d.]+)\s*\]/);
  hh ? cmp('훅 정지 시간(scene.js)', +hh[1], M.video.hook_hold, 0.001)
     : bad('훅 정지 시간', 'HOOK_HOLD 상수를 못 찾음', M.video.hook_hold);
  if (hk) cmp('훅 구간(scene.js)', `${+hk[1]}~${+hk[2]}`, `${S.hook[0]}~${S.hook[1]}`);
}
const replayTotal = S.replay[1] - S.replay[0];
const drawT = replayTotal - M.video.hold * M.events.length;
drawT > 0 ? ok('되감기 그리기 시간', `${drawT.toFixed(2)}초`) : bad('되감기 그리기 시간', `${drawT.toFixed(2)}초`, '0보다 커야 한다');

// ── 8. 자막 구간이 사건 정지 시각과 맞는지 ───────────────────────────────────
if (srtDir) {
  console.log(`\n[8] 자막 구간 대조`);
  const idxOf = (et) => BARS.findIndex((b) => b.d === et);
  const N = BARS.length - 1;
  // 사건이 화면에 머무는 시간을 고르게 맞추느라 정지 시간이 사건마다 다르다.
  // 그 배분은 매니페스트 video.holds 가 갖고 있다(mkmanifest 가 정한다).
  const HS = M.video.holds || M.events.map(() => M.video.hold);
  cmp('정지 시간 합계', +HS.reduce((a2, b2) => a2 + b2, 0).toFixed(2), +(M.video.hold * M.events.length).toFixed(2), 0.02);
  if (HS.some((h) => h < 0.6)) bad('정지 시간 바닥', Math.min(...HS), '0.6초 이상');
  else ok('정지 시간 바닥', `${Math.min(...HS).toFixed(2)}초`);
  const holds = []; let prev = 0, t = 0;
  M.events.forEach((e, k) => { const i = idxOf(e.et); t += (i - prev) / N * drawT; holds.push(S.replay[0] + t); t += HS[k]; prev = i; });
  // 사건 하나가 화면에 머무는 시간이 너무 짧으면 두 줄을 못 읽는다
  const shown = holds.map((h, k) => (k < holds.length - 1 ? holds[k + 1] : S.replay[1]) - h);
  const minShown = Math.min(...shown);
  // 8회차: 대표가 «사건마다 같은 정지 시간» 을 골랐고(2026-10-31), 붙은 사건은 2.4초를 못 채운다는 걸 알고 정했다.
  // 그런 회차는 매니페스트 video.min_shown_exception 에 결정과 실제 최소값을 적어야 경고로 넘어간다.
  const EX = M.video.min_shown_exception;
  if (minShown >= 2.4) ok('사건 노출 최소', `${minShown.toFixed(2)}초`);
  else if (M.video.hold_mode === 'equal' && EX?.reason && Math.abs(EX.value - minShown) <= 0.02)
    warn('사건 노출 최소', `${minShown.toFixed(2)}초 — 기준 2.4초 미달, 대표 결정: ${EX.reason}`);
  else bad('사건 노출 최소', `${minShown.toFixed(2)}초`, '2.4초 이상');
  const want = [S.hook[0], S.hook[1], ...holds.slice(1), S.answer[0], S.summ[0], S.summ[1]];
  for (const f of fs.readdirSync(srtDir).filter((f) => f.endsWith('.srt'))) {
    const body = readText(path.join(srtDir, f));
    const cues = [...body.matchAll(/(\d\d):(\d\d):(\d\d),(\d\d\d) --> (\d\d):(\d\d):(\d\d),(\d\d\d)/g)];
    if (cues.length !== want.length - 1) { bad(`${f} 자막 개수`, cues.length, want.length - 1); continue; }
    let allOk = true;
    cues.forEach((m, i) => {
      const st = +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000;
      const en = +m[5] * 3600 + +m[6] * 60 + +m[7] + +m[8] / 1000;
      if (Math.abs(st - want[i]) > 0.05 || Math.abs(en - want[i + 1]) > 0.05) allOk = false;
    });
    allOk ? ok(`${f} 구간`, `${cues.length}개 모두 사건 정지 시각과 일치`)
          : bad(`${f} 구간`, '어긋남', want.map((x) => x.toFixed(2)).join(' / '));

    // 구간(시각)만 보면 본문이 틀려도 통과한다. 3회차에서 슈미트 직함을 화면·매니페스트·
    // 발행문구에서 지웠는데 자막 생성기의 문자열 배열만 남아 «연준 슈미트 위원 연설» 이
    // 자막으로 나갈 뻔했고, 검사 111건이 전부 통과했다 — 본문을 안 봤기 때문이다.
    // 사건 자막 큐(훅 다음부터 사건 수만큼)가 매니페스트 문구를 담고 있는지 본다.
    const blocks = body.trim().split(/\n\s*\n/).map((b) => b.split('\n').slice(2).join(' '));
    const ko = /\.ko\./.test(f);
    let textOk = true, firstBad = '';
    M.events.forEach((e, k) => {
      const cue = blocks[k + 1] || '';
      const need = ko ? [e.l1, e.l2] : [e.en];
      for (const w of need) {
        // 자막은 끝의 마침표를 떼고, 영어는 쉼표로 두 줄로 나눈다 — 글자만 보고 비교한다
        const norm = (x) => String(x).replace(/[.,·\s]/g, '');
        if (!norm(cue).includes(norm(w))) { textOk = false; if (!firstBad) firstBad = `사건${e.n}: 자막 «${cue}» 에 «${w}» 가 없다`; }
      }
    });
    textOk ? ok(`${f} 본문`, `사건 ${M.events.length}개 문구가 매니페스트와 일치`)
           : bad(`${f} 본문`, '매니페스트 문구를 그대로 담아야 한다', firstBad);
    // 9회차: 위 대조는 «매니페스트 문구가 들어 있나» 만 봐서, 번호 자리에 찍힌 «undefined» 와
    // 영어 자막 둘째 줄에 섞인 한국어를 둘 다 통과시켰다. 그 두 가지를 따로 본다.
    const junk = body.match(/undefined|NaN|null|\[object/);
    junk ? bad(`${f} 빈 값`, '없어야 한다', `«${junk[0]}» 가 찍혔다`) : ok(`${f} 빈 값`, 'undefined·NaN·null 없음');
    if (!ko) {
      const hangul = body.match(/[가-힣ㄱ-ㅎ①-⑳]+/);
      hangul ? bad(`${f} 한국어 섞임`, '영어 자막에 한글이 없어야 한다', `«${hangul[0]}»`) : ok(`${f} 한국어 섞임`, '없음');
    }
  }

  // 커밋된 생성기가 커밋된 자막을 그대로 만들어 내는가.
  // 3회차에서 srt2.mjs 의 대문자화를 고치고 자막을 다시 안 뽑아, 코드와 산출물이
  // 갈린 채 커밋됐다. 파일만 보면 멀쩡하고 검사도 통과하지만, 다음 회차에 자막을
  // 다시 뽑는 순간 다른 글자가 나온다. 산출물이 재현되지 않으면 발행하지 않는다.
  const gen = path.join(srtDir, 'srt2.mjs');
  if (fs.existsSync(gen)) {
    const before = fs.readdirSync(srtDir).filter((f) => f.endsWith('.srt'))
      .map((f) => [f, readText(path.join(srtDir, f))]);
    const r = spawnSync(process.execPath, [gen], { encoding: 'utf8', timeout: 60000 });
    if (r.status !== 0) {
      bad('자막 생성기 재현', '종료코드 0', `실패: ${(r.stderr || '').trim().slice(0, 120)}`);
    } else {
      const diff = before.filter(([f, b]) => readText(path.join(srtDir, f)) !== b);
      diff.length === 0
        ? ok('자막 생성기 재현', `${before.length}개 파일 바이트 일치`)
        : bad('자막 생성기 재현', '다시 돌리면 같은 자막이 나와야 한다', `${diff.map(([f]) => f).join(', ')} 가 달라진다 — 고친 뒤 자막을 다시 뽑아라`);
      // 검사 때문에 파일이 바뀌면 안 된다. 원래대로 되돌린다.
      before.forEach(([f, b]) => fs.writeFileSync(path.join(srtDir, f), b));
    }
  }
}

// ── [9] 고정 댓글 ────────────────────────────────────────────────────────────
// 1·2회차는 유튜브에 댓글 하나 없이 나갔다. 규칙이 없어서 빠진 것이지 판단해서
// 뺀 게 아니었다(지침서 8-1). 문구를 발행문구.md 에 두게 하고, 정답이 새는지
// 여기서 같이 본다. 문구를 API 호출에만 적으면 다음 회차에 또 빠진다.
if (srtDir) {
  console.log(`\n[9] 고정 댓글`);
  const docs = fs.readdirSync(srtDir).filter((f) => f.endsWith('.md'));
  if (docs.length === 0) {
    bad('발행문구 문서', `${srtDir} 안에 .md 한 개`, '문서를 못 찾았다');
  } else {
    const doc = readText(path.join(srtDir, docs[0]));
    const m = doc.match(/##\s*5-1\.[^\n]*\n+```\n([\s\S]*?)\n```/);
    if (!m) {
      bad('고정 댓글 문구', '발행문구.md 에 «## 5-1. 고정 댓글» 절과 코드블록',
        '없다 — 지침서 8-1 대로 댓글 문구를 문서에 적어라');
    } else {
      const body = m[1].trim();
      body.length > 0
        ? ok('고정 댓글 문구', `${body.split('\n')[0].slice(0, 40)}…`)
        : bad('고정 댓글 문구', '내용', '비어 있다');
      // 정답 노출 검사. 보기를 나란히 다시 제시하는 건 노출이 아니다 — 그게 질문이다.
      // 노출은 두 가지다: ① 정답만 적고 다른 보기는 안 적는 것(한쪽만 말하면 그게 답이다)
      // ② 다른 보기를 «아니었다» 로 지우는 것(보기가 2개면 소거법이 곧 정답이다).
      const ans = String(M.question?.answer_value || '').trim();
      const opts = (M.quiz?.options || []).map((x) => String(x).trim()).filter(Boolean);
      const norm = (x) => x.replace(/[\s·.,]/g, '');
      const nb = norm(body);
      const shown = opts.filter((o) => nb.includes(norm(o)));
      // 보기에 + 같은 정규식 기호가 들어 있으면(12회차 «+1.21%») 그대로 넣었을 때 검사기가 죽었다 — 글자 그대로 찾게 바꾼다.
      const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const elim = opts.filter((o) => new RegExp(`${esc(norm(o))}[가-힣]{0,4}(아니|없었|아닙)`).test(nb));
      if (elim.length > 0) {
        bad('고정 댓글 정답 노출', '소거법도 노출이다', `«${elim[0]}» 를 지우고 있다 — 보기가 ${opts.length}개다`);
      } else if (ans && nb.includes(norm(ans)) && shown.length < opts.length) {
        bad('고정 댓글 정답 노출', '정답만 따로 적지 않는다',
          `«${ans}» 는 있는데 «${opts.filter((o) => !nb.includes(norm(o))).join(', ')}» 는 없다`);
      } else {
        ok('고정 댓글 정답 노출', shown.length === opts.length
          ? `보기 ${opts.length}개를 나란히 제시 — 정답만 드러내지 않음`
          : (ans ? `«${ans}» 없음` : '정답 항목 없음 — 건너뜀'));
      }
      // 보기를 다시 제시했는지 (참여 유도)
      opts.length > 0 && shown.length === opts.length
        ? ok('고정 댓글 보기 제시', `보기 ${opts.length}개 모두 있음`)
        : bad('고정 댓글 보기 제시', '보기를 댓글에 다시 적는다',
            '없다 — 12초에 떠나는 시청자에게 고를 거리를 준다');
    }
  }
}

// ── [10]~[12] 검증 에이전트가 하던 일 — 1분 안에 기계로 (2026-09-26 대표 지시) ──────────────
// «똑같은 검증 결과물을 내되 시간은 1분 이내로.» 4회차 검증 에이전트는 두 번에 56분 · 94만 토큰을 썼다.
// 그 에이전트가 본 항목(영상 파일 · 발행문구 숫자와 문구 · 과거 1시간봉 재수집)을 여기서 잰다.
if (srtDir) {
  const { default: FF } = await import('ffmpeg-static');
  const files = fs.readdirSync(srtDir);
  const video = files.find((f) => /\.mp4$/i.test(f)), cover = files.find((f) => /^cover.*\.png$/i.test(f));
  console.log(`\n[10] 영상 파일`);
  if (!video) bad('영상 파일', '없음', `${srtDir} 안에 .mp4`);
  else {
    const V = path.join(srtDir, video);
    const run = (a) => spawnSync(FF, a, { maxBuffer: 1e9 });
    const info = run(['-hide_banner', '-i', V]).stderr.toString();
    const dur = (info.match(/Duration: (\d+):(\d+):([\d.]+)/) || []).slice(1).map(Number);
    const sec = dur.length ? dur[0] * 3600 + dur[1] * 60 + dur[2] : NaN;
    cmp('영상 길이(초)', +sec.toFixed(2), M.video.duration, 0.05);
    /1080x1920/.test(info) && /30 fps/.test(info) ? ok('화면 크기·프레임', '1080×1920 · 30fps')
      : bad('화면 크기·프레임', (info.match(/Video:.*$/m) || [''])[0].slice(0, 80), '1080×1920 · 30fps');
    const lo = run(['-hide_banner', '-i', V, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr.toString();
    const last = (re) => { const m = lo.match(re); return m ? +m[m.length - 1].match(/-?[\d.]+/)[0] : NaN; };
    const I = last(/I:\s+-?[\d.]+ LUFS/g), TP = last(/Peak:\s+-?[\d.]+ dBFS/g);
    Math.abs(I + 14) <= 0.5 && TP <= -1.4 ? ok('소리 크기', `${I} LUFS · 트루피크 ${TP} dBTP`)
      : bad('소리 크기', `${I} LUFS · ${TP} dBTP`, '−14±0.5 LUFS · −1.5 dBTP 이하');
    const bl = run(['-hide_banner', '-i', V, '-vf', 'blackdetect=d=0.1:pix_th=0.05', '-an', '-f', 'null', '-']).stderr.toString();
    /black_start/.test(bl) ? bad('검은 프레임', bl.match(/black_start:\S+/)[0], '없음') : ok('검은 프레임', '없음');
    // 첫 프레임 윗부분(결과 숫자)이 다 뜬 훅(4초)과 같은가 — 2·3회차는 0번 프레임이 기본 글꼴, 3회차까지는 «+0.00%» 였다
    const crop = (src, t) => run(['-v', 'error', '-i', src, ...(t === null ? [] : ['-ss', String(t)]), '-frames:v', '1',
      '-vf', 'crop=1000:560:40:120', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']).stdout;
    const mad = (a, b) => { let s = 0; const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) s += Math.abs(a[i] - b[i]); return n ? s / n : 999; };
    const d0 = mad(crop(V, 0), crop(V, 4.0));
    d0 < 4 ? ok('첫 프레임 윗부분 = 4초 훅', `평균 차이 ${d0.toFixed(2)}(0~255)`) : bad('첫 프레임 윗부분', `평균 차이 ${d0.toFixed(2)}`, '4초 훅과 같아야 한다(결과 숫자·글꼴)');
    if (cover) {
      const dc = mad(crop(path.join(srtDir, cover), null), crop(V, 4.0));
      dc < 4 ? ok('표지 = 4초 프레임', `평균 차이 ${dc.toFixed(2)}`) : bad('표지', `4초 프레임과 평균 차이 ${dc.toFixed(2)}`, '4초 프레임');
    } else bad('표지 파일', '없음', 'cover*.png');
  }

  console.log(`\n[11] 발행문구 — 숫자 · 정답 노출 · 금지 표현`);
  const mdf = files.find((f) => f.endsWith('.md'));
  const doc = mdf ? readText(path.join(srtDir, mdf)) : '';
  const block = (h) => (doc.match(new RegExp('##\\s*' + h + '[^\\n]*\\n+```\\n([\\s\\S]*?)\\n```')) || [])[1] || '';
  const title = (doc.match(/##\s*1\.[^\n]*\n+\*\*(.+?)\*\*/) || [])[1] || '';
  const desc = block('2\\.'), cap = block('5\\.'), cmt = block('5-1\\.');
  [['제목', title], ['설명', desc], ['인스타 캡션', cap], ['고정 댓글', cmt]].forEach(([k, v]) => (v ? ok(`${k} 있음`, `${v.length}자`) : bad(k, '없음', '발행문구.md 에 적는다')));
  const opts = (M.quiz?.options || []).map(String), ans = opts[(M.quiz?.answer_index || 0) - 1];
  if (ans) {
    title.includes(ans) ? bad('제목 정답 노출', title, `«${ans}» 가 없어야 한다`) : ok('제목 정답 노출', '없음');
    const c0 = cap.split('\n')[0] || '';
    c0.includes(ans) ? bad('캡션 첫 줄 정답 노출', c0, `«${ans}» 가 없어야 한다`) : ok('캡션 첫 줄 정답 노출', '없음');
  }
  // % 숫자와 «N개» 숫자는 매니페스트·재계산 값 가운데 하나여야 한다. 모르는 숫자가 나오면 옛 값이 남은 것이다.
  const wk = (M.numbers.week_pct >= 0 ? '+' : '') + M.numbers.week_pct.toFixed(2) + '%';
  const D = M.question?.dist || {};
  const norm = (x) => x.replace('−', '-');
  const allow = new Set([wk, wk.replace('+', ''), `${M.numbers.mdd_pct}%`, `${Math.abs(M.numbers.mdd_pct)}%`, ...opts,
    `${D.median}%`, `${D.p10}%`, `${D.p90}%`, '100%', '0%', '10%', '90%',   // 10%·90% 는 «하위 10%» 같은 분위 이름
    ...M.events.flatMap((e) => [`${e.pct >= 0 ? '+' : ''}${e.pct.toFixed(3)}%`, `${e.pct.toFixed(3)}%`, `${Math.abs(e.pct).toFixed(3)}%`,
      ...([e.l1, e.l2, e.en].join(' ').match(/[+\-−]?\d+(\.\d+)?%/g) || [])]),
    // 질문 자체의 기준값(10회차 «1% 넘는 방향 전환» 의 1%)은 질문 정의 문구에 있는 것만 받는다.
    ...([M.question.ko, M.question.en].join(' ').match(/\d+(\.\d+)?%/g) || [])].map(norm));
  // 질문이 날마다의 정규장 등락을 다루면(5회차 updays) 설명에 그 값을 적는다. 봉에서 다시 잰 값만 허용한다.
  {
    const { QUESTIONS: QQ, buildCtx: BC } = await import('./questions.mjs');
    const cx = BC(BARS, []);
    const ns = QQ.find((q) => q.id === 'nightshare');
    const extra = [...cx.dayReg.map((x) => x.p), ...(ns ? [ns.fn(cx)] : [])];
    // 그 주 5분 변동 상위 10개 봉도 설명에 적을 수 있다(6회차: 뉴스 다음 봉이 1위). 봉에서 다시 잰 값이다.
    const top10 = []; for (let i = 1; i < BARS.length; i++) top10.push((BARS[i].c / BARS[i - 1].c - 1) * 100);
    top10.sort((a, b) => Math.abs(b) - Math.abs(a)); extra.push(...top10.slice(0, 10));
    // 순위 질문(7회차)은 비교한 과거 주의 등락률을 설명에 적는다 — 검사 [2-1b] 가 다시 만든 목록의 값만 허용한다.
    if (M.question?.rank_basis) extra.push(...M.question.rank_basis.weeks.map((w) => w.wp));
    // 하루 하락 질문(9회차)은 비교한 날의 등락률을 설명에 적는다 — 검사 [2-1c] 가 야후로 다시 만든 목록의 값만.
    if (M.question?.drop_basis) extra.push(...M.question.drop_basis.days.map((r) => r.p));
    for (const v of extra) for (const d of [2, 3]) { const s = v.toFixed(d) + '%'; allow.add(s); allow.add((v >= 0 ? '+' : '') + s); allow.add(Math.abs(v).toFixed(d) + '%'); }
  }
  const all = [title, desc, cap, cmt].join('\n');
  const pcts = [...new Set((all.match(/[+\-−]?\d+(\.\d+)?%/g) || []).map(norm))];
  const unknownP = pcts.filter((x) => !allow.has(x) && !allow.has(x.replace(/^\+/, '')));
  unknownP.length ? bad('발행문구 % 숫자', unknownP.join(', '), '매니페스트·재계산 값만') : ok('발행문구 % 숫자', `${pcts.length}종 전부 매니페스트 값`);
  const counts = new Set([M.numbers.bars, M.numbers.changes, D.n].filter(Boolean).map((v) => v.toLocaleString('en-US')));
  const cnt = [...new Set(all.match(/\d{1,3}(,\d{3})+(?=\s*(개|봉|five-minute|bars))/g) || [])];
  const unknownC = cnt.filter((x) => !counts.has(x));
  unknownC.length ? bad('발행문구 봉 개수', unknownC.join(', '), [...counts].join('/')) : ok('발행문구 봉 개수', cnt.join(', ') || '없음');
  const [dko, den] = desc.split('\n---\n');
  const bars = M.numbers.bars.toLocaleString('en-US');
  [['설명(한)', dko || ''], ['설명(영)', den || '']].forEach(([k, v]) =>
    (v.includes(wk) && v.includes(bars) ? ok(`${k} 핵심 숫자`, `${wk} · ${bars}`) : bad(`${k} 핵심 숫자`, '빠짐', `${wk} · ${bars}`)));
  const openS = Math.round(M.numbers.open).toLocaleString('en-US');
  [cap, cmt].every((v) => !/시가/.test(v) || v.includes(openS)) ? ok('캡션·댓글 주간 시가', openS) : bad('캡션·댓글 주간 시가', '다름', openS);
  const banned = /매수\s*(하세요|추천)|매도\s*(하세요|추천)|사세요|파세요|수익\s*보장|무조건\s*(오르|사|벌)|손실\s*없|buy now|sell now|guaranteed/i;
  banned.test(all) ? bad('금지 표현', all.match(banned)[0], '없어야 한다') : ok('금지 표현', '없음');
  /투자 권유가 아닙니다/.test(desc) && /Not investment advice/i.test(desc) ? ok('면책 문구(설명 한·영)', '있음') : bad('면책 문구', '빠짐', '한·영 둘 다');
  /[<>]/.test(desc) ? bad('설명란 < >', '있음', '업로드가 거부된다') : ok('설명란 < >', '없음');
  Buffer.byteLength(desc) <= 5000 ? ok('설명란 길이', `${Buffer.byteLength(desc)}바이트`) : bad('설명란 길이', `${Buffer.byteLength(desc)}바이트`, '5,000바이트 이하');

  console.log(`\n[12] 과거 1시간봉 재수집 대조`);
  const hi = argv.indexOf('--hist');
  if (hi >= 0) {
    try {
      const HB = JSON.parse(fs.readFileSync(argv[hi + 1], 'utf8'));
      const r = await (await fetch('https://query1.finance.yahoo.com/v8/finance/chart/NQ%3DF?interval=1h&range=2y', { headers: { 'User-Agent': 'Mozilla/5.0' } })).json();
      const x = r.chart.result[0], q = x.indicators.quote[0];
      const fresh = new Map(); x.timestamp.forEach((t, i) => { if (q.close[i] != null) fresh.set(etStr(t), q.close[i]); });
      const both = HB.filter((b) => fresh.has(b.d)), same = both.filter((b) => fresh.get(b.d) === b.c).length;
      same / Math.max(1, both.length) >= 0.99 ? ok('1시간봉 파일 = 새로 받은 값', `${both.length}봉 중 ${same}봉 같음(서머타임 맞춘 시각)`)
        : bad('1시간봉 파일', `${both.length}봉 중 ${same}봉만 같음`, '99% 이상');
    } catch (e) { console.log(`  ⛔ 1시간봉 재수집 실패 — ${e.message}`); fails++; }
  } else warn('1시간봉 재수집', '--hist 를 주면 대조한다');
}

// ── 결과 ─────────────────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(60)}`);
console.log(fails === 0 ? `✅ 전부 통과 (${passes}건)` : `❌ ${fails}건 불일치 / ${passes}건 통과 — 발행 금지`);
process.exit(fails === 0 ? 0 : 1);
