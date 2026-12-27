// 주간 영상(월요일 아침 「이번 주 일정」 · 토요일 「한 주 결산」)의 장면 자료를 회차 내용 파일(content/<DATE>-<sun|sat>.json)에서 뽑는다.
// 화면(mon.html · sat.html)은 여기서 만든 값만 그린다 — 손으로 넣는 숫자가 없다. 2026-12-20 (시안: 주간 브리핑 영상_2026-12-19)
//
// 노란 줄(2026-12-19 사용자 결정 — 셋은 같은 무게): 금리 결정 · 중요도 별 3개(경제 달력 impact HIGH) · 주요 기업 실적.
//   금리 결정 = 줄의 kind:"rate"(없으면 이름이 「… 금리 결정」)
//   별 3개    = 줄의 star:true(그 회차에 star 를 적은 줄이 하나도 없으면 importance:"high" 로 본다 — 12-20 이전 회차)
//   주요 기업 = 실적 줄(kind:"earnings" 또는 이름이 「… 실적」) 가운데 그 회차 「AI · 반도체」 장 제목에 나온 회사

import { nextBrief } from '../skip-session.mjs';
import { igHandle } from '../lib/ig-account.mjs';
import { isNy, toNy, addDay, dayDiff, h12 } from '../lib/ny-time.mjs';

const WD = { ko: ['일', '월', '화', '수', '목', '금', '토'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
const FULL = { ko: ['월요일', '화요일', '수요일', '목요일', '금요일'], en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] };
const HAN = { 美: '미국', 日: '일본', 中: '중국', 獨: '독일', 英: '영국', 韓: '한국', 佛: '프랑스', 伊: '이탈리아', 加: '캐나다', 濠: '호주', 印: '인도', 北: '북한', 臺: '대만', 露: '러시아' };
// 화면에는 한자 줄임(美 · 日)을 쓰지 않는다
export const kor = s => String(s ?? '').replace('日銀', '일본은행')
  .replace(/(^|[\s·,(/])([美日中獨英韓佛伊加濠印北臺露])(?=[\s·,)/]|$)/g, (_, a, h) => a + HAN[h]);
const shortName = (s, lang) => lang === 'ko' ? s.replace(/[0-9]+(분기|월) /, '').replace(/ \(.*?\)/, '')
  : s.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Q[1-4])\.? /, '').replace(/ \(.*?\)/, '');
// 193K → 19.3만 (한국어 화면)
const unit = (v, lang) => { const m = lang === 'ko' && String(v).match(/^([−-]?[\d.]+)K$/); return m ? (parseFloat(m[1].replace('−', '-')) / 10).toFixed(1) + '만' : String(v ?? ''); };
const tokens = s => String(s).replace(/\(.*?\)/g, ' ').split(/[\s·]+/).filter(Boolean);

