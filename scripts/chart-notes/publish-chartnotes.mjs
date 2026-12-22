// publish-chartnotes.mjs
// "투자 3분 노트"(chart-notes) 카드를 Instagram 캐러셀로 발행한다.
// 브리핑용 publish-instagram.mjs 와 완전히 분리된 스크립트다 — 스키마도 경로도 다르므로
// 어느 한쪽을 고쳐도 다른 축의 발행이 깨지지 않는다.
//
// 사용법: node scripts/chart-notes/publish-chartnotes.mjs <stamp> <lang>
//   예)   node scripts/chart-notes/publish-chartnotes.mjs 2026-08-01-ep01 ko
//
// 읽는 파일:
//   content/chart-notes/<stamp>.json      - caption_ko/caption_en, alt_ko/alt_en
//   cards/chart-notes/<stamp>/<lang>/card1..N.png
//
// 필요한 환경변수:
//   IG_ACCESS_TOKEN  - 장기(60일) 인스타 액세스 토큰
//   IG_USER_ID       - 인스타 비즈니스/크리에이터 계정 ID
//   PAGES_BASE_URL   - GitHub Pages 기본 주소
//   GRAPH_VERSION    - (선택) 그래프 API 버전, 기본 v21.0
//   CACHE_BUST       - (선택) 이미지 URL 에 ?v=... 를 붙여 CDN 캐시를 우회
//   SKIP_PAGES_WAIT  - (선택) '1' 이면 Pages 반영 확인을 건너뛴다.
//                      새 카드를 막 푸시한 직후에는 절대 켜지 말 것.

import fs from 'node:fs';
import path from 'node:path';

import { fileURLToPath } from 'node:url';
import { igAccount } from '../lib/ig-account.mjs';
const stamp = process.argv[2];
const lang = process.argv[3] || 'ko';
if (!stamp) {
  console.error('Usage: node scripts/chart-notes/publish-chartnotes.mjs <stamp> <lang:ko|en>');
  console.error('  예)  node scripts/chart-notes/publish-chartnotes.mjs 2026-08-01-ep01 ko');
  process.exit(1);
}
if (!['ko', 'en'].includes(lang)) { console.error(`lang 은 ko|en 중 하나여야 합니다: ${lang}`); process.exit(1); }

function required(k) {
  const v = process.env[k];
  if (!v) { console.error(`❌ 환경변수 ${k} 가 없습니다.`); process.exit(1); }
  return v;
}

const { token: TOKEN, user: IG_USER } = igAccount(lang);   // 영어판은 2027-01-01 부터 새 계정
const PAGES = required('PAGES_BASE_URL').replace(/\/$/, '');
const VER = process.env.GRAPH_VERSION || 'v21.0';
const BASE = `https://graph.instagram.com/${VER}`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// 경로에 공백이 있거나 윈도우에서 돌 때 URL.pathname 은 '/C:/…/SJ%20PARK%20Project/…' 를
// 돌려줘 파일을 못 찾는다. fileURLToPath 는 두 경우 모두 올바른 경로를 준다.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const contentPath = path.join(root, 'content', 'chart-notes', `${stamp}.json`);
if (!fs.existsSync(contentPath)) {
  console.error(`❌ 콘텐츠 파일이 없습니다: content/chart-notes/${stamp}.json`);
  process.exit(1);
}
const content = JSON.parse(fs.readFileSync(contentPath, 'utf8'));
let caption = lang === 'ko' ? content.caption_ko : content.caption_en;
const altTexts = lang === 'ko' ? content.alt_ko : content.alt_en;
if (!caption) { console.error(`❌ caption_${lang} 이 비어 있습니다.`); process.exit(1); }

