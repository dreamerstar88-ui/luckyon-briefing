// 휴장 · 서머타임 · 해 넘김 · 조기 폐장: 12-30 자료의 날짜만 바꿔 본다. 틀리면 끝값 1
import fs from 'node:fs'; import { build, DIR } from './content.mjs'; const R = JSON.parse(fs.readFileSync(DIR + '/2026-12-30-pm.json', 'utf8')), A = JSON.parse(fs.readFileSync(DIR + '/2026-12-30-am.json', 'utf8')); let bad = 0;
const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) bad++; console.log(`${ok ? '맞음' : '✕ 틀림'} ${n}: ${JSON.stringify(a)}${ok ? '' : ' ≠ ' + JSON.stringify(b)}`); };
const mk = (base, sch, hours) => ({ ...base, schedule: sch.map((t, i) => ({ ...base.schedule[i % 6], time: t })), market_hours: hours === undefined ? base.market_hours : { ...base.market_hours, lines_ko: [hours], lines_en: [''] } }), M = (n, l, r) => build(n, l, r);
let q = M('2026-12-31-pm', 'ko', mk(R, ['1/1 08:00', '12/31 22:30', '1/4 10:00', '12/31']));
eq('해 넘김 순서', q.C.schedule.map(s => s.d + ' ' + s.h), ['12/31 22:30', '12/31 null', '1/1 08:00', '1/4 10:00']);
q = M('2027-07-07-pm', 'ko', mk(R, ['7/7 21:30', '7/8 01:00', '7/8 05:30'], '정규장 22:30 ~ 익일 05:00')); eq('여름 미국장', [q.META.band.o.t, q.META.band.c.t], ['22:30', '05:00']); eq('꼬리표', q.C.schedule.map(s => s.tag), ['before', 'live', 'after']);
q = M('2027-07-07-pm', 'en', mk(R, ['7/7 21:30'], '정규장 22:30 ~ 익일 05:00')); eq('여름 뉴욕 시각', [q.META.now, q.META.next.t, q.META.band.o.t, q.META.band.c.t, q.C.schedule[0].h], ['7 AM', '7 PM', '9:30 AM', '4 PM', '8:30 AM']);
q = M('2026-12-24-pm', 'ko', mk(R, ['12/24 22:30'], '정규장 23:30 ~ 익일 03:00')); eq('조기 폐장', [q.META.band.c.t, q.META.band.early], ['03:00', true]);
q = M('2026-12-25-am', 'ko', mk(A, ['12/25 10:00'], '휴장 · 다음 정규장 월요일 09:00')); eq('성탄절 아침 → 토 오후 1시', [q.META.next.hours, q.META.next.t, q.META.band.closed, q.C.schedule[0].tag], [29, '토 13:00', 'off', null]);
q = M('2027-01-09-am', 'ko', mk(A, ['1/9 10:00'], '다음 정규장 월요일 09:00')); eq('토요일 아침', [q.META.next.hours, q.META.next.t, q.META.band.closed], [5, '13:00', 'wk']);
q = M('2027-01-18-pm', 'en', mk(R, ['1/19 10:00'], '휴장 · 다음 정규장 화요일 23:30')); eq('마틴 루서 킹 날 저녁', [q.META.next.hours, q.META.next.t, q.META.band.closed], [24, 'Tue 6 AM', 'off']);
q = M('2026-12-30-am', 'en', A); eq('영어 아침판(뉴욕 저녁)', [q.META.range.from.md, q.META.range.from.t, q.META.now, q.META.next.t], ['Dec 29', '6 AM', '6 PM', '6 AM']);
console.log(bad ? `${bad}개 틀림` : '모두 맞음'); process.exit(bad ? 1 : 0);