const STR = {
  ko: {
    brand: '<b>luckyon</b> 주간', monEyebrow: '이번 주 일정', kinds: { r: '금리 결정', e: '주요 기업 실적', s: '중요도 ★★★ 지표' },
    kindsShort: { r: '금리 결정', e: '실적', s: '★★★ 지표' }, cnt: n => n + '건', weekOf: '이번 주',
    hl: n => `노란 줄 ${n}건`, prevEst: '직전 → 예상', closedBoth: '휴장', closedUs: '미국 휴장', closedKr: '한국 휴장', earlyUs: '미국 조기 폐장', noRows: '예정된 발표 없음',
    earnEyebrow: '이번 주 실적 · 조정 주당순이익(EPS) · 한국 시각', earnLead: '1년 전 → 예상(달러) · <span class="yb">노란 칸</span> 주요 기업 실적', earnLead0: '1년 전 → 예상(달러)', earnFallback: '이번 주 실적',
    watch: '볼 것 — ', yearAgo: '1년 전', est: '이번 예상', more: n => `그 밖의 실적 ${n}곳`, vsYear: '1년 전 대비', eps: 'EPS',
    posTitle: '이번 주 시작 가격', posEyebrow: (m, d, w) => `지수 · ${m}/${d} ${w}요일 종가 기준`, lg: ['52주 저점 ↔ 고점', '200일선', '20일선'], lgClose: w => `${w}요일 종가`,
    lastWk: '지난주', fromHi: '52주 고점 대비',
    next: '다음 브리핑', when: '오늘 저녁<br>8시', what: '미국장 개장 전', logo: 'lucky<span>on</span> 브리핑', id: '@luckyon_invest · 정보 제공 목적 · 투자 조언 아님',
  },
  en: {
    brand: '<b>luckyon</b> Weekly', monEyebrow: 'The week ahead', kinds: { r: 'Rate decisions', e: 'Major earnings', s: '★★★ data releases' },
    kindsShort: { r: 'Rate decisions', e: 'Earnings', s: '★★★ data' }, cnt: n => String(n), weekOf: 'This week',
    hl: n => `${n} highlighted`, prevEst: 'prior → est.', closedBoth: 'Closed', closedUs: 'US closed', closedKr: 'Korea closed', earlyUs: 'US early close', noRows: 'Nothing scheduled',
    earnEyebrow: 'Earnings this week · adjusted EPS · US dates', earnLead: 'Year ago → estimate (USD) · <span class="yb">yellow</span> major earnings', earnLead0: 'Year ago → estimate (USD)', earnFallback: 'Earnings this week',
    watch: 'Watch — ', yearAgo: 'Year ago', est: 'Estimate', more: n => `${n} more reports`, vsYear: 'YoY', eps: 'EPS',
    posTitle: 'Where the week starts', posEyebrow: (m, d, w) => `Indexes · as of ${w} ${m}/${d} close`, lg: ['52-wk low ↔ high', '200-day', '20-day'], lgClose: w => `${w} close`,
    lastWk: 'Last week', fromHi: 'vs 52-wk high',
    next: 'Next briefing', when: 'Tonight<br>8 PM KST', what: 'Before the US open', logo: 'lucky<span>on</span> briefing', id: '@luckyon_invest · For information only · Not investment advice',
  },
};

