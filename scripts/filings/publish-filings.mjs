// publish-filings.mjs
// '숫자로 보는 기업 공시' 시리즈를 Instagram 캐러셀로 발행한다.
// scripts/publish-instagram.mjs 와 같은 흐름이지만 경로 축이 다르다
// (브리핑용 content/ 루트를 건드리지 않기 위해 별도 축으로 분리).
//
// 사용법: node --env-file=<토큰파일> scripts/filings/publish-filings.mjs <stamp> <lang>
//   예)   node --env-file="C:/Users/PSJ_1/.secrets/luckyon-ig.env" \
//              scripts/filings/publish-filings.mjs 2026-08-17-nvda ko
//
// 읽는 경로:
//   content/filings/<stamp>.json      → caption_ko / caption_en, (선택) alt_ko / alt_en
//   cards/filings/<stamp>/<lang>/     → card1.png … cardN.png
//
// 필요한 환경변수: IG_ACCESS_TOKEN, IG_USER_ID, PAGES_BASE_URL, (선택) GRAPH_VERSION

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { igAccount } from '../lib/ig-account.mjs';

const stamp = process.argv[2];
const lang = process.argv[3] || 'ko';
if (!stamp) {
  console.error('Usage: node scripts/filings/publish-filings.mjs <stamp> <lang>');
  process.exit(1);
}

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

// fileURLToPath 를 쓴다 — Windows 에서 new URL().pathname 은 '/C:/...' 에
// 공백이 %20 으로 인코딩된 채 나와 경로가 깨진다 (수동 실행 시 실제로 겪음).
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const content = JSON.parse(
  fs.readFileSync(path.join(root, 'content', 'filings', `${stamp}.json`), 'utf8'));
let caption = lang === 'ko' ? content.caption_ko : content.caption_en;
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
const altTexts = (lang === 'ko' ? content.alt_ko : content.alt_en) || [];

const cardSubPath = `cards/filings/${stamp}/${lang}`;
const localCardDir = path.join(root, ...cardSubPath.split('/'));
const CARD_COUNT = fs.readdirSync(localCardDir)
  .filter(f => /^card\d+\.png$/.test(f)).length;
if (CARD_COUNT < 2) { console.error(`❌ ${cardSubPath}/ 에 카드가 없습니다.`); process.exit(1); }
if (CARD_COUNT > 10) {
  console.error(`❌ 캐러셀은 최대 10장입니다. 현재 ${CARD_COUNT}장.`); process.exit(1);
}

const bust = process.env.CACHE_BUST ? `?v=${encodeURIComponent(process.env.CACHE_BUST)}` : '';
const imageUrls = Array.from({ length: CARD_COUNT }, (_, i) =>
  `${PAGES}/${cardSubPath}/card${i + 1}.png${bust}`);

async function api(pathPart, params) {
  const res = await fetch(new URL(`${BASE}/${pathPart}`), {
    method: 'POST',
    body: new URLSearchParams({ ...params, access_token: TOKEN }),
  });
  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(`API 오류 (${pathPart}): ${JSON.stringify(json.error || json)}`);
  }
  return json;
}

async function getStatus(id) {
  const res = await fetch(`${BASE}/${id}?fields=status_code&access_token=${TOKEN}`);
  return (await res.json()).status_code;
}

async function waitFinished(id, label, maxTries = 30) {
  for (let i = 0; i < maxTries; i++) {
    const s = await getStatus(id);
    if (s === 'FINISHED') return;
    if (s === 'ERROR' || s === 'EXPIRED') throw new Error(`${label} 컨테이너 상태 ${s}`);
    await sleep(3000);
  }
  throw new Error(`${label} 컨테이너가 시간 내 FINISHED 되지 않음`);
}

// GitHub Pages 반영 대기. 컨테이너가 github.io 를 막는 환경이면 SKIP_PAGES_WAIT=1.
// (실제 이미지 fetch 는 Instagram 서버가 하므로 발행 자체에는 영향 없음)
async function waitForImages() {
  if (process.env.SKIP_PAGES_WAIT === '1') {
    console.log('· SKIP_PAGES_WAIT=1 → Pages 반영 확인 생략'); return;
  }
  console.log('· GitHub Pages 이미지 반영 대기…');
  for (const u of imageUrls) {
    let ok = false;
    for (let i = 0; i < 40; i++) {
      try { if ((await fetch(u, { method: 'HEAD' })).ok) { ok = true; break; } } catch {}
      await sleep(6000);
    }
    if (!ok) throw new Error(`이미지 URL이 아직 공개되지 않음: ${u}`);
  }
  console.log('· 모든 이미지 공개 확인됨 ✅');
}

async function main() {
  console.log(`\n▶ 공시 시리즈 발행 [${lang.toUpperCase()}] ${stamp} (${CARD_COUNT}장)`);
  await waitForImages();

  const childIds = [];
  for (let i = 0; i < imageUrls.length; i++) {
    const params = { image_url: imageUrls[i], is_carousel_item: 'true' };
    if (altTexts[i]) params.alt_text = altTexts[i];
    const r = await api(`${IG_USER}/media`, params);
    childIds.push(r.id);
    console.log(`· 슬라이드 ${i + 1} 컨테이너 생성: ${r.id}`);
  }
  for (let i = 0; i < childIds.length; i++) await waitFinished(childIds[i], `슬라이드 ${i + 1}`);

  const parent = await api(`${IG_USER}/media`, {
    media_type: 'CAROUSEL', children: childIds.join(','), caption,
  });
  console.log(`· 캐러셀 컨테이너 생성: ${parent.id}`);
  await waitFinished(parent.id, '캐러셀');

  let published;
  for (let i = 0; ; i++) {
    try { published = await api(`${IG_USER}/media_publish`, { creation_id: parent.id }); break; }
    catch (e) {
      if (i >= 5) throw e;
      console.log(`· 발행 재시도 ${i + 1}/5 (${e.message})`);
      await sleep(15000);
    }
  }
  console.log(`\n✅ 발행 완료! media id = ${published.id} [${lang.toUpperCase()}]`);
}

main().catch(err => { console.error(`\n❌ 발행 실패 [${lang}]:`, err.message); process.exit(1); });
