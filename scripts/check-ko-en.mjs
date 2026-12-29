#!/usr/bin/env node
// 브리핑 콘텐츠 JSON 의 한국어·영어 짝에서 «뜻이 뒤집힌 번역»과 되풀이된 표기 실수를 기계로 잡는다.
// 2026-12-06 아침·저녁 202회차 전수 검토에서 실제로 나간 실수만 규칙으로 옮겼다(ROUTINE_COMMON.md §3 B «한영 뜻 뒤집힘»).
//
// 사용: node scripts/check-ko-en.mjs <DATE> <SESSION>        (content/<DATE>-<SESSION>.json)
//       node scripts/check-ko-en.mjs path/a.json path/b.json  (여러 파일 — 지난 회차 회귀 검사용)
// 걸린 것이 하나라도 있으면 종료 코드 1. 렌더 전에 0 이 될 때까지 고친다.
import fs from 'node:fs';
import path from 'node:path';
import { skipReason, nextBrief } from './skip-session.mjs';
import { isNy, nyDateLabel, NY_BAD, nySkip } from './lib/ny-time.mjs';

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

// 한국어·영어 짝 모으기: x_ko ↔ x_en (문자열·배열), {ko, en} 객체
function pairs(o, p = '', out = []) {
  if (Array.isArray(o)) { o.forEach((v, i) => pairs(v, `${p}[${i}]`, out)); return out; }
  if (!o || typeof o !== 'object') return out;
  if (typeof o.ko === 'string' && typeof o.en === 'string') out.push([p, o.ko, o.en]);
  for (const [k, v] of Object.entries(o)) {
    if (k.endsWith('_ko') && (k.slice(0, -3) + '_en') in o) {
      const e = o[k.slice(0, -3) + '_en'];
      if (typeof v === 'string' && typeof e === 'string') out.push([`${p}.${k}`, v, e]);
      else if (Array.isArray(v) && Array.isArray(e)) v.forEach((s, i) => typeof s === 'string' && typeof e[i] === 'string' && out.push([`${p}.${k}[${i}]`, s, e[i]]));
    }
    if (v && typeof v === 'object') pairs(v, `${p}.${k}`, out);
  }
  return out;
}
const strings = (o, p = '', out = []) => {
  if (typeof o === 'string') out.push([p, o]);
  else if (Array.isArray(o)) o.forEach((v, i) => strings(v, `${p}[${i}]`, out));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) strings(v, `${p}.${k}`, out);
  return out;
};
const isEn = p => /(_en\b|\.en$|_en\[)/.test(p);
const isKo = p => /(_ko\b|\.ko$|_ko\[)/.test(p);
const noTags = s => s.replace(/#\S+/g, '');
const cut = (s, m) => { const i = Math.max(0, m.index - 25); return '…' + s.slice(i, m.index + m[0].length + 20).replace(/\n/g, ' ') + '…'; };

// 원화 방향: 한국어는 «환율 하락 = 원화 강세». 한 문장에 두 방향 낱말이 다 있으면(«내려앉으며 … 최고 수준의 강세») 판정하지 않는다
const KO_STRONG = /(환율|원\/달러)[^.。!?]{0,45}?(하락|내려|내린|내렸|밀려|밀린|밀렸|최저|떨어)|원화[^.。!?]{0,8}강세/;
const KO_WEAK = /(환율|원\/달러)[^.。!?]{0,45}?(상승|올라|오른|올랐|최고|치솟)|원화[^.。!?]{0,8}약세/;
const koWon = ko => { const s = KO_STRONG.test(ko), w = KO_WEAK.test(ko); return s === w ? null : s ? 'strong' : 'weak'; };
// «won» 이 주어일 때만 — «won-dollar rate fell»·«Won Strengthens as USD/KRW Falls» 의 동사는 환율 쪽이라 뺀다
const enWon = verbs => new RegExp(`\\bwon\\b(?![-/]dollar)(?:(?!USD|KRW|dollar|rate|index)[^.;]){0,30}?\\b(${verbs})\\b`, 'i');
const EN_WEAK = enWon('slid|slides|slipped|slips|fell|falls|weakened|weakens|weakest|weaker|edged (?:down|lower)|to an? [\\w-]+ low');
const EN_STRONG = enWon('rose|rises|gained|gains|strengthened|strengthens|strongest|stronger|edged (?:up|higher)|to an? [\\w-]+ high');

// 짝 규칙 — 한국어 쪽과 영어 쪽을 같이 봐야 판정되는 것
const PAIR_RULES = [
  ['사이드카를 circuit breaker 로 옮김', (ko, en) => /사이드카/.test(ko) && !/서킷브레이커/.test(ko) && /circuit[- ]breakers?/i.exec(en)],
  ['환율 하락(원화 강세)을 «won 약세»로 옮김', (ko, en) => koWon(ko) === 'strong' && EN_WEAK.exec(en)],
  ['환율 상승(원화 약세)을 «won 강세»로 옮김', (ko, en) => koWon(ko) === 'weak' && EN_STRONG.exec(en)],
  // 「N거래일 만에 하락」 = N−1일 연속 상승 뒤 하락. 어느 쪽이 틀렸는지는 회차마다 달랐다(8/6 am 은 한국어, 9/22 pm 은 영어) — 시세로 센다
  ['한영 연속 일수가 하나 어긋남(«N거래일 만에 하락» = N−1일 연속 상승) — 시세로 세어 둘 다 맞춘다', (ko, en) => {
    const m = /(\d+)\s*거래일\s*만에\s*(하락|반락|약세)/.exec(ko); if (!m) return null;
    const n = +m[1], w = NUM[n] || '@';
    return new RegExp(`\\b(${n}|${w})(-| )(day|session|straight)s?[- ]?(win|winning|gain|streak|rall)|\\b(${n}|${w}) (straight |consecutive )?(days|sessions) (of gains|above|higher|up)`, 'i').exec(en);
  }],
  ['한영 연속 일수가 하나 어긋남(«N거래일 만에 반등» = N−1일 연속 하락) — 시세로 세어 둘 다 맞춘다', (ko, en) => {
    const m = /(\d+)\s*거래일\s*만에\s*(반등|상승)/.exec(ko); if (!m) return null;
    const n = +m[1], w = NUM[n] || '@';
    return new RegExp(`\\b(${n}|${w})(-| )(day|session)s?[- ]?(losing|decline|slide|losses)|\\b(${n}|${w}) (straight |consecutive )?(days|sessions) (of (losses|declines)|lower|down)`, 'i').exec(en);
  }],
];

// 한 언어만 보는 규칙
const KO_RULES = [
  ['「만에」 붙여 씀 — 띄어 쓴다(«8거래일 만에»)', /\d(거래일|일|주|개월|년)만에/],
  ['같은 낱말 되풀이', /([가-힣]{2,})\s+\1(?![가-힣])/],
  ['맞춤법', /안팎로|됬|몇일|어떻해|할께|샌프란서(?!스)/],
  ['이름 표기 통일 — «앤트로픽»', /앤스로픽/],
  ['이름 표기 통일 — «슈퍼마이크로»', /수퍼마이크로/],
];
const EN_RULES = [
  ['영어에 «%p» — «pp» 또는 «percentage points»', /\d%p\b/],
  ['«buy-side circuit breaker» 는 없는 제도 — buy-side sidecar', /buy-side circuit breaker/i],
  ['이름 표기 통일 — «SK hynix»', /\bSK Hynix\b/],
  ['이름 표기 통일 — «KOSPI»·«KOSDAQ»', /\b(Kospi|Kosdaq)\b/],
  ['원화 금액 표기 통일 — «₩1.2T»·«₩345B»', /₩[\d.,]+\s?(tn|bn)\b|\b(trillion|billion) won\b|\bKRW [\d.,]+ (trillion|billion)\b/],
];

// 영어판 뉴욕 시각(2026-12-22 사용자 결정 · 12-23 회차부터 — lib/ny-time.mjs)
function checkNy(d, ses, day, found) {
  if (!isNy('en', day) || !['am', 'pm', 'sat', 'sun'].includes(ses)) return;
  for (const [p, s] of strings(d)) {
    if (!isEn(p) || nySkip(p)) continue;
    const body = noTags(s).split('\n').filter(l => !/next brief/i.test(l)).join('\n');
    for (const [msg, re] of NY_BAD) { const m = re.exec(body); if (m) found.push([p, msg, cut(body, m)]); }
  }
  const box = (d.market_hours?.lines_en || []).join(' ');
  if (/\bET\b|\d\s*[AP]M/.test(box)) found.push(['.market_hours.lines_en', '운영시간 상자의 영어 줄은 FORMAT_BRIEFING 의 한국 시각 문구를 그대로 쓴다 — 화면을 그릴 때 코드가 뉴욕 시각으로 바꾼다(손으로 바꾸면 두 번 바뀐다)', box.slice(0, 80)]);
  if (ses === 'am' || ses === 'pm') {
    const want = nyDateLabel(day, ses);
    if (d.dateLabel_en !== want) found.push(['.dateLabel_en', `영어판 날짜 줄은 뉴욕 날짜 · 회차 «${want}» (skip-session.mjs 가 찍는 줄)`, String(d.dateLabel_en)]);
    const first = String(d.caption_en || '').split('\n')[0];
    if (first && !first.includes(want)) found.push(['.caption_en', `영어 캡션 첫 줄의 날짜도 «${want}»`, first.slice(0, 90)]);
  }
}

function check(file) {
  return checkData(JSON.parse(fs.readFileSync(file, 'utf8')), path.basename(file, '.json'));
}
function checkData(d, name) {
  const ses = d.session || (name.match(/-(am|pm|sat|sun)$/) || [])[1];
  const found = [];
  for (const [p, ko, en] of pairs(d)) {
    for (const [msg, f] of PAIR_RULES) { const m = f(ko, noTags(en)); if (m) found.push([`${p} (영어 쪽)`, msg, cut(noTags(en), m)]); }
  }
  for (const [p, s] of strings(d)) {
    if (p.startsWith('.sources')) continue;
    if (isKo(p)) {
      for (const [msg, re] of KO_RULES) { const m = re.exec(s); if (m) found.push([p, msg, cut(s, m)]); }
      if (ses === 'pm') { const m = /오늘 새벽[^.。!?]{0,70}?(예정|있다|나온다|발표한다|공개된다|열린다|(결정|발표)\s*$)/.exec(s); if (m) found.push([p, '저녁판에 «오늘 새벽 … 예정» — 이미 지난 시각(«내일 새벽»)', cut(s, m)]); }
      const y = /어제\s*\((\d{1,2})\/(\d{1,2})/.exec(s);
      if (y && d.date) {
        const prev = new Date(d.date + 'T00:00:00Z'); prev.setUTCDate(prev.getUTCDate() - 1);
        if (+y[1] !== prev.getUTCMonth() + 1 || +y[2] !== prev.getUTCDate()) found.push([p, `«어제(${y[1]}/${y[2]})» — 회차 날짜의 어제는 ${prev.getUTCMonth() + 1}/${prev.getUTCDate()}`, cut(s, y)]);
      }
    }
    if (isEn(p)) for (const [msg, re] of EN_RULES) { const m = re.exec(noTags(s)); if (m) found.push([p, msg, cut(noTags(s), m)]); }
  }
  // 다음 브리핑 시각(2026-12-09~ · FORMAT_BRIEFING 「next_brief」 표): 저녁 루틴 19:00 · 12시간 간격 — 아침판 「오늘 저녁 8시 / 8 PM KST」 · 저녁판 「내일 아침 8시 / 8 AM KST」.
  // 앞 회차 파일을 복사하면 옛 문구(「오늘 밤 9시 / 9 PM KST」)가 10장 · 캡션에 남는다(12-08 pm 루틴이 next_brief 를 앞 회차에서 복사함) — 10장 움직이는 카드 시계도 이 문구의 시각을 읽는다
  const day = d.date || (name.match(/^\d{4}-\d{2}-\d{2}/) || [])[0] || '';
  // 2026-12-19 사용자 일정 변경(12-20~): 토요일 아침판(am)은 「오늘 오후 1시」(한 주 결산 13:00) · sat 은 「월요일 아침 8시」 ·
  // sun(월요일 07:00 「이번 주 일정」)은 평일 am 과 같은 「오늘 저녁 8시」. 금요일 pm 은 다른 평일 pm 과 같다
  const wkd = new Date(day + 'T00:00:00Z').getUTCDay(), nw = day >= '2026-12-20';
  let NB = nw && ses === 'am' && wkd === 6 ? ['오늘 오후 1시', '1 PM KST']
    : nw && ses === 'sat' ? ['월요일 아침 8시', '8 AM KST Monday']
    : nw && ses === 'sun' ? ['오늘 저녁 8시', '8 PM KST']
    : { am: ['오늘 저녁 8시', '8 PM KST'], pm: ['내일 아침 8시', '8 AM KST'] }[ses];
  // 휴장으로 다음 회차를 건너뛰는 날(2026-12-20 사용자 「건너뛰게 바꿔」): 다음 브리핑은 scripts/skip-session.mjs 가 정한 다음 회차 — 평소엔 위 표와 글자까지 같다
  if (nw && NB && !skipReason(day, ses)) { const n = nextBrief(day, ses); if (n) NB = [n.phraseKo, n.phraseEn]; }
  checkNy(d, ses, day, found);
  // 월요일 아침판(sun)은 «이번 주» — 칸 제목 · 라벨에 «다음 주»가 남으면 일요일판 견본을 베낀 것이다
  if (nw && ses === 'sun') for (const [p, s] of strings(d))
    if (/(weekLabel_ko|title_ko|sub_ko)$/.test(p) && /다음 주/.test(s)) found.push([p, '월요일 아침 「이번 주 일정」은 «다음 주»가 아니라 «이번 주»로 쓴다(2026-12-19)', s.slice(0, 60)]);
  // 토요일 아침판 상자(2026-12-19 사용자 「주말로 하고 그 외 휴일 등으로 휴장을 하면 그 때 휴장으로」): «주말 · 다음 정규장 ○요일 HH:MM» — 9장 주말 막대가 이 글을 읽는다
  if (ses === 'am' && wkd === 6 && day >= '2026-12-26' && d.market_hours) {
    const mk = (d.market_hours.lines_ko || []).join(' '), me = (d.market_hours.lines_en || []).join(' ');
    if (!/^주말 · /.test(mk) || !/다음 정규장 [월화수목금]요일 \d{1,2}:\d{2}/.test(mk) || /정규장\s*\d{1,2}:\d{2}\s*~/.test(mk))
      found.push(['.market_hours.lines_ko', '토요일 아침판 상자는 «주말 · 다음 정규장 월요일 09:00» 꼴로 쓴다(FORMAT_BRIEFING 「토요일 아침판」)', mk.slice(0, 60)]);
    if (!/^Weekend · /.test(me) || !/Next regular session (Mon|Tue|Wed|Thu|Fri) \d{1,2}:\d{2}/.test(me))
      found.push(['.market_hours.lines_en', '토요일 아침판 영어 상자는 «Weekend · Next regular session Mon 09:00» 꼴로 쓴다', me.slice(0, 60)]);
  }
  // 휴장일 상자(2026-12-19 사용자 「주말로 하고 그 외 휴일 등으로 휴장을 하면 그 때 휴장으로」 · 저녁판 「네, 고쳐」): 휴장이면 정규장 시각을 지우고 한 줄 «○○ 휴장 · 다음 정규장 ○요일 HH:MM»
  // — 정규장 시각이 남으면 9장 막대가 장이 열리는 것처럼 그려진다(옛 규칙 「※ 오늘은 ○○로 하루 휴장」 줄을 더하던 꼴)
  if ((ses === 'am' || ses === 'pm') && day >= '2026-12-20' && d.market_hours) {
    const hk = (d.market_hours.lines_ko || []).join(' '), he = (d.market_hours.lines_en || []).join(' ');
    if (/휴장/.test(hk) && (/정규장\s*\d{1,2}:\d{2}\s*~/.test(hk) || !/다음 정규장 [월화수목금]요일 \d{1,2}:\d{2}/.test(hk)))
      found.push(['.market_hours.lines_ko', '휴장일 상자는 정규장 시각을 지우고 한 줄 «○○ 휴장 · 다음 정규장 ○요일 HH:MM» 으로 쓴다(FORMAT_BRIEFING 「휴장일 처리(평일)」)', hk.slice(0, 60)]);
    if (/Closed/i.test(he) && (/Regular(?: session)?\s*\d{1,2}:\d{2}\s*-/i.test(he) || !/Next regular session (Mon|Tue|Wed|Thu|Fri) \d{1,2}:\d{2}/.test(he)))
      found.push(['.market_hours.lines_en', '휴장일 영어 상자는 «Closed (○○) · Next regular session Mon 23:30» 꼴로 쓴다', he.slice(0, 60)]);
  }
  if (NB && day >= '2026-12-09') {
    for (const [p, s] of strings(d)) {
      if (p.startsWith('.sources')) continue;
      for (const line of s.split('\n')) {
        const ko = /다음 브리핑/.test(line), en = /next brief/i.test(line);
        if ((ko && !line.includes(NB[0])) || (en && !line.includes(NB[1])))
          found.push([p, `다음 브리핑 시각이 다르다 — ${ses} 는 «${ko ? NB[0] : NB[1]}» (FORMAT_BRIEFING 「next_brief」 표 · 앞 회차 문구를 복사하지 않는다)`, line.trim().slice(0, 90)]);
      }
    }
  }
  // 6장 채우는 규칙(2026-12-21 사용자 「적용해」 — FORMAT_BRIEFING 「6장 채우는 규칙」): 발표된 실적 · 지표가 먼저, 남는 칸만 정한 순서의 주요 지수(group "index").
  // 12-04 · 12-11 · 12-21 저녁판이 그날 발표를 빼고(또는 8장으로 돌리고) 지수로 6장을 채웠다
  if ((ses === 'am' || ses === 'pm') && day >= '2026-12-22') {
    const sec6 = (d.sections || []).find(x => x.title_ko === '실적 · 지표 발표');
    if (sec6) {
      const st6 = sec6.stats || [], IDX = /닛케이|상하이종합|항셍|가권|ASX|니프티|다우|러셀|유로스톡스|DAX|FTSE|코스피|코스닥|나스닥|S&P|SOX|필라델피아 반도체/;
      const OK = { pm: ['닛케이225', '상하이종합', '항셍지수', '대만 가권', '호주 ASX200', '인도 니프티50'], am: ['다우', '러셀2000', '유로스톡스50', 'DAX', 'FTSE100'] }[ses];
      const mk = (d.markets || []).map(m => String(m.label || '').toLowerCase());
      const MK = { kospi: '코스피', kosdaq: '코스닥', nasdaq: '나스닥', 's&p 500': 'S&P', sox: 'SOX' };
      const rel = st6.filter(x => x.group !== 'index').length;
      st6.forEach((x, i) => {
        const lb = String(x.label_ko || ''), p = `.sections[6장].stats[${i}]`;
        if (x.group !== 'index' && IDX.test(lb) && !/금리|국채|수익률|실적|매출|순이익|EPS/.test(lb)) found.push([p, '6장 지수 칸은 "group":"index" 를 붙인다(발표 칸 뒤 · 「주요 지수」 표시 — FORMAT_BRIEFING 「6장 채우는 규칙」)', lb]);
        if (x.group === 'index') {
          if (!OK.some(k => lb.includes(k))) found.push([p, `6장 주요 지수는 정한 목록만(${ses}: ${OK.join(' → ')})`, lb]);
          for (const [en, ko2] of Object.entries(MK)) if (mk.some(m => m.startsWith(en)) && lb.includes(ko2)) found.push([p, '2장에 있는 지수를 6장에 다시 넣지 않는다', lb]);
        }
      });
      if (rel >= 6 && st6.some(x => x.group === 'index')) found.push(['.sections[6장]', `발표가 ${rel}개로 6칸이 차는데 지수를 더했다 — 지수는 남는 칸만`, '']);
      if (st6.filter(x => x.group === 'index').length > Math.max(0, 6 - rel)) found.push(['.sections[6장]', `지수가 남는 칸(${Math.max(0, 6 - rel)}칸)보다 많다`, '']);
    }
  }
  // 5장 · 6장 형식(2026-12-10~): 12-10 아침에 5장 비중 줄이 빠지고, 6장 8칸 중 6칸에 이전 값 · 8칸 모두 발표 시각이 없어
  // 비중 줄이 안 나오고 칸이 한꺼번에 켜졌다 — FORMAT_BRIEFING 「6장 칸 형식」 · ROUTINE_PROMPT 5 · 6장 줄
  if (day >= '2026-12-10' && Array.isArray(d.sections)) {
    const r5 = d.sections.find(x => Array.isArray(x.rows));
    if (r5 && !(r5.share && Array.isArray(r5.share.segments) && r5.share.segments.length))
      found.push(['.sections(거래대금 상위).share', '5장 카드 아래 비중 줄(share)이 없다 — 아침 상승 종목 거래대금 비중 · 저녁 상위 2종목 비중', '']);
    for (const [i, r] of ((r5 && r5.rows) || []).entries())
      if (r.short != null) found.push([`.sections(거래대금 상위).rows[${i}].short`, '5장에 공매도 값을 넣지 않는다(2026-12-10 사용자 「5장 공매도 빼」)', String(r.short)]);
    // 3장 거래대금 막대(2026-12-17~): 아침판은 오른 · 내린 종목 거래대금(둘 다 0보다 큰 금액)이라 행마다 dir 'up'|'down' 을 붙여야
    // 색이 맞는다 — 없으면 「내린 종목」이 빨강 · 「+238.5」로 나왔다(12-10~12-16 아침판). 저녁판은 부호 있는 순매수라 dir 을 붙이지 않는다
    if (day >= '2026-12-17') {
      for (const [k, s] of d.sections.entries()) for (const [i, r] of ((s.flows && s.flows.rows) || []).entries()) {
        if (ses === 'am' && !['up', 'down'].includes(r.dir)) found.push([`.sections[${k}].flows.rows[${i}].dir`, '아침판 3장 거래대금 행에 dir(오른 종목 "up" · 내린 종목 "down")이 없다 — FORMAT_BRIEFING 「flows」', `${r.label_ko || ''} ${r.value}`]);
        if (ses === 'pm' && r.dir != null) found.push([`.sections[${k}].flows.rows[${i}].dir`, '저녁판 순매수 행에는 dir 을 붙이지 않는다 — 색은 부호(+ · −)로 정해진다', `${r.label_ko || ''} ${r.dir}`]);
      }
      // 빼기로 한 것을 화면에 적지 않는다(12-16 사용자 검토 — 5장 각주 「공매도 비중은 싣지 않았다」가 12-10부터 매 회차 복사됐다)
      for (const [p, s] of strings(d)) {
        if (p.startsWith('.sources')) continue;
        const m = /공매도[^.。]{0,20}싣지 않|short[- ]volume share is not shown/i.exec(s);
        if (m) found.push([p, '빼기로 한 공매도를 «싣지 않았다»고 화면에 적지 않는다 — 그 문장을 지운다', cut(s, m)]);
      }
    }
    // 2장 아래 두 줄 4칸씩(2026-12-10): am 은 SOX(필라델피아 반도체지수 — 이름을 꼭 밝힌다) · pm 은 KOSDAQ 을 더해 tile_rest 8개
    const mk = d.markets || [], extra = { am: 'SOX', pm: 'KOSDAQ' }[ses];
    if (extra && !mk.some(m => m.label === extra)) found.push(['.markets', `2장 여덟째 아래 칸 ${extra} 가 없다 — ROUTINE_PROMPT A절(11개)`, mk.map(m => m.label).join(', ')]);
    const sox = mk.find(m => m.label === 'SOX');
    if (sox && !(sox.label_ko && sox.label_en)) found.push(['.markets(SOX)', 'SOX 칸에 label_ko 「필라델피아 반도체지수」 · label_en 「PHLX Semiconductor」가 없다', '']);
    if (extra && (d.tile_rest || []).length !== 8) found.push(['.tile_rest', '2장 tile_rest 는 8개(아래 두 줄 4칸씩)', JSON.stringify(d.tile_rest || [])]);
    const s6 = d.sections.find(x => Array.isArray(x.stats) && /실적|Earnings/.test(`${x.title_ko || ''}${x.title_en || ''}`));
    for (const [i, x] of ((s6 && s6.stats) || []).entries()) {
      const sub = String(x.sub_ko || ''), v = String(x.value || ''), at = `.sections(실적 · 지표 발표).stats[${i}] ${x.label_ko || ''}`;
      if (!/\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2}/.test(sub) && !/(시드니|타이베이|도쿄|상하이|홍콩|뭄바이|런던|프랑크푸르트|뉴욕)\s*마감/.test(sub))
        found.push([at, '6장 칸에 발표 시각이 없다 — sub_ko 에 한국시간 「M/D HH:MM 발표」(아시아 지수는 「○○ 마감」)', sub]);
      const se = String(x.sub_en || '');
      if (!/\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2}/.test(se) && !/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{1,2}:\d{2}/.test(se) && !/(Sydney|Taipei|Tokyo|Shanghai|Hong Kong|Mumbai|London|Frankfurt|New York)\s+close/i.test(se))
        found.push([at + ' (영어)', '6장 영어 칸에 발표 시각이 없다 — sub_en 에 「Dec 10 06:15 KST」(아시아 지수는 「Tokyo close」) — 없으면 영어판 칸이 한꺼번에 켜진다', se]);
      if (!v.includes('→') && !/전일\s*[+\-−]?[\d,]/.test(sub))
        found.push([at, '6장 칸 값에 이전 값이 없다 — value 는 「이전 → 실제」(실적은 전년 같은 분기 → 실제, 지수만 sub_ko 「전일 X」)', v]);
    }
  }
  // 선물·옵션 동시만기일(2026-12-19~ · ROUTINE_PROMPT C절): 12-18 저녁판이 美 동시만기일을 9장 다섯째 줄 「보통」으로만 실었다(사용자 「비중 있게」).
  // 3·6·9·12월 — 미국 셋째 금요일은 그날 저녁판, 한국 둘째 목요일은 그날 아침판: 9장 일정 줄이 importance "high" 로 있어야 하고,
  // 1장 표지(제목 · 부제 · 사실 줄)에는 예고를 넣지 않는다 — 표지는 지난 12시간 동안 있었던 일(12-18 사용자 「1페이지에는 넣지 마」).
  // shortcut: 휴장으로 앞당겨진 만기일(그 전 거래일)은 못 잡고, 그날 회차에 「휴장」 안내가 있으면 건너뛴다 — 휴장일 표가 생기면 날짜를 그 표로 정한다
  if (day >= '2026-12-19' && (ses === 'am' || ses === 'pm')) {
    const dt = new Date(day + 'T00:00:00Z'), mo = dt.getUTCMonth() + 1, dd = dt.getUTCDate(), wd = dt.getUTCDay();
    const q = [3, 6, 9, 12].includes(mo);
    const us = q && ses === 'pm' && wd === 5 && dd >= 15 && dd <= 21, kr = q && ses === 'am' && wd === 4 && dd >= 8 && dd <= 14;
    const closed = /휴장/.test(JSON.stringify([d.market_hours || null, (d.schedule || [])[0] || null]));
    if ((us || kr) && !closed) {
      const where = us ? '美 (3·6·9·12월 셋째 금요일)' : '한국 (3·6·9·12월 둘째 목요일)';
      const it = (d.schedule || []).find(x => /동시\s*만기|witching/i.test(`${x.title_ko || ''} ${x.title_en || ''}`));
      if (!it) found.push(['.schedule', `오늘은 ${where} 선물·옵션 동시만기일 — 9장 일정에 넣는다(ROUTINE_PROMPT C절)`, '']);
      else if (it.importance !== 'high') found.push(['.schedule(동시만기일).importance', '동시만기일은 importance "high"(주목)로 싣는다 — ROUTINE_PROMPT C절', String(it.importance)]);
      const cover = JSON.stringify([d.headline_ko, d.headline_en, d.headline_sub_ko, d.headline_sub_en, d.cover_kicker, d.cover_facts]);
      const m = /동시\s*만기|witching/i.exec(cover);
      if (m) found.push(['.cover_facts · headline', '1장 표지에 동시만기일 예고를 넣지 않는다 — 표지는 지난 12시간 동안 있었던 일, 예고는 9장 일정에만', cut(cover, m)]);
    }
  }
  return [name, found];
}

const args = process.argv.slice(2);
if (args[0] === '--self-test') {
  // 2026-08~09 에 실제로 나간 틀린 짝 5개는 걸리고, 맞게 쓴 짝 3개는 안 걸려야 한다
  const bad = { date: '2026-09-22', session: 'pm', summary: {
    lines_ko: ['코스닥은 매수 사이드카가 발동됐다.', '원/달러 환율은 1,372원대까지 밀려 13개월 만에 최저치를 기록했다.', '코스닥, 6거래일 만에 하락', '오늘 새벽 3시(KST)에는 FOMC 결과 발표가 예정돼 있다.', '8거래일만에 반등'],
    lines_en: ['KOSDAQ triggered a circuit breaker.', 'The won slid to a 13-month low near 1,372 per dollar.', 'KOSDAQ Snaps 6-Session Streak', 'FOMC results are due at 3 AM KST.', 'First rebound in 8 sessions'] } };
  const good = { date: '2026-09-22', session: 'pm', summary: {
    lines_ko: ['원/달러 환율이 1,380.9원으로 내렸다.', '원/달러가 1,381원대로 내려 원화가 강세였다.', '코스닥, 6거래일 만에 하락'],
    lines_en: ['The won-dollar rate fell to 1,380.9.', 'Won Strengthens as USD/KRW Falls to the 1,381 Level', 'KOSDAQ falls for the first time in 6 sessions'] } };
  const nb = checkData(bad, 'self-bad')[1].length, ng = checkData(good, 'self-good')[1].length;
  console.log(`자체 시험: 틀린 짝 5개 중 ${nb}개 걸림 · 맞는 짝 3개 중 ${ng}개 걸림`);
  // 다음 브리핑 시각: 12-09 아침판에 옛 문구 셋(카드 ko · en · 영어 캡션)은 걸리고, 새 문구 · 12-08 회차 옛 문구는 안 걸려야 한다
  const old = { session: 'am', next_brief_ko: '🌙 다음 브리핑 — 오늘 밤 9시, 미국장 개장 전', next_brief_en: '🌙 Next brief — 9 PM KST, before the US open', caption_en: 'Markets…\n🌙 Next brief — 9 PM KST, before the US open' };
  const now = { session: 'am', next_brief_ko: '🌙 다음 브리핑 — 오늘 저녁 8시, 미국장 개장 전', next_brief_en: '🌙 Next brief — 8 PM KST, before the US open', caption_en: 'Markets…\n🌙 Next brief — 8 PM KST, before the US open' };
  const fri = { session: 'pm', next_brief_ko: '📊 다음 브리핑 — 내일 아침 8시, 한 주 결산', next_brief_en: '📊 Next brief — 8 AM KST, the week in review' };
  const t1 = checkData(old, '2026-12-09-am')[1].length, t2 = checkData(now, '2026-12-09-am')[1].length, t3 = checkData(old, '2026-12-08-am')[1].length, t4 = checkData(fri, '2026-12-11-pm')[1].length;
  console.log(`자체 시험(다음 브리핑): 옛 문구 3개 중 ${t1}개 걸림 · 새 문구 ${t2}개 · 12-08 옛 문구 ${t3}개 · 금요일 저녁 ${t4}개 걸림`);
  // 선물·옵션 동시만기일: 2027-03-19(셋째 금) 저녁판이 12-18 처럼 「보통」이면 1곳 · 「주목」이면 0 · 「주목」이어도 1장 표지에 예고가 있으면 1곳 ·
  // 하루 전(목) 저녁판은 표지에 있어도 0 · 2027-03-11(둘째 목) 아침판에 일정이 없으면 1곳 · 같은 날 휴장 안내가 있으면 0
  const wSch = imp => [{ time: '3/20 05:00', title_ko: '美 선물·옵션 동시만기일', title_en: 'US Quadruple Witching', detail_ko: '3월 셋째 금요일 · 정규장 마감 시각', detail_en: 'Third Friday of March · at the regular-session close', importance: imp }];
  const wNo = [['chip', { ko: '코스피 +0.5%', en: 'KOSPI +0.5%' }, '2,600']];
  const wYes = [['clock', { ko: '오늘 밤 美 선물·옵션 동시만기일', en: 'US quadruple witching Friday' }, { ko: '마감 내일 새벽 5시', en: 'Close 4 PM ET' }]];
  // 12-23 회차부터 영어판은 뉴욕 시각 — 날짜 줄은 맞는 값을 채워 이 시험이 보려는 것만 세게 한다
  const S = (d, n) => checkData({ dateLabel_en: isNy('en', d.date) && /^(am|pm)$/.test(d.session) ? nyDateLabel(d.date, d.session) : '', ...d }, n);
  const w = [
    S({ session: 'pm', date: '2027-03-19', schedule: wSch('mid'), cover_facts: wNo }, 'w1'),
    S({ session: 'pm', date: '2027-03-19', schedule: wSch('high'), cover_facts: wNo }, 'w2'),
    S({ session: 'pm', date: '2027-03-19', schedule: wSch('high'), cover_facts: wYes }, 'w3'),
    S({ session: 'pm', date: '2027-03-18', schedule: wSch('mid'), cover_facts: wYes }, 'w4'),
    S({ session: 'am', date: '2027-03-11', schedule: [], cover_facts: wNo }, 'w5'),
    S({ session: 'am', date: '2027-03-11', market_hours: { lines_ko: ['임시 휴장 · 다음 정규장 금요일 09:00'] }, schedule: [], cover_facts: wNo }, 'w6'),   // 휴장일 상자는 한 줄 꼴(2026-12-19)
  ].map(r => r[1].length);
  console.log(`자체 시험(동시만기일): 美 보통 ${w[0]}곳(1) · 주목 ${w[1]}(0) · 주목+표지 예고 ${w[2]}곳(1) · 하루 전 ${w[3]}(0) · 한국 일정 없음 ${w[4]}곳(1) · 휴장 ${w[5]}(0)`);
  const wOk = w.join() === '1,0,1,0,1,0';
  // 일정 변경(2026-12-19): 토요일 아침판 옛 문구 2곳 · 새 문구 0 · 화요일 아침 0 · sat 옛 문구 2곳 · 새 0 · sun(월요일) 옛 문구 + 「다음 주」 제목 3곳 · 새 0 · 금요일 저녁 0
  const AM = (ko, en) => ({ next_brief_ko: ko, next_brief_en: en });
  const s = [
    S({ session: 'am', date: '2027-01-09', ...AM('🌙 다음 브리핑 — 오늘 저녁 8시, 미국장 개장 전', '🌙 Next brief — 8 PM KST, before the US open') }, 's1'),
    S({ session: 'am', date: '2027-01-09', ...AM('📊 다음 브리핑 — 오늘 오후 1시, 한 주 결산', '📊 Next brief — 11 PM ET, the week in review') }, 's2'),
    S({ session: 'am', date: '2026-12-22', ...AM('🌙 다음 브리핑 — 오늘 저녁 8시, 미국장 개장 전', '🌙 Next brief — 8 PM KST, before the US open') }, 's3'),
    S({ session: 'sat', date: '2026-12-26', outro: { next_ko: '🗓 다음 브리핑 — 내일 밤 9시, 다음 주 일정', next_en: '🗓 Next brief — 9 PM KST tomorrow, the week ahead' } }, 's4'),
    S({ session: 'sat', date: '2026-12-26', outro: { next_ko: '🗓 다음 브리핑 — 월요일 아침 8시, 이번 주 일정', next_en: '🗓 Next brief — 6 PM ET Sunday, the week ahead' } }, 's5'),
    S({ session: 'sun', date: '2026-12-28', earnings: { title_ko: '다음 주 실적', title_en: 'Earnings ahead' }, outro: { next_ko: '☀️ 다음 브리핑 — 내일 아침 8시, 미국장 마감 정리', next_en: '☀️ Next brief — 8 AM KST, US close wrap-up' } }, 's6'),
    S({ session: 'sun', date: '2026-12-28', earnings: { title_ko: '이번 주 실적', title_en: 'Earnings ahead' }, outro: { next_ko: '🌙 다음 브리핑 — 오늘 저녁 8시, 미국장 개장 전', next_en: '☀️ Next brief — 6 AM ET, before the US open' } }, 's7'),
    S({ session: 'pm', date: '2026-12-25', next_brief_ko: '☀️ 다음 브리핑 — 내일 아침 8시, 미국장 마감 정리', next_brief_en: '☀️ Next brief — 8 AM KST, US close wrap-up' }, 's8'),
    S({ session: 'am', date: '2027-01-09', ...AM('📊 다음 브리핑 — 오늘 오후 1시, 한 주 결산', '📊 Next brief — 11 PM ET, the week in review'), market_hours: { lines_ko: ['토요일 · 일요일 휴장 · 다음 정규장 월요일 09:00'], lines_en: ['Closed Sat & Sun · Next regular session Mon 09:00'] } }, 's9'),
    S({ session: 'am', date: '2027-01-09', ...AM('📊 다음 브리핑 — 오늘 오후 1시, 한 주 결산', '📊 Next brief — 11 PM ET, the week in review'), market_hours: { lines_ko: ['주말 · 다음 정규장 월요일 09:00'], lines_en: ['Weekend · Next regular session Mon 09:00'] } }, 's10'),
    S({ session: 'pm', date: '2026-12-25', next_brief_ko: '☀️ 다음 브리핑 — 내일 아침 8시, 미국장 마감 정리', next_brief_en: '☀️ Next brief — 8 AM KST, US close wrap-up', market_hours: { lines_ko: ['정규장 23:30 ~ 익일 06:00', '※ 오늘(12/25)은 성탄절로 하루 휴장'], lines_en: ['Regular 23:30-06:00 · Closed today (Christmas)'] } }, 's11'),
    S({ session: 'pm', date: '2026-12-25', next_brief_ko: '☀️ 다음 브리핑 — 내일 아침 8시, 미국장 마감 정리', next_brief_en: '☀️ Next brief — 8 AM KST, US close wrap-up', market_hours: { lines_ko: ['성탄절 휴장 · 다음 정규장 월요일 23:30'], lines_en: ['Closed (Christmas) · Next regular session Mon 23:30'] } }, 's12'),
  ].map(r => r[1].length);
  console.log(`자체 시험(일정 변경): ${s.join(' · ')} (기대 2 · 0 · 0 · 2 · 0 · 3 · 0 · 0 · 2 · 0 · 2 · 0)`);
  const sOk = s.join() === '2,0,0,2,0,3,0,0,2,0,2,0';
  // 영어판 뉴욕 시각(2026-12-23 회차부터): 걸려야 할 것 6 · 걸리면 안 될 것 0 · 12-22 까지는 보지 않음
  const Q = (date, x) => S({ session: 'am', date, ...x }, 'n')[1].filter(f => /영어판|영어 캡션|운영시간 상자/.test(f[1])).length;
  const n = [
    Q('2026-12-24', { headline_en: 'The Fed decides at 04:00 KST Thursday' }) > 0, Q('2026-12-24', { headline_en: 'US stocks rose overnight' }) > 0, Q('2026-12-24', { headline_en: 'GDP is due tonight' }) > 0,
    Q('2026-12-24', { headline_en: 'Sidecar triggered at 14:13' }) > 0, Q('2026-12-24', { dateLabel_en: 'Thu, Dec 24, 2026 · Morning' }) > 0, Q('2026-12-24', { market_hours: { lines_en: ['Regular 7 PM-1:30 AM ET'] } }) > 0,
    Q('2026-12-24', { headline_en: 'The Fed decides at 2 PM ET Wednesday; sidecar at 2:13 PM Seoul time; overnight index swaps', caption_en: '📊 luckyon Briefing · Wed, Dec 23, 2026 · Evening\n\n🌙 Next brief — 6 AM ET', market_hours: { lines_en: ['Regular 09:00-15:30 · Auction 08:30-09:00, 15:20-15:30'] } }) === 0,
    Q('2026-12-22', { headline_en: 'Due tonight at 22:30 KST' }) === 0];
  console.log(`자체 시험(영어판 뉴욕 시각): ${n.filter(Boolean).length}/${n.length} 맞음`);
  if (n.includes(false)) process.exit(1);
  process.exit(nb === 5 && ng === 0 && t1 === 3 && t2 === 0 && t3 === 0 && t4 === 0 && wOk && sOk ? 0 : 1);
}
const files = args.length === 2 && /^\d{4}-\d{2}-\d{2}$/.test(args[0]) ? [`content/${args[0]}-${args[1]}.json`] : args;
if (!files.length) { console.error('사용: node scripts/check-ko-en.mjs <DATE> <SESSION>  |  파일 경로…'); process.exit(2); }
let total = 0;
for (const f of files) {
  const [name, found] = check(f);
  total += found.length;
  for (const [p, msg, s] of found) console.log(`✗ ${name} ${p} — ${msg}\n    ${s}`);
}
console.log(total ? `\n걸린 곳 ${total}개 (파일 ${files.length}개) — 고친 뒤 다시 돌린다` : `✅ 한영 검사 통과 (파일 ${files.length}개)`);
process.exit(total ? 1 : 0);
