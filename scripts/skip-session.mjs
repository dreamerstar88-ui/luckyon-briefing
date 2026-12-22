#!/usr/bin/env node
// 브리핑 회차를 휴장 때문에 건너뛰는지 정하고, 다음에 실제로 나가는 회차를 알려 준다 — 2026-12-20(사용자 「건너뛰게 바꿔」).
// 휴장일에 정상 발행하면 시세 카드가 앞 회차와 같은 숫자에 「휴장」만 붙어 나간다(12-25 주: 목요일 종가가 세 번) — 그래서 건너뛴다.
//   아침판(am · 화~토 07:00): 전날(미국 날짜) 미국장이 휴장이었으면 건너뜀 — 다룰 마감이 없다
//   저녁판(pm · 월~금 19:00): 그날 한국 · 미국이 모두 휴장이면 건너뜀 — 한쪽이라도 열리면 진행
//   토요일 결산(sat) · 월요일 이번 주 일정(sun)은 건너뛰지 않는다
// 휴장일은 data/market-holidays.json(평일만 · 범위 밖은 판정하지 않고 진행).
//
// 사용: node scripts/skip-session.mjs <DATE> <am|pm|sat|sun>
//   건너뜀 → 「⏭️ 건너뜀 — 사유」 · 종료 코드 3   /   진행 → 「진행」과 그 회차에 쓸 다음 브리핑 문구(한국어 · 영어) · 종료 코드 0
//   node scripts/skip-session.mjs --self-test
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isNy, toNy, dayDiff, h12, nyDateLabel } from './lib/ny-time.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const H = JSON.parse(fs.readFileSync(path.join(root, 'data', 'market-holidays.json'), 'utf8'));
const WD = ['일', '월', '화', '수', '목', '금', '토'], WDE = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const iso = d => d.toISOString().slice(0, 10), add = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const wday = s => new Date(s + 'T00:00:00Z').getUTCDay();
const inRange = s => s >= H.from && s <= H.to;
const usClosed = s => H.us.closed.includes(s), krClosed = s => H.kr.closed.includes(s);
const HOUR = { sun: 8, am: 8, sat: 13, pm: 20 };   // 카드에 적는 시각(KST)

// 그 날의 회차(시각 순)
const slots = s => { const w = wday(s), r = [];
  if (w === 1) r.push('sun'); if (w >= 2 && w <= 6) r.push('am'); if (w === 6) r.push('sat'); if (w >= 1 && w <= 5) r.push('pm'); return r; };

export function skipReason(date, session) {
  if (session === 'am') { const y = add(date, -1); if (inRange(y) && usClosed(y)) return `전날(${y} ${WD[wday(y)]}) 미국장 휴장 — 다룰 마감이 없다`; }
  if (session === 'pm' && inRange(date) && usClosed(date) && krClosed(date)) return `오늘(${date} ${WD[wday(date)]}) 한국 · 미국 모두 휴장`;
  return null;
}
export const outOfRange = date => !inRange(date);

