#!/usr/bin/env node
// 그날(한국 날짜) 아침·저녁 브리핑이 인스타에 한국어·영어로 다 올라갔는지 확인한다.
// 2026-08-03 저녁 브리핑이 커밋까지만 하고 발행 단계가 안 돌아 빠졌는데 아무도 몰랐다 — 그래서 스토리 루틴이 매일 이걸 돌린다.
//
// 사용: node scripts/check-published.mjs [YYYY-MM-DD]   (없으면 오늘 한국 날짜)
// 필요한 환경변수: IG_ACCESS_TOKEN · IG_USER_ID · (선택) GRAPH_VERSION
// 빠진 게 있으면 종료 코드 1, 다 있으면 0, 주말이면 0.
//
// 가르는 법(2026-12-06 지난 게시물 591개로 시험: 브리핑 394개 중 392개 맞음, 브리핑 아닌 것 섞임 0):
// 캐러셀 · 평일 · 한국 시각 05~12시 = 아침, 18~23시 = 저녁 · 캡션에 luckyon/브리핑/brief · 주간 결산·다음 주 일정 제외.
// shortcut: 캡션에 그 세 낱말이 하나도 없으면 «없음»으로 나온다(8/6 저녁 2개) — 그때는 캡션에 «luckyon» 을 넣는다.
import { skipReason } from './skip-session.mjs';
import { igAccount, isEnAccount } from './lib/ig-account.mjs';
const VER = process.env.GRAPH_VERSION || 'v21.0';

const kst = d => new Date(d.getTime() + 9 * 3600e3);   // UTC 메서드로 한국 시각을 읽는다
const day = process.argv[2] || kst(new Date()).toISOString().slice(0, 10);
const wd = new Date(day + 'T00:00:00Z').getUTCDay();
// 2026-12-19 사용자 일정 변경: 월요일 아침판 없앰(그 자리는 「이번 주 일정」 캐러셀) · 금요일 미국장 마감은 토요일 아침판.
// 12-21(월)부터 월요일은 저녁만, 12-26(토)부터 토요일은 아침만 본다
const ses2 = wd >= 1 && wd <= 5 ? ['am', 'pm'] : [];
if (wd === 1 && day >= '2026-12-21') ses2.splice(0, 1);
if (wd === 6 && day >= '2026-12-26') ses2.push('am');
// 휴장으로 건너뛴 회차(2026-12-20 사용자 「건너뛰게 바꿔」 · scripts/skip-session.mjs)는 빠짐으로 세지 않는다
const skipped = ses2.filter(s => skipReason(day, s));
for (const s of skipped) { console.log(`⏭️ ${day} ${s} — 휴장으로 건너뛴 회차(${skipReason(day, s)})`); ses2.splice(ses2.indexOf(s), 1); }
if (!ses2.length) { console.log(`⏭️ ${day} — 평일 아침 · 저녁 브리핑 회차가 없는 날`); process.exit(0); }

// 2027-01-01 부터 영어판은 다른 계정(@luckyon_invest_en)이다 — 계정마다 그 언어만 센다(다른 계정에 잘못 올라가면 «빠짐»으로 잡힌다)
const split = isEnAccount('en', day), list = [];
for (const lang of split ? ['ko', 'en'] : ['ko']) {
  const { token, user, handle } = igAccount(lang, day);
  const res = await fetch(`https://graph.instagram.com/${VER}/${user}/media?fields=timestamp,caption,media_type&limit=50&access_token=${token}`);
  const j = await res.json();
  if (!res.ok) { console.error(`인스타 목록을 못 받음(${handle}):`, JSON.stringify(j.error || j)); process.exit(2); }
  for (const m of j.data || []) list.push({ ...m, only: split ? lang : null });
}

const seen = new Set();
for (const m of list) {
  const t = kst(new Date(m.timestamp.replace(/\+0000$/, 'Z')));
  // 평일판은 2026-12-14 부터 릴스(VIDEO)다 — 캐러셀만 세던 때는 12-14~12-18 다섯 날 모두 「빠짐」으로 잘못 알렸다(12-19 확인).
  // 릴스는 다른 축(백테스트 · 추세 채널)도 올라오니 캡션 앞머리가 「luckyon 브리핑 / Briefing」인 것만 센다
  const reel = m.media_type === 'VIDEO';
  if ((m.media_type !== 'CAROUSEL_ALBUM' && !reel) || t.toISOString().slice(0, 10) !== day) continue;
  const h = t.getUTCHours(), c = m.caption || '';
  const ses = h >= 5 && h < 13 ? 'am' : h >= 18 ? 'pm' : null;
  if (!ses || !(reel ? /luckyon\s*(브리핑|briefing)/i.test(c.slice(0, 60)) : /luckyon|브리핑|brief/i.test(c))
    || /한 주 결산|다음 주 일정|이번 주 일정|week ahead|weekly/i.test(c.slice(0, 80))) continue;
  const lg = /[가-힣]/.test(c.slice(0, 200)) ? 'ko' : 'en';
  if (m.only && m.only !== lg) { console.log(`⚠️ ${lg === 'en' ? '영어' : '한국어'}판이 다른 계정에 올라가 있다(${ses})`); continue; }
  seen.add(`${ses}-${lg}`);
}
const name = { 'am-ko': '아침 한국어', 'am-en': '아침 영어', 'pm-ko': '저녁 한국어', 'pm-en': '저녁 영어' };
const want = Object.fromEntries(Object.entries(name).filter(([k]) => ses2.includes(k.slice(0, 2))));
const miss = Object.keys(want).filter(k => !seen.has(k)).map(k => want[k]);
console.log(miss.length ? `❌ ${day} 브리핑 빠짐: ${miss.join(' · ')}` : `✅ ${day} ${ses2.map(x => ({ am: '아침', pm: '저녁' })[x]).join('·')} 브리핑 한국어·영어 모두 올라감`);
process.exitCode = miss.length ? 1 : 0;   // fetch 뒤 process.exit() 는 윈도 노드에서 libuv 단언 오류(127)로 죽는다