// ─── 인스타 캡션 2,200자 맞추기 ─────────────────────────────────────
// 인스타 캡션 상한은 2,200자다. 넘으면 인스타가 뒤를 잘라 끝에 둔 해시태그가 통째로 빠진다
// (2026-12-08 EP.41 마이크론: 2,745자가 2,199자로 잘려 해시태그 0개). 멈추지 않고 줄여서 올린다(사용자 지시 2026-12-08 · 12-09).
// 줄이는 법: 빈 줄로 나뉜 문단을 캡션 끝에서부터 하나씩 뺀다 — 한·영 캡션이면 영어 본문부터 빠진다.
// 빼지 않는 문단: 첫 문단 · 구분선(- - -)과 그 바로 다음 문단 · 해시태그가 든 문단 · 면책 · 고지 문단.
// 그래도 넘으면(남은 것이 전부 빼지 않는 문단) null — 그때만 멈춘다.
// 같은 함수가 main 네 곳(publish-instagram · filings/publish-filings · chart-notes/publish-chartnotes · reels/publish-reel)과
// claude/live 세 곳(backtest/publish-backtest · reels/publish-reel · publish-carousel)에 똑같이 들어 있다 — 고치면 일곱 곳을 같이.
// 따로 파일로 빼지 않은 까닭: 주간 복기 발행(publish-episode.mjs)이 publish-reel.mjs 한 파일만 복사해 돌린다.
function fitCaption(text, max = 2200) {
  if (text.length <= max) return { text, dropped: [] };
  const ps = text.split(/\r?\n[ \t]*\r?\n/);
  const isSep = (p) => /^[\s\-–—=_·.*~]+$/.test(p);
  const keep = ps.map((p, i) => i === 0 || isSep(p) || isSep(ps[i - 1] ?? 'x') || /(^|\s)#[^\s#]+/.test(p) ||
    /(투자 권유|보장하지 않|not (investment|financial) advice|does not guarantee|not a guarantee)/i.test(p));
  const alive = ps.map(() => true), dropped = [];
  const now = () => ps.filter((_, i) => alive[i]).join('\n\n');
  for (let i = ps.length - 1; i >= 0 && now().length > max; i--) if (!keep[i]) { alive[i] = false; dropped.unshift(ps[i]); }
  const out = now();
  return out.length <= max ? { text: out, dropped } : null;
}
if (caption) {
  const captionBefore = caption.length;
  const fit = fitCaption(caption);
  if (!fit) {
    console.error(`❌ 캡션이 ${captionBefore}자입니다. 첫 문단 · 해시태그 · 면책 문단만 남겨도 2,200자를 넘어 줄일 수 없습니다. 캡션을 고쳐 주세요.`);
    process.exit(1);
  }
  caption = fit.text;
  if (fit.dropped.length) {
    console.log(`· 캡션 ${captionBefore}자 → ${caption.length}자로 줄여 올립니다 (인스타 상한 2,200자). 뺀 문단 ${fit.dropped.length}개:`);
    for (const d of fit.dropped) { const t = d.replace(/\s+/g, ' '); console.log(`    - ${t.length > 70 ? t.slice(0, 70) + '…' : t}`); }
  }
}

const cardSubPath = `cards/chart-notes/${stamp}/${lang}`;
const localCardDir = path.join(root, ...cardSubPath.split('/'));
if (!fs.existsSync(localCardDir)) { console.error(`❌ 카드 디렉터리가 없습니다: ${cardSubPath}/`); process.exit(1); }
const CARD_COUNT = fs.readdirSync(localCardDir).filter(f => /^card\d+\.png$/.test(f)).length;
if (CARD_COUNT < 2) { console.error(`❌ ${cardSubPath}/ 에 카드 이미지가 부족합니다 (${CARD_COUNT}장).`); process.exit(1); }
if (altTexts && altTexts.length !== CARD_COUNT) {
  console.warn(`⚠️  alt_${lang} 이 ${altTexts.length}개인데 카드가 ${CARD_COUNT}장입니다 — 남는 슬라이드는 alt 없이 나갑니다.`);
}

// 인스타그램 한도를 «올리기 전에» 확인한다. EP.06 en 은 alt_en[5] 가 1006자라
// 슬라이드 5 를 만들다 API 가 거절했는데, 그때는 이미 슬라이드 4개가 만들어진 뒤였다.
// 한도를 넘는 것은 고치면 그만이지만 «절반쯤 올라간 상태에서 죽는 것»은 매번 사람이
// 중복 게시물이 생겼는지 확인해야 한다. 그래서 API 를 건드리기 전에 여기서 멈춘다.
const LIMITS = { alt_text: 1000, caption: 2200 };
const tooLong = [];
if (caption.length > LIMITS.caption) tooLong.push(`caption_${lang} ${caption.length}자`);   // 캡션은 위 fitCaption 이 이미 줄였다 — 여기 걸리면 줄이기가 고장 난 것
(altTexts || []).forEach((a, i) => {
  if (typeof a === 'string' && a.length > LIMITS.alt_text) tooLong.push(`alt_${lang}[${i + 1}] ${a.length}자`);
});
if (tooLong.length) {
  console.error(`❌ 인스타그램 길이 한도 초과 (alt_text ${LIMITS.alt_text}자 · caption ${LIMITS.caption}자):`);
  tooLong.forEach(t => console.error(`   - ${t}`));
  console.error('   줄인 뒤 다시 실행한다. alt 는 이미지에 들어가지 않으므로 재렌더는 필요 없다.');
  process.exit(1);
}