export function deriveMon(c, lang, fileDate, positions) {
  const T = { ...STR[lang], id: STR[lang].id.replace('@luckyon_invest', igHandle(lang, fileDate)) }, tx = (o, k) => lang === 'ko' ? kor(o?.[k + '_ko']) : String(o?.[k + '_en'] ?? o?.[k + '_ko'] ?? '');
  const warn = [];
  const src = c.week?.days || [];
  if (src.length !== 5) throw new Error(`week.days 가 ${src.length}개 — 월~금 5개여야 한다`);
  const hasStar = src.some(d => (d.rows || []).some(r => 'star' in r));
  const aiHead = (c.ai?.items || []).map(i => i.headline_ko || '');
  const isRate = r => r.kind === 'rate' || (!r.kind && /금리 결정\s*$/.test(r.name_ko || ''));
  const isEarn = r => r.kind === 'earnings' || (!r.kind && /실적(\s*발표)?\s*$/.test(r.name_ko || ''));
  const company = r => (r.name_ko || '').replace(/\s*실적(\s*발표)?\s*$/, '').trim();
  const isMajor = r => isEarn(r) && aiHead.some(h => h.includes(company(r)));
  const isStar = r => hasStar ? r.star === true : r.importance === 'high';

  // 영상에만 싣는 줄(more)을 일정 줄과 합친다: 시각이 있는 줄은 시각 순, 「마감」은 맨 뒤, 그 밖의 글(오전 · 이틀간)은 맨 앞
  const ord = t => /^\d\d:\d\d$/.test(t || '') ? t : /마감|close/i.test(t || '') ? '99' : '00';
  const merge = d => (d.rows || []).concat(d.more || []).map((r, k) => ({ r, k })).sort((a, b) => ord(a.r.time).localeCompare(ord(b.r.time)) || a.k - b.k).map(x => x.r);
  const days = src.map((d, i) => {
    const date = String(d.day_ko || '').split(' ')[1] || '';
    const tag = d.closed === 'both' ? T.closedBoth : d.closed === 'us' ? T.closedUs : d.closed === 'kr' ? T.closedKr : d.early === 'us' ? T.earlyUs : '';
    return { i, w: WD[lang][i + 1], full: FULL[lang][i], date, dd: date.split('/')[1] || '', off: d.closed === 'both', tag,
      rows: merge(d).map(r => ({ raw: r, time: (/^\d\d:\d\d$/.test(r.time || '') ? r.time : (lang === 'en' ? r.time_en : null) || r.time || '—').replace(/^-$/, '—'), name: tx(r, 'name'), tag: tx(r, 'tag'),
        kind: isRate(r) ? 'r' : isMajor(r) ? 'e' : isStar(r) ? 's' : 0, fx: '', eps: null })) };
  });
  // 직전 → 예상: 지표 표(econ.rows)의 줄을 같은 날 · 같은 시각의 일정 줄 가운데 이름이 가장 겹치는 줄에 붙인다
  for (const e of c.econ?.rows || []) {
    const [date, time] = String(e.when || '').split(' ');
    const day = days.find(d => d.date === date); if (!day || e.prev == null || e.est == null) continue;
    const et = tokens(e.name_ko);
    const best = day.rows.filter(r => r.time === time).map(r => ({ r, n: tokens(r.raw.name_ko).filter(t => et.includes(t)).length })).sort((a, b) => b.n - a.n)[0];
    if (best && best.n >= 1 && !best.r.fx) { best.r.fx = `${unit(e.prev, lang)} → ${unit(e.est, lang)}`; best.r.fxFrom = unit(e.prev, lang); best.r.fxTo = unit(e.est, lang); }
  }
  // 실적 줄에 1년 전 → 예상 EPS 를 붙인다(실적 표에 있는 회사만)
  const items = c.earnings?.items || [];
  for (const d of days) for (const r of d.rows) if (isEarn(r.raw)) {
    const it = items.find(x => x.name_ko === company(r.raw));
    r.coKo = company(r.raw);
    r.co =lang === 'ko' ? company(r.raw) : String(r.raw.name_en || '').replace(/\s*(earnings|results)(\s+report)?\s*$/i, '').trim() || company(r.raw);
    if (it && it.epsPrev != null && it.eps != null) r.eps = { prev: +it.epsPrev, est: +it.eps };
  }
  // 영어판(2026-12-23 회차부터)은 뉴욕 시각: 줄을 뉴욕 날짜의 칸으로 옮긴다. 미국 실적은 이미 미국 날짜 칸이라 시각만 바꾸고, 뉴욕 일요일 저녁(한국 월요일 오전) 줄은 월요일 칸에 「Sunday evening」을 붙인다
  const NY = isNy(lang, fileDate);
  if (NY) {
    const moved = days.map(() => []);
    for (const d of days) for (const r of d.rows) {
      const m = r.time.match(/^(\d\d):(\d\d)$/); if (!m) { moved[d.i].push({ r, k: /close|마감/i.test(r.time) ? d.i * 1440 + 1439 : d.i * 1440 }); continue; }
      const usDay = isEarn(r.raw) && (/before|after/i.test(r.tag) || +m[1] < 8);   // 미국 날짜 칸에 적은 실적: 아침 8시 전이면 한국 날짜로는 하루 뒤
      const n = toNy(addDay(fileDate, d.i + (usDay && +m[1] < 12 ? 1 : 0)), +m[1], +m[2]), di = dayDiff(fileDate, n.date);
      r.time = h12(n.hh, n.mm); if (di < 0) { r.w = 'Sun'; r.tag = 'Sunday evening' + (r.tag ? ' · ' + r.tag : ''); }
      moved[Math.min(4, Math.max(0, di))].push({ r, k: di * 1440 + n.hh * 60 + n.mm });
    }
    // 한 칸에 9줄까지(넘치면 글이 겹친다) — 노란 줄이 아닌 것 가운데 영상에만 싣는 줄(more) · 뒤엣것부터 뺀다
    const extra = new Set(src.flatMap(d => d.more || []));
    for (const L of moved) while (L.length > 9) { let k = L.findLastIndex(x => !x.r.kind && extra.has(x.r.raw)); if (k < 0) k = L.findLastIndex(x => !x.r.kind); if (k < 0) break; L.splice(k, 1); }
    days.forEach((d, i) => { d.rows = moved[i].map((x, j) => ({ ...x, j })).sort((a, b) => a.k - b.k || a.j - b.j).map(x => x.r); });
  }
  for (const d of days) for (const r of d.rows) { r.short = r.kind === 'r' ? r.name.replace(/\s*금리 결정\s*$/, '').replace(/\s*rate decision\s*$/i, '') : r.kind === 'e' ? r.co : shortName(r.name, lang); r.key = shortName(r.name, lang); delete r.raw; }

  const all = days.flatMap(d => d.rows.map(r => ({ ...r, w: r.w || d.w, di: d.i })));
  const count = { r: 0, e: 0, s: 0 }; all.forEach(r => { if (r.kind) count[r.kind]++; });

  // 주말 사이 소식 — 4건까지. 본문은 한 줄 요약(brief)만 싣는다
  const news = (c.weekend?.items || []).concat(c.weekend?.more || []).slice(0, 4).map((n, k) => {
    const b = tx(n, 'brief'); if (!n['brief_' + lang]) warn.push(`주말 사이 소식 ${k + 1}번째에 brief_${lang} 가 없어 그 소식의 한 줄 요약이 빠진다`);
    return { h: tx(n, 'headline'), b, s: String(n.src || '') };
  });

  // 실적 — 노란 칸(주요 기업) + 그 밖의 실적
  // 볼 것: 「AI · 반도체」 장 제목의 「회사 — ○○」 뒷부분
  const featured = all.filter(r => r.kind === 'e').map(r => {
    const it = (c.ai?.items || []).find(i => (i.headline_ko || '').includes(r.coKo));
    return { name: r.co, when: `${r.w} ${r.time}${NY && /[AP]M$/.test(r.time) ? ' ET' : lang === 'en' && /^\d\d:\d\d$/.test(r.time) ? ' KST' : ''}${r.tag ? ' · ' + r.tag : ''}`, eps: r.eps, di: r.di,
      watch: it ? tx(it, 'headline').split(/\s[—–-]\s|:\s/).slice(1).join(' — ') : '' };
  });
  const fy = +fileDate.slice(0, 4), fm = +fileDate.slice(5, 7);
  const kstWhen = it => {
    if (lang === 'en') return `${it.when} · ${it.slot_en || it.slot_ko || ''}`;
    const [m, d] = String(it.when).split('/').map(Number), wd = new Date(Date.UTC(m < fm - 6 ? fy + 1 : fy, m - 1, d)).getUTCDay(), s = it.slot_ko || '';
    return /마감/.test(s) ? `${WD.ko[(wd + 1) % 7]} 아침 · ${s}` : /시작 전|개장 전/.test(s) ? `${WD.ko[wd]} 밤 · ${s}` : `${WD.ko[wd]}${s ? ' · ' + s : ''}`;
  };
  const featKo = all.filter(r => r.kind === 'e').map(r => r.coKo);
  const rest = items.filter(it => !featKo.includes(it.name_ko) && it.epsPrev != null && it.eps != null)
    .map(it => ({ when: kstWhen(it), name: tx(it, 'name'), prev: +it.epsPrev, est: +it.eps }));
  // 제목: 1년 전 대비 변화가 가장 큰 회사(둘 다 0보다 큰 값일 때만 잰다)
  const cand = items.filter(it => +it.epsPrev > 0 && +it.eps > 0).map(it => ({ name: tx(it, 'name'), x: +it.eps / +it.epsPrev }))
    .sort((a, b) => Math.abs(Math.log(b.x)) - Math.abs(Math.log(a.x)))[0];
  const pct = x => Math.abs((x - 1) * 100).toFixed(0);
  const earnTitle = !cand ? T.earnFallback : lang === 'ko'
    ? (cand.x >= 2 ? `${cand.name} EPS 예상, 1년 전의 ${cand.x.toFixed(1)}배` : cand.x >= 1 ? `${cand.name} EPS 예상, 1년 전보다 ${pct(cand.x)}% 높아` : `${cand.name} EPS 예상, 1년 전보다 ${pct(cand.x)}% 낮아`)
    : (cand.x >= 2 ? `${cand.name} EPS est. ${cand.x.toFixed(1)}× a year ago` : cand.x >= 1 ? `${cand.name} EPS est. ${pct(cand.x)}% above a year ago` : `${cand.name} EPS est. ${pct(cand.x)}% below a year ago`);

  // 이번 주에 주요 실적이 없는 회차(earnings.upcoming:true · 2026-12-28): 다음 실적 시즌을 싣는다 — 「이번 주 실적」이라 쓰지 않고, 요일 대신 날짜를 적는다
  const up = c.earnings?.upcoming === true;
  if (up) { rest.length = 0; for (const it of items) if (it.epsPrev != null && it.eps != null) rest.push({ when: `${it.when} · ${tx(it, 'slot')}`, name: tx(it, 'name'), prev: +it.epsPrev, est: +it.eps }); }

  // 휴장 · 조기 폐장을 글로는 적었는데 요일 칸에 표시가 없으면 알린다
  const txt = JSON.stringify([c.watch, c.week?.note_ko]);
  if (/휴장|조기 폐장/.test(txt) && !/휴장일은 없|휴장 없/.test(txt) && !src.some(d => d.closed || d.early))
    warn.push('글에 휴장 · 조기 폐장이 나오는데 week.days[] 에 closed · early 표시가 없다 — 요일 띠에 표시되지 않는다');

  const p0 = positions[0], [py, pm, pd] = p0.last.split('-').map(Number), pw = WD[lang][new Date(Date.UTC(py, pm - 1, pd)).getUTCDay()];
  const label = String(c['weekLabel_' + lang] || c.weekLabel_ko || '').split('·').slice(1).join('·').trim();
  // 맺음 「다음 브리핑」: 평소엔 오늘 저녁 8시. 휴장으로 그 회차를 건너뛰면 판정 스크립트가 정한 다음 회차(2026-12-20)
  const nb = nextBrief(fileDate, 'sun'), T2 = { ...T };
  if (nb && !(nb.session === 'pm' && nb.days === 0)) { const [d, p] = nb.phraseKo.split(' ').reduce((a, w, i, arr) => i === 0 ? [w, arr.slice(1).join(' ')] : a, []);
    T2.when = lang === 'ko' ? `${d} ${p.split(' ')[0]}<br>${p.split(' ')[1]}` : nb.phraseEn.replace(' KST', ' KST<br>').replace(/<br>$/, '');
    T2.what = (lang === 'ko' ? nb.ko : nb.en).split(', ').pop(); }
  if (NY && nb) { T2.when = `${nb.ny.day}<br>${nb.ny.time}`; T2.what = nb.en.split(', ').pop().replace(/^./, c => c.toUpperCase()); }
  return { kind: 'mon', lang, T: { ...T2, cnt: undefined, hl: undefined, more: undefined, posEyebrow: undefined, lgClose: undefined }, warn,
    range: `${days[0].date} – ${days[4].date}`, eyebrow: T.monEyebrow + (label ? ' · ' + label : ''),
    days, count, countTxt: { r: T.cnt(count.r), e: T.cnt(count.e), s: T.cnt(count.s) }, hlTxt: days.map(d => T.hl(d.rows.filter(r => r.kind).length)),
    fallbackTitle: tx(c.cover, 'headline'),
    news, newsTitle: tx(c.weekend, 'title'), newsSub: tx(c.weekend, 'sub'), newsNote: tx(c.weekend, 'note'),
    earn: { eyebrow: up ? tx(c.earnings, 'reel_eyebrow') : T.earnEyebrow, title: up ? tx(c.earnings, 'reel_title') : earnTitle, featured, rest, moreTxt: T.more(rest.length) },
    pos: positions.map(p => ({ name: p['name_' + lang], close: p.close, wk: p.wk, fromHi: p.fromHi, pos: p.pos, ma20Pos: p.ma20Pos, ma200Pos: p.ma200Pos })),
    posEyebrow: T.posEyebrow(pm, pd, pw), lgClose: T.lgClose(pw) };
}
