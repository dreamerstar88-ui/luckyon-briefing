// 토요일 「한 주 결산」 주간 영상의 장면 자료를 회차 내용 파일(content/<DATE>-sat.json)과 지수 · ETF · 기업 위치 자료에서 뽑는다 — 2026-12-20.
// 화면(sat.html)은 여기서 만든 값만 그린다. 제목 줄은 모두 숫자에서 뽑는다(손으로 쓰는 제목은 표지 cover.headline 하나).
//
// 장면: ① 표지(나스닥 주간 · 한 주의 길) ② 요일별 등락 ③ 지수 성적표 ④ 지금 어디쯤(지수 · ETF) ⑤ 업종 12칸 ⑥ 지금 어디쯤(주요 기업)
//       ⑦ 지수 밖 지표 10개 ⑧⑨ 이번 주 발표 결과(예상 → 실제) ⑩ 맺음(다음 주 요일 띠)
// 노란 줄(12-19 사용자 결정 — 셋은 같은 무게): 금리 결정(kind:"rate") · 중요도 별 3개(star:true) · 주요 기업 실적(kind:"earnings")
import { kor } from './derive.mjs';
import { igHandle } from '../lib/ig-account.mjs';
import { isNy } from '../lib/ny-time.mjs';
import { nextBrief } from '../skip-session.mjs';

