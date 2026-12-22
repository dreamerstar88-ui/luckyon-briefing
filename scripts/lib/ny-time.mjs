// 영어판의 시각을 뉴욕 시각(ET)으로 바꾼다 — 2026-12-22 사용자 결정(영어판이 2027-01-01 부터 새 계정 @luckyon_invest_en 으로 나뉜다).
// 내용 파일의 공용 칸은 지금처럼 한국 시각(KST)으로 쓰고, 영어 화면을 그릴 때 이 파일이 바꾼다. 한국어판은 손대지 않는다.
//   공용 칸 = schedule[].time · 6장 발표 시각(sub_ko 에서 읽어 sub_en 의 시각을 바꾼다) · market_hours.lines_en(정한 한국 시각 문구) · week.days[].rows[].time
//   영어 문장(제목 · 본문 · 캡션 · 각주)은 처음부터 ET 로 쓴다 — check-ko-en.mjs 가 KST · tonight · overnight 같은 말이 남으면 멈춘다
// 회차 이름도 뒤집힌다: 한국 아침 08:00 = 뉴욕 전날 18:00(여름 19:00) → 영어판은 「전날 · Evening」, 한국 저녁 20:00 = 뉴욕 06:00(여름 07:00) → 「Morning」.
export const EN_NY_SINCE = process.env.EN_NY_SINCE || '2026-12-23';   // 이 날짜 회차부터. 시험할 때만 환경변수로 앞당긴다
export const isNy = (lang, day) => lang === 'en' && day >= EN_NY_SINCE;

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOUR = { am: 8, sun: 8, sat: 13, pm: 20 };   // 카드에 적는 시각(KST) — skip-session.mjs 와 같다
const FMT = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });

