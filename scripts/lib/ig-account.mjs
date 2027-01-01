// 언어별로 올릴 인스타 계정을 고른다 — 2026-12-22 사용자 결정: 2027-01-01 부터 영어판은 새 계정 @luckyon_invest_en 에 올린다.
// 한국어판은 늘 @luckyon_invest(옛 @luckyon_77). 2026-12-31 회차까지는 영어판도 한국어 계정에 올라간다.
//
// 환경변수: 한국어 IG_ACCESS_TOKEN · IG_USER_ID / 영어 IG_ACCESS_TOKEN_EN · (선택) IG_USER_ID_EN
// 영어 토큰이 없으면 한국어 계정으로 돌리지 않고 멈춘다 — 조용히 다른 계정에 올라가는 것이 더 나쁘다.
export const EN_ACCOUNT_SINCE = '2027-01-01';
const EN_USER_ID = '29485419964447004';                       // /me 의 id (2026-12-22 호출로 확인)
export const EN_TOKEN_EXPIRES = '2027-02-20';                 // 2026-12-22 받은 60일 토큰. 새로 받으면 IG_TOKEN_EXPIRES_AT_EN 을 넣거나 이 값을 고친다

export const kstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
export const isEnAccount = (lang, day = kstToday()) => lang === 'en' && day >= EN_ACCOUNT_SINCE;
export const igHandle = (lang, day = kstToday()) => (isEnAccount(lang, day) ? '@luckyon_invest_en' : '@luckyon_invest');

/** 영어 브리핑의 공동 작성자 — 2027-01-01 사용자 결정(「당분간」): 한국어 계정만 보는 사람도 영어 브리핑을 보게 한국어 계정을 초대한다.
 *  평일 · 주간 브리핑만(publish-instagram.mjs). 초대 수락은 사용자 PC 예약 작업이 한다 — 인스타 로그인 토큰으로는 수락할 수 없다.
 *  그만두려면 빈 배열 [] 로. */
export const EN_BRIEF_COLLABORATORS = ['luckyon_invest'];
export const briefCollaborators = (lang, day = kstToday()) => (isEnAccount(lang, day) ? EN_BRIEF_COLLABORATORS : []);

/** 본문 끝에 붙이는 상대 언어 계정 한 줄 — 2026-12-31 사용자 결정(본문의 @이름은 눌리는 링크가 된다). 계정을 나눈 회차부터. 이미 적혀 있으면 그대로 둔다. */
export const withPartner = (caption, lang, day = kstToday()) => {
  if (!caption || day < EN_ACCOUNT_SINCE) return caption;
  const [who, line] = lang === 'ko' ? ['@luckyon_invest_en', '🌎 English → @luckyon_invest_en'] : ['@luckyon_invest', '🇰🇷 한국어 → @luckyon_invest'];
  return new RegExp(who + '(?![\\w.])').test(caption) ? caption : caption.trimEnd() + '\n' + line;
};

/** day = 회차 날짜(한국 날짜 YYYY-MM-DD). 회차 날짜로 가르므로 12-31 회차를 1-1 에 다시 올려도 원래 계정으로 간다. */
export function igAccount(lang, day = kstToday()) {
  const en = isEnAccount(lang, day), key = en ? 'IG_ACCESS_TOKEN_EN' : 'IG_ACCESS_TOKEN';
  const token = process.env[key], user = en ? process.env.IG_USER_ID_EN || EN_USER_ID : process.env.IG_USER_ID;
  if (!token) { console.error(`❌ 환경변수 ${key} 가 없습니다${en ? ' — 영어판은 2027-01-01 부터 @luckyon_invest_en 에 올린다. 한국어 계정에 대신 올리지 않는다' : ''}.`); process.exit(1); }
  if (!user) { console.error('❌ 환경변수 IG_USER_ID 가 없습니다.'); process.exit(1); }
  return { token, user, handle: igHandle(lang, day) };
}