const bust = process.env.CACHE_BUST ? `?v=${encodeURIComponent(process.env.CACHE_BUST)}` : '';
const imageUrls = Array.from({ length: CARD_COUNT }, (_, i) =>
  `${PAGES}/${cardSubPath}/card${i + 1}.png${bust}`);

async function api(pathPart, params) {
  const url = new URL(`${BASE}/${pathPart}`);
  const body = new URLSearchParams({ ...params, access_token: TOKEN });
  const res = await fetch(url, { method: 'POST', body });
  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(`API 오류 (${pathPart}): ${JSON.stringify(json.error || json)}`);
  }
  return json;
}

async function getStatus(containerId) {
  const res = await fetch(`${BASE}/${containerId}?fields=status_code&access_token=${TOKEN}`);
  const json = await res.json();
  return json.status_code;
}

async function waitFinished(containerId, label, maxTries = 30) {
  for (let i = 0; i < maxTries; i++) {
    const s = await getStatus(containerId);
    if (s === 'FINISHED') return;
    if (s === 'ERROR' || s === 'EXPIRED') throw new Error(`${label} 컨테이너 상태 ${s}`);
    await sleep(3000);
  }
  throw new Error(`${label} 컨테이너가 시간 내 FINISHED 되지 않음`);
}

async function waitForImages() {
  if (process.env.SKIP_PAGES_WAIT === '1') {
    console.log('· SKIP_PAGES_WAIT=1 → Pages 반영 확인 생략');
    return;
  }
  console.log('· GitHub Pages 이미지 반영 대기…');
  for (const u of imageUrls) {
    let ok = false;
    for (let i = 0; i < 40; i++) {
      try {
        const r = await fetch(u, { method: 'HEAD' });
        if (r.ok) { ok = true; break; }
      } catch { /* 네트워크 순간 오류는 무시하고 재시도 */ }
      await sleep(6000);
    }
    if (!ok) throw new Error(`이미지 URL이 아직 공개되지 않음: ${u}`);
  }
  console.log('· 모든 이미지 공개 확인됨 ✅');
}

async function main() {
  console.log(`\n▶ Instagram 발행 시작 [${lang.toUpperCase()}] chart-notes ${stamp} (${CARD_COUNT}장)`);
  imageUrls.forEach(u => console.log('  -', u));
  await waitForImages();

  const childIds = [];
  for (let i = 0; i < imageUrls.length; i++) {
    const params = { image_url: imageUrls[i], is_carousel_item: 'true' };
    if (altTexts && altTexts[i]) params.alt_text = altTexts[i];
    const r = await api(`${IG_USER}/media`, params);
    childIds.push(r.id);
    console.log(`· 슬라이드 ${i + 1} 컨테이너 생성: ${r.id}`);
  }

  for (let i = 0; i < childIds.length; i++) {
    await waitFinished(childIds[i], `슬라이드 ${i + 1}`);
  }

  const parent = await api(`${IG_USER}/media`, {
    media_type: 'CAROUSEL',
    children: childIds.join(','),
    caption,
  });
  console.log(`· 캐러셀 컨테이너 생성: ${parent.id}`);
  await waitFinished(parent.id, '캐러셀');

  // 컨테이너가 FINISHED 여도 media_publish 가 잠시 9007 을 뱉는 경우가 있어 재시도한다.
  let published;
  for (let i = 0; ; i++) {
    try {
      published = await api(`${IG_USER}/media_publish`, { creation_id: parent.id });
      break;
    } catch (e) {
      if (i >= 5) throw e;
      console.log(`· 발행 재시도 ${i + 1}/5 (${e.message})`);
      await sleep(15000);
    }
  }
  console.log(`\n✅ 발행 완료! media id = ${published.id} [${lang.toUpperCase()}]`);

  const pl = await fetch(`${BASE}/${published.id}?fields=permalink&access_token=${TOKEN}`);
  const plJson = await pl.json();
  if (plJson.permalink) console.log(`🔗 ${plJson.permalink}`);
  console.log('\n※ content/chart-notes/_series.json 의 published 에 이 결과를 기록하세요.');
  return published.id;
}

main().catch(err => {
  console.error(`\n❌ 발행 실패 [${lang}]:`, err.message);
  process.exit(1);
});