// 다음에 실제로 나가는 회차와 카드 문구. 「다음 브리핑」 줄 · 10장 시계 · 9장 노란 점이 모두 이 값을 쓴다
export function nextBrief(date, session) {
  let d = date, list = slots(d), i = list.indexOf(session);
  for (let k = 0; k < 40; k++) {
    i++; while (i >= list.length) { d = add(d, 1); list = slots(d); i = 0; }
    const s = list[i]; if (skipReason(d, s)) continue;
    const days = Math.round((new Date(d + 'T00:00:00Z') - new Date(date + 'T00:00:00Z')) / 864e5), h = HOUR[s];
    const dayKo = days === 0 ? '오늘' : days === 1 ? '내일' : `${WD[wday(d)]}요일`;
    const partKo = { 8: '아침 8시', 13: '오후 1시', 20: '저녁 8시' }[h];
    // 영어판은 뉴욕 시각(2026-12-23 회차부터 · lib/ny-time.mjs): 같은 날이거나 저녁 회차의 바로 다음 날 아침이면 시각만, 그 밖은 요일을 붙인다
    const ny = isNy('en', date), a = toNy(date, HOUR[session]), b = toNy(d, h), gap = dayDiff(a.date, b.date);
    const timeEn = ny ? `${h12(b.hh, b.mm, true)} ET` + (gap === 0 || (gap === 1 && b.hh < 12 && a.hh >= 12) ? '' : ` ${WDE[b.wd]}`)
      : `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'} KST` + (days === 0 ? '' : days === 1 ? (s === 'am' ? '' : ' tomorrow') : ` ${WDE[wday(d)]}`);
    const em = { am: '☀️', pm: '🌙', sat: '📊', sun: '🗓' }[s], emEn = ny ? { am: '🌙', pm: '☀️' }[s] || em : em;
    const subKo = { am: '미국장 마감 정리', pm: '미국장 개장 전', sat: '한 주 결산', sun: '이번 주 일정' }[s];
    const subEn = { am: 'US close wrap-up', pm: 'before the US open', sat: 'the week in review', sun: 'the week ahead' }[s];
    return { date: d, session: s, days, hour: h, fromHour: HOUR[session], minutes: days * 1440 + h * 60, phraseKo: `${dayKo} ${partKo}`, phraseEn: timeEn,
      ko: `${em} 다음 브리핑 — ${dayKo} ${partKo}, ${subKo}`, en: `${emEn} Next brief — ${timeEn}, ${subEn}`, ny: ny ? { day: WDE[b.wd], time: `${h12(b.hh, b.mm, true)} ET` } : null };
  }
  return null;
}