/** 한국 날짜 'YYYY-MM-DD' 의 hh:mm(24시를 넘겨도 됨) → 뉴욕 { date:'YYYY-MM-DD', m, d, wd:0~6, hh, mm } */
export function toNy(date, hh, mm = 0) {
  const p = Object.fromEntries(FMT.formatToParts(new Date(Date.parse(date + 'T00:00:00Z') + ((hh - 9) * 60 + +mm) * 6e4)).map(x => [x.type, +x.value]));
  const iso = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  return { date: iso, m: p.month, d: p.day, wd: new Date(iso + 'T00:00:00Z').getUTCDay(), hh: p.hour, mm: p.minute };
}
export const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
export const addDay = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
/** 「8:30 AM」. short 면 정각은 「6 PM」 */
export const h12 = (hh, mm = 0, short = false) => `${hh % 12 || 12}${short && !+mm ? '' : ':' + String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
/** 그 회차 시각의 시차(시간): 겨울 14 · 여름 13 */
export const nyOffset = (date, session) => { const h = HOUR[session] ?? 8, n = toNy(date, h); return h - n.hh - 24 * dayDiff(date, n.date); };

/** 영어판 날짜 줄: 평일 「Mon, Dec 21, 2026 · Evening」 · 주말 「Dec 20, 2026 (Sun)」 */
export function nyDateLabel(date, session) {
  const n = toNy(date, HOUR[session]), y = n.date.slice(0, 4);
  return session === 'am' || session === 'pm' ? `${WD[n.wd]}, ${MON[n.m - 1]} ${n.d}, ${y} · ${n.hh < 12 ? 'Morning' : 'Evening'}` : `${MON[n.m - 1]} ${n.d}, ${y} (${WD[n.wd]})`;
}

// 「12/22 22:15」 · 「22:30」(날짜가 없으면 그 회차 날짜 — 저녁판의 낮 12시 전은 다음 날) → 한국 날짜와 시각
function parseKst(s, date, session) {
  const m = String(s ?? '').match(/^(?:(\d{1,2})\/(\d{1,2})\s+)?(\d{1,2}):(\d{2})(?:\s*KST)?$/); if (!m) return null;
  if (!m[1]) return { date: session === 'pm' && +m[3] < 12 ? addDay(date, 1) : date, hh: +m[3], mm: +m[4] };
  return { date: near(+m[1], +m[2], date), hh: +m[3], mm: +m[4] };
}
// 월/일에 해를 붙인다(12월 회차의 1월 일정 · 1월 회차의 12월 발표)
function near(m, d, date) { let y = +date.slice(0, 4); const cm = +date.slice(5, 7); if (m - cm > 6) y--; else if (cm - m > 6) y++; return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }

/** 운영시간 상자의 영어 줄(한국 시각으로 쓴 정한 문구) → ET. 「Regular 23:30-06:00」 → 「Regular 9:30 AM-4 PM」 · 「Next regular session Mon 09:00」 → 「… Sun 7 PM」 */
export function nyMarketLine(line, date) {
  const s = String(line).replace(/\s*\((winter|summer)\)/i, '')
    .replace(/(Next regular session) (Mon|Tue|Wed|Thu|Fri) (\d{1,2}):(\d{2})/, (_, a, w, h, m) => {
      const n = toNy(addDay(date, (WD.indexOf(w) - new Date(date + 'T00:00:00Z').getUTCDay() + 7) % 7 || 7), +h, +m); return `${a} ${WD[n.wd]} ${h12(n.hh, n.mm, true)}`; })
    .replace(/(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})/g, (_, a, b, c, d) => {
      const p = toNy(date, +a, +b), q = toNy(date, +c, +d), x = h12(p.hh, p.mm, true);
      return `${(p.hh < 12) === (q.hh < 12) ? x.replace(/ [AP]M$/, '') : x}-${h12(q.hh, q.mm, true)}`; });
  return s === line ? line : s + ' ET';
}

/** 평일 회차 내용 → 영어 화면용 사본. 바꾼 칸에는 한국 시각을 kst 로 남긴다(움직임이 순서 · 자리를 셈할 때 쓴다) */
export function nyContent(C, date, session, nextEn) {
  const c = structuredClone(C), et = s => (typeof s === 'string' ? s.replace(/\bKST\b/g, 'ET') : s);
  c.dateLabel_en = nyDateLabel(date, session);
  if (nextEn) c.next_brief_en = nextEn;
  if (c.cover_kicker?.en) c.cover_kicker.en = c.cover_kicker.en.replace(/^US Overnight · (.+?) Close$/, 'US Close · $1');
  if (c.schedule_sub?.en) c.schedule_sub.en = et(c.schedule_sub.en); else c.schedule_sub = et(c.schedule_sub);
  for (const r of c.schedule || []) {
    const k = parseKst(r.time, date, session); if (!k) continue;
    const n = toNy(k.date, k.hh, k.mm);
    r.kst = `${+k.date.slice(5, 7)}/${+k.date.slice(8)} ${k.hh}:${String(k.mm).padStart(2, '0')}`; r.time = `${n.m}/${n.d} ${h12(n.hh, n.mm)}`;
  }
  if (c.market_hours?.lines_en) { c.market_hours.title_en = String(c.market_hours.title_en || '').replace('Korea Market Hours', 'Korea Hours');   // AM · PM 이 붙어 길어진 만큼 제목을 줄여 한 줄을 지킨다(두 줄이면 9장 시간 띠가 빠진다)
    c.market_hours.kst = c.market_hours.lines_en.join(' '); c.market_hours.lines_en = c.market_hours.lines_en.map(l => nyMarketLine(l, date)); }
  for (const s of c.sections || []) {
    if (s.stats) s.note_en = et(s.note_en);
    for (const x of s.stats || []) {
      const all = [...String(x.sub_ko || '').matchAll(/(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})/g)], m = all[all.length - 1]; if (!m) continue;
      const n = toNy(near(+m[1], +m[2], date), +m[3], +m[4]);
      x.kst = `${+m[1]}/${+m[2]} ${+m[3]}:${m[4]}`;
      x.sub_en = String(x.sub_en || '').replace(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{1,2}:\d{2}(?:\s*[AP]M)?(?:\s*(?:KST|ET))?/, `${MON[n.m - 1]} ${n.d} ${h12(n.hh, n.mm)} ET`);
    }
  }
  return c;
}

// ── 검사: 영어 글에 남으면 안 되는 말(check-ko-en.mjs 가 부른다)
// 운영시간 상자 · 6장 시각은 코드가 바꾸므로 보지 않는다. 「overnight index swap · repo · rate」 같은 금융 용어는 둔다
export const NY_BAD = [
  ['영어판은 뉴욕 시각(ET)으로 쓴다 — 「8:30 AM ET」 · 「Dec 23 2 PM ET」. KST 를 남기지 않는다', /\bKST\b|\bKorea(?:n)? time\b/i],
  ['영어판 독자는 뉴욕에 있다 — tonight · overnight · today · tomorrow · yesterday 대신 요일이나 날짜(Wednesday · Dec 23)로 쓴다', /\b(tonight|tomorrow|yesterday|last night|this (?:morning|evening|afternoon))\b|\btoday(?!['’]s? (?:close|open))\b|\bovernight\b(?! (?:index|rate|repo|reverse|lending|funding|swap|facility))/i],
  ['영어판은 12시간제로 쓴다 — 「8:30 AM ET」, 한국 장중 시각은 「2:13 PM Seoul time」', /\b(?:0\d|1[3-9]|2[0-3]):[0-5]\d\b/],
];
export const nySkip = p => /^\.(sources|market_hours|start)\b/.test(p) || /\.stats\[\d+\]\.sub_en$/.test(p) || /schedule_sub/.test(p);