const WD = { ko: ['일', '월', '화', '수', '목', '금', '토'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
const FULL = { ko: ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
const fmt = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
const f0 = v => (Math.round(v) < 0 ? '−' : Math.round(v) > 0 ? '+' : '') + Math.abs(Math.round(v));
const bat = w => { const c = w.charCodeAt(w.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; };   // 끝 글자에 받침이 있나
const pnum = v => { const m = String(v ?? '').replace(/[−–]/g, '-').replace(/,/g, '').match(/-?[0-9.]+/); return m ? parseFloat(m[0]) : NaN; };
const iso = d => d.toISOString().slice(0, 10), addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const md = s => `${+s.slice(5, 7)}/${+s.slice(8, 10)}`;

const STR = {
  ko: {
    brand: '<b>luckyon</b> 주간', eyebrow1: '한 주 결산', lab: '나스닥 주간', base: '지난주 마지막 종가', baseShort: '지난주 종가', closeOf: s => `${s} 마감`,
    e2: '나스닥 · 요일별 등락률', oneDay: f => `${f} 하루에`, e3: '지수 성적표', ytd: '연초 대비', cap3: y => `주간 등락률 · 아래는 연초 대비(${y}년 마지막 종가 기준)`,
    allUp: n => `${['', '한', '두', '세', '네', '다섯'][n] || n} 지수 모두 올랐다`, allDn: n => `${['', '한', '두', '세', '네', '다섯'][n] || n} 지수 모두 내렸다`, mixed: (u, d) => `${u}개 오르고 ${d}개 내렸다`,
    e4: '지금 어디쯤 · 지수와 ETF', gIdx: '지수', gEtf: 'ETF', t4: (a, b, k) => `미국 ${a}~${b}%, 코스피 ${k}%`,
    lead4: n => '52주 고점 대비 · ' + (n === 3 ? '미국 세 지수는 200일선 아래' : n === 0 ? '미국 세 지수는 200일선 위' : `미국 지수 ${n}개는 200일선 아래`),
    lg: ['52주 저점 ↔ 고점', '200일선', '20일선', '지금'], lgNum: '숫자 = 고점 대비',
    e5: n => `미국 업종 ETF ${n}개 · 주간`, sub5: (u, d) => `${u}개 상승 · ${d}개 하락 · 색이 진할수록 폭이 큼`,
    t5: (a, b) => `${a}${bat(a) ? '과' : '와'} ${b}${bat(b) ? '이' : '가'} 끌었다`, t5one: a => `${a}${bat(a) ? '이' : '가'} 가장 많이 올랐다`, t5dn: n => `업종 ${n}개 모두 내렸다`,
    e6: '지금 어디쯤 · 주요 기업', t6: (n, v) => `${n}, 고점에서 ${v}%`, lead6: (w, z) => `이번 주 ${w}% · 52주 범위의 ${['아래쪽', '가운데', '위쪽'][z]}`, wk: '주간', now: '지금',
    e7: n => `지수 밖 지표 ${n}개 · 한 주 변동`, t7: v => `미 10년물 금리 ${v}`, sub7: (a, b) => `한 주 ${a} · 변동성 지수(VIX) ${b}`, ten: '미 10년물 금리', week: '한 주', fg: '공포 · 탐욕 지수', fgSrc: 'CNN · 한 주',
    zones: ['극단적 공포', '공포', '중립', '탐욕', '극단적 탐욕'], kn: { 'Fear & Greed': '공포 · 탐욕 지수', VIX: '변동성 지수 VIX', '미 2년물': '미 2년물 금리', '원/달러': '원/달러 환율', WTI: 'WTI 유가' },
    e8: (k, w) => `이번 주 발표 결과 ${'①②'[k]} ${w.join(' · ')}`, lead8: '예상 → 실제 · <span class="up">▲</span><span class="dn">▼</span> 예상 대비 · <span class="yb">노란 줄</span> 금리 결정 · 중요도 ★★★ · 주요 실적',
    dayHead: (w, d) => `${w}요일 <span class="num">${d}</span>`, vsEst: '예상 대비', inline: n => `${n}, 예상대로`, gapPp: (n, a, g, up) => `${n} ${a}, 예상 ${g}%p ${up ? '웃돌아' : '밑돌아'}`, gapPct: (n, g, up) => `${n}, 예상 ${g}% ${up ? '웃돌아' : '밑돌아'}`, calFallback: '이번 주 발표 결과',
    next: '다음 브리핑', when: '월요일<br>아침 8시', what: '다음 주 일정을 요일별로', nwLabel: '다음 주 미리 한 줄', logo: 'lucky<span>on</span> 브리핑', id: '@luckyon_invest · 정보 제공 목적 · 투자 조언 아님',
    closedBoth: '휴장', closedUs: '미국 휴장', closedKr: '한국 휴장', earlyUs: '미국 조기 폐장',
  },
  en: {
    brand: '<b>luckyon</b> Weekly', eyebrow1: 'The week in review', lab: 'Nasdaq, week', base: "Last week's close", baseShort: 'Prev. close', closeOf: s => `as of ${s} close`,
    e2: 'Nasdaq · daily change', oneDay: f => `${f} alone`, e3: 'Index scorecard', ytd: 'YTD', cap3: y => `Weekly change · below: year to date (vs end of ${y})`,
    allUp: n => `All ${['', 'one', 'two', 'three', 'four', 'five'][n] || n} indexes rose`, allDn: n => `All ${['', 'one', 'two', 'three', 'four', 'five'][n] || n} indexes fell`, mixed: (u, d) => `${u} up, ${d} down`,
    e4: 'Where things stand · indexes & ETFs', gIdx: 'Indexes', gEtf: 'ETFs', t4: (a, b, k) => `US ${a} to ${b}%, KOSPI ${k}%`,
    lead4: n => 'vs 52-week high · ' + (n === 3 ? 'all three US indexes below the 200-day' : n === 0 ? 'all three US indexes above the 200-day' : `${n} US index${n > 1 ? 'es' : ''} below the 200-day`),
    lg: ['52-wk low ↔ high', '200-day', '20-day', 'Now'], lgNum: 'number = vs high',
    e5: n => `${n} US sector ETFs · week`, sub5: (u, d) => `${u} up · ${d} down · deeper color = bigger move`,
    t5: (a, b) => `${a} and ${b} led`, t5one: a => `${a} led`, t5dn: n => `All ${n} sectors fell`,
    e6: 'Where things stand · major stocks', t6: (n, v) => `${n}: ${v}% from its high`, lead6: (w, z) => `This week ${w}% · ${['lower', 'middle', 'upper'][z]} part of its 52-week range`, wk: 'Week', now: 'Now',
    e7: n => `${n} gauges beyond the indexes · weekly change`, t7: v => `US 10-year at ${v}`, sub7: (a, b) => `Week ${a} · VIX ${b}`, ten: 'US 10-year yield', week: 'Week', fg: 'Fear & Greed', fgSrc: 'CNN · week',
    zones: ['Extreme fear', 'Fear', 'Neutral', 'Greed', 'Extreme greed'], kn: {},
    e8: (k, w) => `This week's results ${'①②'[k]} ${w.join(' · ')}`, lead8: 'Est. → actual · <span class="up">▲</span><span class="dn">▼</span> vs est. · <span class="yb">yellow</span> rate decisions · ★★★ · major earnings',
    dayHead: (w, d) => `${w} <span class="num">${d}</span>`, vsEst: 'vs est.', inline: n => `${n}: in line`, gapPp: (n, a, g, up) => `${n} ${a}, ${g}pp ${up ? 'above' : 'below'} est.`, gapPct: (n, g, up) => `${n}: ${g}% ${up ? 'above' : 'below'} est.`, calFallback: "This week's results",
    next: 'Next briefing', when: 'Monday<br>8 AM KST', what: 'Next week, day by day', nwLabel: 'Next week at a glance', logo: 'lucky<span>on</span> briefing', id: '@luckyon_invest · For information only · Not investment advice',
    closedBoth: 'Closed', closedUs: 'US closed', closedKr: 'Korea closed', earlyUs: 'US early close',
  },
};

export function deriveSat(c, lang, fileDate, positions) {
  const T = { ...STR[lang], id: STR[lang].id.replace('@luckyon_invest', igHandle(lang, fileDate)) }, tx = (o, k) => lang === 'ko' ? kor(o?.[k + '_ko']) : String(o?.[k + '_en'] ?? o?.[k + '_ko'] ?? ''), warn = [];
  if (isNy(lang, fileDate)) { const n = nextBrief(fileDate, 'sat')?.ny; if (n) T.when = `${n.day}<br>${n.time}`; }   // 영어판은 뉴욕 시각(2026-12-23 회차부터)
  const grp = g => positions.filter(p => p.g === g), idx = grp('idx'), nq = idx[0];
  if (!nq || !grp('etf').length || !grp('co').length) throw new Error('지수 · ETF · 기업 위치 자료가 모자라다 — cards/<DATE>/sat/positions.json 을 지우지 말고 이 명령을 다시 돌린다');
  const P = p => ({ name: p['name_' + lang], close: p.close, lo: p.lo, hi: p.hi, wk: p.wk, ytd: p.ytd, fromHi: p.fromHi, pos: p.pos, ma20Pos: p.ma20Pos, ma200Pos: p.ma200Pos, kr: /\.K[SQ]$/.test(p.t) });

  // 카드 ②③(fetch-sat-indexes.mjs)의 지수 값과 대조 — 같은 Yahoo 일봉이라 같아야 한다(12-20 세 주 × 5개 = 15건 모두 같았다)
  for (const x of c.indexes || []) { const p = idx.find(q => q.name_ko === x.name_ko); if (p && (Math.abs(p.wk - x.wk) > .05 || Math.abs(p.close / x.close - 1) > .0005))
    warn.push(`${x.name_ko} 값이 카드와 다르다 — 영상 주간 ${p.wk}% · 종가 ${p.close} / 카드(indexes) 주간 ${x.wk}% · 종가 ${x.close}. 어느 쪽이 맞는지 가리기 전에는 발행하지 않는다`); }
  // 이번 주 월~금: 나스닥이 열리지 않은 날은 휴장으로 흐리게
  const d1 = new Date(nq.last + 'T00:00:00Z'), mon = addDays(nq.last, -((d1.getUTCDay() + 6) % 7));
  const notes = c.dayNotes || [];
  const days = [0, 1, 2, 3, 4].map(i => { const date = addDays(mon, i), b = nq.week.find(x => x.date === date), n = notes.find(x => x.date === md(date));
    return { i, w: WD[lang][i + 1], full: FULL[lang][i + 1], date: md(date), dd: String(+date.slice(8)), chg: b ? b.chg : null, off: !b, tag: '', note: n ? tx(n, 'note') : '' }; });
  const open = days.filter(d => d.chg != null);
  if (open.some(d => !d.note)) warn.push(`dayNotes 에 ${open.filter(d => !d.note).map(d => d.date).join(' · ')} 의 한 줄이 없다 — ② 요일별 장면의 그날 설명이 빈다`);
  const hot = open.reduce((m, d) => Math.abs(d.chg) > Math.abs(m.chg) ? d : m, open[0]);
  const label = String(c['weekLabel_' + lang] || c.weekLabel_ko || '').split('·').slice(1).join('·').trim();
  const [sp, dj] = [idx[1], idx[2]];

  // ③ 지수 성적표
  const up = idx.filter(p => p.wk > 0).length, dn = idx.filter(p => p.wk < 0).length;
  // ④ ⑥ 지금 어디쯤
  const us = idx.slice(0, 3).map(p => p.fromHi).sort((a, b) => b - a), ks = idx.find(p => p.t === '^KS11');
  const below = idx.slice(0, 3).filter(p => p.close < p.ma200).length;
  const co = grp('co'), worst = co.reduce((m, p) => p.fromHi < m.fromHi ? p : m, co[0]);
  // ⑤ 업종
  const sec = (c.sectors || []).map(s => { const l = tx(s, 'label'), m = l.match(/^(.*?)\s*\((.*?)\)\s*$/); return { n: m ? m[1] : l, t: m ? m[2] : '', v: +s.value }; }).sort((a, b) => b.v - a.v);
  if (sec.length !== 12) throw new Error(`sectors 가 ${sec.length}개 — 업종 ETF 12개여야 한다(§2-A)`);
  const su = sec.filter(s => s.v > 0).length;
  // ⑦ 지표
  const M = (c.metrics || []).map(m => ({ key: m.name_ko, n: lang === 'ko' ? (T.kn[m.name_ko] || kor(m.name_ko)) : (m.name_en || m.name_ko), v: String(m['value_' + lang] ?? m.value), c: String(m['delta_' + lang] ?? m.delta ?? ''), d: +m.dir || 0 }));
  const ten = M.find(m => /10년물/.test(m.key)), fg = M.find(m => /Fear|공포/.test(m.key)), vix = M.find(m => /VIX/.test(m.key));
  if (!ten || !fg) throw new Error('metrics 에 「미 10년물」 · 「Fear & Greed」 줄이 있어야 한다(§2-A)');
  const fgTo = pnum(fg.v), fgFrom = fgTo - fg.d * (pnum(fg.c.replace(/[▲▼]/g, '')) || 0);
  const zi = fgTo >= 76 ? 4 : [25, 45, 56, 76].findIndex(z => fgTo < z);

  // ⑧⑨ 발표 결과: 노란 줄 = 금리 결정 · 별 3개 · 주요 기업 실적
  const hasStar = (c.calendar || []).some(d => (d.rows || []).some(r => 'star' in r));
  if (!hasStar) warn.push('calendar 줄에 star 가 하나도 없다 — 중요도 ★★★ 줄이 노랗게 칠해지지 않는다(§2-A «주간 영상에 쓰는 칸»)');
  // kind · star 를 하나라도 적은 회차는 적힌 대로만 본다. 하나도 없는 옛 회차(12-20 이전)만 이름으로 어림한다
  const marked = (c.calendar || []).some(d => (d.rows || []).some(r => 'star' in r || 'kind' in r));
  const isRate = r => marked ? r.kind === 'rate' : /(기준|정책|예치|예금)금리\s*$|금리 결정\s*$/.test(r.name_ko || '');
  const isEarn = r => marked ? r.kind === 'earnings' : /EPS|매출/.test(r.name_ko || '');
  const short = n => lang === 'ko' ? n.replace(/[0-9]+(분기|월) /, '').replace('조정 ', '').replace(/ \(.*?\)/, '') : n.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Q[1-4])\.? /, '').replace(/ \(.*?\)/, '').replace(/ [ymq]\/[ymq]$/, '');
  let cal = (c.calendar || []).filter(d => (d.rows || []).length).map(d => { const [date, w] = String(d.day_ko || '').split(' ');
    return { w: lang === 'ko' ? w : WD.en[WD.ko.indexOf(w)], wi: WD.ko.indexOf(w) - 1, date, rows: d.rows.map(r => { const e = String(r['est_' + lang] ?? r.est ?? ''), a = String(r['act_' + lang] ?? r.act ?? ''), earn = isEarn(r);
      // 숫자는 공용 칸(est · act)에서, 없으면 그 언어 칸에서 읽는다(「18.1억」 → 「19.4억」처럼 단위가 같은 짝이라 비율은 같다)
      const en = pnum(r.est ?? e), an = pnum(r.act ?? a), pct = /%/.test(String(r.act ?? a)), gap = !Number.isFinite(en) || !Number.isFinite(an) ? 0 : pct ? an - en : en ? (an - en) / Math.abs(en) * 100 : 0;
      return { n: tx(r, 'name'), e, a, d: +r.dir || 0, hl: isRate(r) || r.star === true || earn, pct, gap, vs: earn && en && Number.isFinite(an) ? (an - en) / Math.abs(en) * 100 : null }; }) }; });
  if (cal.length === 1) { const d = cal[0], h = Math.ceil(d.rows.length / 2); cal = [{ ...d, rows: d.rows.slice(0, h) }, { ...d, rows: d.rows.slice(h) }]; }
  // 요일 나눔: 두 장에 다 들어가는 나눔 가운데 두 장의 줄 수가 가장 고른 것(주마다 달라진다 — 12-19 사용자). 높이 값은 sat.html 의 표와 같다
  const CAL_H = 970, DH = 64, RH = 45, need = ds => ds.length * DH + ds.reduce((n, d) => n + d.rows.length, 0) * RH, rowsOf = ds => ds.reduce((n, d) => n + d.rows.length, 0);
  let best = null;
  for (let k = 1; k < cal.length; k++) { const A = cal.slice(0, k), B = cal.slice(k), over = Math.max(0, need(A) - CAL_H) + Math.max(0, need(B) - CAL_H), diff = Math.abs(rowsOf(A) - rowsOf(B));
    if (!best || over < best.over || (over === best.over && diff < best.diff)) best = { k, over, diff }; }
  if (!best) throw new Error('calendar 에 발표 결과가 없다 — ⑧⑨ 장면을 만들 수 없다');
  // 제목: 그 장의 노란 줄 가운데 예상과 가장 크게 어긋난 줄(값이 %인 지표는 %p 차이, 그 밖은 예상 대비 %)
  const calTitle = ds => { const cs = ds.flatMap(d => d.rows).filter(r => r.hl); if (!cs.length) return T.calFallback;
    const r = cs.reduce((m, x) => Math.abs(x.gap) > Math.abs(m.gap) ? x : m), g = Math.abs(r.gap).toFixed(1), n = short(r.n);
    return !r.gap ? T.inline(n) : r.pct ? T.gapPp(n, r.a, g, r.gap > 0) : T.gapPct(n, g, r.gap > 0); };
  const pages = [cal.slice(0, best.k), cal.slice(best.k)].map((ds, k) => ({ range: ds.length > 1 ? `${ds[0].date} – ${ds[ds.length - 1].date}` : ds[0].date, on: [...new Set(ds.map(d => d.wi))],
    eyebrow: T.e8(k, [...new Set(ds.map(d => d.w))]), title: calTitle(ds), days: ds.map(d => ({ head: T.dayHead(d.w, d.date), rows: d.rows })) }));

  // ⑩ 다음 주 요일 띠: 휴장일만 흐리게, 조기 폐장 · 한쪽 휴장은 밝게 두고 아래에 적는다
  const nmon = addDays(mon, 7), sp2 = c.next?.days || [];
  const nextDays = [0, 1, 2, 3, 4].map(i => { const date = addDays(nmon, i), s = sp2.find(x => x.date === md(date)) || {};
    return { w: WD[lang][i + 1], dd: String(+date.slice(8)), off: s.closed === 'both', tag: s.closed === 'both' ? T.closedBoth : s.closed === 'us' ? T.closedUs : s.closed === 'kr' ? T.closedKr : s.early === 'us' ? T.earlyUs : '' }; });

  const S = k => (typeof T[k] === 'string' || Array.isArray(T[k]) ? T[k] : undefined);
  return { kind: 'sat', lang, warn, T: Object.fromEntries(Object.keys(T).map(k => [k, S(k)]).filter(([, v]) => v !== undefined)),
    range: `${days[0].date} – ${days[4].date}`, closeLabel: T.closeOf(md(nq.last)), days, vals: days.map(d => d.chg == null ? '–' : fmt(d.chg)),
    cover: { eyebrow: T.eyebrow1 + (label ? ' · ' + label : ''), headline: tx(c.cover, 'reel') || tx(c.cover, 'headline'), big: nq.wk, tail: `${sp['name_' + lang]} ${fmt(sp.wk)}% · ${dj['name_' + lang]} ${fmt(dj.wk)}%` },
    t2: { title: T.oneDay(hot.full), val: hot.chg, hot: hot.i },
    idx: idx.map(P), t3: { title: up === idx.length ? T.allUp(up) : dn === idx.length ? T.allDn(dn) : T.mixed(up, dn), cap: T.cap3(+nq.last.slice(0, 4) - 1) },
    pos: { idx: idx.map(P), etf: grp('etf').map(P), co: co.map(P) },
    t4: { title: T.t4(f0(us[0]), f0(us[2]), f0(ks.fromHi)), lead: T.lead4(below) },
    t6: { title: T.t6(worst['name_' + lang], f0(worst.fromHi)), lead: T.lead6(fmt(worst.wk), worst.pos < 33.4 ? 0 : worst.pos < 66.7 ? 1 : 2) },
    sec, t5: { eyebrow: T.e5(sec.length), title: su >= 2 ? T.t5(sec[0].n, sec[1].n) : su === 1 ? T.t5one(sec[0].n) : T.t5dn(sec.length), sub: T.sub5(su, sec.filter(s => s.v < 0).length) },
    met: { ten, fg: { ...fg, to: fgTo, from: fgFrom, zi }, rest: M.filter(m => m !== ten && m !== fg) }, t7: { eyebrow: T.e7(M.length), title: T.t7(ten.v), sub: T.sub7(ten.c, vix ? vix.c : '') },
    pages, next: { range: `${md(nmon)} – ${md(addDays(nmon, 4))}`, days: nextDays, note: tx(c.next, 'note') } };
}