function selfTest() {
  const ok = [], bad = [], eq = (name, a, b) => (a === b ? ok : bad).push(`${name}: ${JSON.stringify(a)}${a === b ? '' : ` ≠ ${JSON.stringify(b)}`}`);
  // 건너뛰기: 12/25 주 · 2027 월요일 휴장 · 성금요일 · 추수감사절 · 한국만 쉬는 날
  eq('12/24 목 저녁(미국 조기 폐장)', !!skipReason('2026-12-24', 'pm'), false);
  eq('12/25 금 아침(목요일 장은 열림)', !!skipReason('2026-12-25', 'am'), false);
  eq('12/25 금 저녁(한국 · 미국 휴장)', !!skipReason('2026-12-25', 'pm'), true);
  eq('12/26 토 아침(금요일 미국 휴장)', !!skipReason('2026-12-26', 'am'), true);
  eq('12/31 목 저녁(한국만 휴장)', !!skipReason('2026-12-31', 'pm'), false);
  eq('2027-01-19 화 아침(월 MLK)', !!skipReason('2027-01-19', 'am'), true);
  eq('2027-01-18 월 저녁(미국만 휴장)', !!skipReason('2027-01-18', 'pm'), false);
  eq('2027-03-27 토 아침(성금요일)', !!skipReason('2027-03-27', 'am'), true);
  eq('2027-11-26 금 아침(추수감사절)', !!skipReason('2027-11-26', 'am'), true);
  eq('2027-11-27 토 아침(금 조기 폐장 — 열림)', !!skipReason('2027-11-27', 'am'), false);
  // 다음 브리핑 문구: 평소 다섯 가지는 지금 문구(FORMAT_BRIEFING 「next_brief」 표)와 같아야 한다
  eq('평소 아침', nextBrief('2026-12-22', 'am').ko, '🌙 다음 브리핑 — 오늘 저녁 8시, 미국장 개장 전');
  eq('평소 아침 영어(12-22 까지)', nextBrief('2026-12-22', 'am').en, '🌙 Next brief — 8 PM KST, before the US open');
  eq('평소 아침 영어(뉴욕 시각)', nextBrief('2026-12-23', 'am').en, '☀️ Next brief — 6 AM ET, before the US open');
  eq('평소 저녁 영어(뉴욕 시각)', nextBrief('2026-12-23', 'pm').en, '🌙 Next brief — 6 PM ET, US close wrap-up');
  eq('여름 저녁 영어(뉴욕 시각)', nextBrief('2027-07-07', 'pm').en, '🌙 Next brief — 7 PM ET, US close wrap-up');
  eq('월 아침 → 저녁 영어(뉴욕 시각)', nextBrief('2027-01-11', 'sun').en, '☀️ Next brief — 6 AM ET, before the US open');
  eq('날짜 줄 아침판', nyDateLabel('2026-12-23', 'am'), 'Tue, Dec 22, 2026 · Evening');
  eq('날짜 줄 저녁판', nyDateLabel('2026-12-23', 'pm'), 'Wed, Dec 23, 2026 · Morning');
  eq('날짜 줄 월요일판', nyDateLabel('2027-01-04', 'sun'), 'Jan 3, 2027 (Sun)');
  eq('평소 저녁', nextBrief('2026-12-22', 'pm').ko, '☀️ 다음 브리핑 — 내일 아침 8시, 미국장 마감 정리');
  eq('평소 저녁 영어', nextBrief('2026-12-22', 'pm').en, '☀️ Next brief — 8 AM KST, US close wrap-up');
  eq('금 저녁 → 토 아침', nextBrief('2026-12-18', 'pm').ko, '☀️ 다음 브리핑 — 내일 아침 8시, 미국장 마감 정리');
  eq('토 아침 → 결산', nextBrief('2027-01-09', 'am').en, '📊 Next brief — 11 PM ET, the week in review');
  eq('결산 → 월요일', nextBrief('2027-01-09', 'sat').en, '🗓 Next brief — 6 PM ET Sunday, the week ahead');
  eq('결산 → 월요일 한국어', nextBrief('2027-01-09', 'sat').ko, '🗓 다음 브리핑 — 월요일 아침 8시, 이번 주 일정');
  eq('월 아침 → 저녁', nextBrief('2027-01-11', 'sun').ko, '🌙 다음 브리핑 — 오늘 저녁 8시, 미국장 개장 전');
  // 건너뛰는 회차를 지나치는 경우
  eq('12/25 금 아침 → 토 결산', nextBrief('2026-12-25', 'am').ko, '📊 다음 브리핑 — 내일 오후 1시, 한 주 결산');
  eq('12/25 금 아침 → 토 결산 영어', nextBrief('2026-12-25', 'am').en, '📊 Next brief — 11 PM ET Friday, the week in review');
  eq('12/24 목 저녁 → 금 아침', nextBrief('2026-12-24', 'pm').ko, '☀️ 다음 브리핑 — 내일 아침 8시, 미국장 마감 정리');
  eq('2027-01-18 월 저녁 → 화 저녁', nextBrief('2027-01-18', 'pm').ko, '🌙 다음 브리핑 — 내일 저녁 8시, 미국장 개장 전');
  eq('2027-01-18 월 저녁 → 화 저녁 영어', nextBrief('2027-01-18', 'pm').en, '☀️ Next brief — 6 AM ET Tuesday, before the US open');
  eq('2027-03-26 금 저녁 → 토 결산', nextBrief('2027-03-26', 'pm').ko, '📊 다음 브리핑 — 내일 오후 1시, 한 주 결산');
  eq('시계 시간: 12/25 금 아침 → 29시간', nextBrief('2026-12-25', 'am').minutes / 60 - 8, 29);
  console.log(ok.length + '개 맞음' + (bad.length ? ` · ${bad.length}개 틀림\n  ` + bad.join('\n  ') : ''));
  process.exitCode = bad.length ? 1 : 0;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/skip-session.mjs')) {
  const [date, ses] = process.argv.slice(2);
  if (date === '--self-test') selfTest();
  else if (!/^\d{4}-\d\d-\d\d$/.test(date || '') || !(ses in HOUR)) { console.error('사용: node scripts/skip-session.mjs <DATE> <am|pm|sat|sun>  |  --self-test'); process.exit(2); }
  else {
    if (outOfRange(date)) console.log(`⚠ ${date} 는 휴장일 목록(data/market-holidays.json ${H.from} ~ ${H.to}) 밖이다 — 판정하지 않고 진행한다. 목록에 그 해를 채운다`);
    const why = skipReason(date, ses);
    if (why) { console.log(`⏭️ 건너뜀 — ${date} ${ses}: ${why}`); process.exitCode = 3; }
    else { const n = nextBrief(date, ses); console.log(`진행 — ${date} ${ses}\nnext_brief_ko: ${n.ko}\nnext_brief_en: ${n.en}` + (isNy('en', date) ? `\ndateLabel_en: ${nyDateLabel(date, ses)}   ← 영어판 날짜 줄(뉴욕 날짜) — dateLabel_en 과 영어 캡션 첫 줄에 그대로 쓴다` : '')); }
  }
}
