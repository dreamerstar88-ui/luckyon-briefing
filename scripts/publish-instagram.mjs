// publish-instagram.mjs
// GitHub Pages에 올라간 카드 이미지들을 Instagram 캐러셀로 발행한다.
// 2026-12-14 아침부터 평일판(am · pm)은 캐러셀 대신 reel.mp4(10장을 이은 60초 세로 릴스) 한 편만 올린다 — 12-13 사용자 결정. 아래 publishReel.
//   평일판은 무조건 릴스 — 실패해도 캐러셀로 넘기지 않고 릴스로 다시 시도한다(12-13 사용자 「무조건 릴스로만 … 차라리 다시 시도하는걸로」).
// 2026-12-09: 카드 폴더에 card<N>.mp4(움직이는 카드 — scripts/motion/animate-day.mjs)가 있으면 그 장은 영상으로 올린다.
//   영상이 실패하면 그 장만 PNG 로, 캐러셀째 실패하면 모두 PNG 로 다시 올린다. MOTION=0 이면 모두 PNG. --dry-run 은 게시 직전까지만.
// Instagram API with Instagram Login (graph.instagram.com) 사용.
//
// 사용법: node scripts/publish-instagram.mjs <date> <lang> <session:am|pm>
//   예)   node scripts/publish-instagram.mjs 2026-07-16 ko am
//   session 을 생략하면 구버전 content/<date>.json / cards/<date>/<lang>/ 경로로 동작한다.
//
// 필요한 환경변수:
//   IG_ACCESS_TOKEN  - 장기(60일) 인스타 액세스 토큰
//   IG_USER_ID       - 인스타 비즈니스/크리에이터 계정 ID (예: 27358818657120221)
//   PAGES_BASE_URL   - GitHub Pages 기본 주소
//                      (예: https://dreamerstar88-ui.github.io/luckyon-briefing)
//   GRAPH_VERSION    - (선택) 그래프 API 버전, 기본 v21.0

import fs from 'node:fs';
import path from 'node:path';
import { buildAltTexts } from './lib/alt-text.mjs';

import { fileURLToPath } from 'node:url';
import { briefCollaborators, igAccount, withPartner } from './lib/ig-account.mjs';
const date = process.argv[2];
const lang = process.argv[3] || 'ko';
const session = process.argv[4] || '';
if (!date) { console.error('Usage: node scripts/publish-instagram.mjs <date> <lang> <session:am|pm|sat|sun>'); process.exit(1); }
if (session && !['am', 'pm', 'sat', 'sun'].includes(session)) { console.error(`session 은 am|pm|sat|sun 중 하나여야 합니다: ${session}`); process.exit(1); }

const { token: TOKEN, user: IG_USER } = igAccount(lang, date);   // 영어판은 2027-01-01 부터 새 계정
const PAGES = required('PAGES_BASE_URL').replace(/\/$/, '');
const VER = process.env.GRAPH_VERSION || 'v21.0';
const BASE = `https://graph.instagram.com/${VER}`;

function required(k) {
  const v = process.env[k];
  if (!v) { console.error(`❌ 환경변수 ${k} 가 없습니다.`); process.exit(1); }
  return v;
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// 경로에 공백이 있거나 윈도우에서 돌 때 URL.pathname 은 '/C:/…/SJ%20PARK%20Project/…' 를
// 돌려줘 파일을 못 찾는다. fileURLToPath 는 두 경우 모두 올바른 경로를 준다.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contentFile = session ? `${date}-${session}.json` : `${date}.json`;
const content = JSON.parse(fs.readFileSync(path.join(root, 'content', contentFile), 'utf8'));
let caption = withPartner(lang === 'ko' ? content.caption_ko : content.caption_en, lang, date);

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

// 슬라이드별 대체 텍스트 (생성 로직·이유는 scripts/lib/alt-text.mjs 참고)
const altTexts = buildAltTexts(content, lang, date, session);

// 로컬에 렌더된 카드 수를 세어 슬라이드 수를 정한다 (구버전 7장 / 신버전 8장 모두 대응)
const cardSubPath = session ? `cards/${date}/${session}/${lang}` : `cards/${date}/${lang}`;
const localCardDir = path.join(root, ...cardSubPath.split('/'));
const CARD_COUNT = fs.readdirSync(localCardDir).filter(f => /^card\d+\.png$/.test(f)).length;
if (CARD_COUNT < 2) { console.error(`❌ ${cardSubPath}/ 에 카드 이미지가 없습니다.`); process.exit(1); }

// 이미지 공개 URL 목록
// CACHE_BUST 를 지정하면(예: 커밋 SHA) 쿼리스트링으로 붙여 GitHub Pages CDN의
// 이전 배포 캐시를 우회한다 — 같은 경로에 이미지를 다시 렌더링해 재발행할 때 필수.
const bust = process.env.CACHE_BUST ? `?v=${encodeURIComponent(process.env.CACHE_BUST)}` : '';
const imageUrls = Array.from({ length: CARD_COUNT }, (_, i) =>
  `${PAGES}/${cardSubPath}/card${i + 1}.png${bust}`);

// 움직이는 카드(2026-12-09 — 사용자 12-08 확정판): 같은 폴더에 card<N>.mp4 가 있으면 그 장은 영상으로 올린다.
// mp4 가 없는 장 · 영상 처리에 실패한 장은 PNG 로 — 캐러셀은 그림과 영상을 섞을 수 있다. MOTION=0 이면 모두 PNG.
// 영상 장에는 alt_text 가 붙지 않는다(인스타 API 는 그림에만 받는다).
const videoUrls = Array.from({ length: CARD_COUNT }, (_, i) =>
  process.env.MOTION !== '0' && fs.existsSync(path.join(localCardDir, `card${i + 1}.mp4`))
    ? `${PAGES}/${cardSubPath}/card${i + 1}.mp4${bust}` : null);
// --dry-run: 컨테이너까지만 만들고 게시하지 않는다(24시간 뒤 저절로 만료 — 공식 문서)
const DRY = process.argv.includes('--dry-run');

// 릴스(2026-12-14 아침부터 — 12-13 사용자 결정 「릴스만」): 평일판(am · pm)은 카드 폴더의 reel.mp4(10장을 이은 60초 세로 영상,
// scripts/motion/animate-day.mjs 가 만든다) 한 편만 올리고 캐러셀은 올리지 않는다. 한국어판 · 영어판 각각.
// 무조건 릴스(12-13 사용자 「무조건 릴스로만 하는 걸로 해. 차라리 다시 시도하는걸로 해.」): reel.mp4 가 없으면 멈추고,
// 실패하면 1분 쉬고 릴스로 다시 — 3번까지. 캐러셀 경로(아래 main 뒷부분)는 주말판(sat · sun)만 탄다.
const reelLocal = path.join(localCardDir, 'reel.mp4');
// 주말판도 릴스 한 편만 올린다 — 월요일 아침 「이번 주 일정」(sun)은 2026-12-21 부터, 토요일 「한 주 결산」(sat)은 2026-12-26 부터(12-20 사용자 「내일부터 한영 모두」 · 실패하면 「릴스로 다시 시도만」):
// 주간 영상 reel.mp4 는 scripts/weekly/build-reel.mjs 가 만든다. 캐러셀 경로(아래 main 뒷부분)는 이제 어느 세션도 타지 않는다(세션 없이 부르는 옛 방식만)
const REEL = ['am', 'pm', 'sat', 'sun'].includes(session);
const reelUrl = `${PAGES}/${cardSubPath}/reel.mp4${bust}`;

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
  const url = `${BASE}/${containerId}?fields=status_code&access_token=${TOKEN}`;
  const res = await fetch(url);
  const json = await res.json();
  return json.status_code; // IN_PROGRESS | FINISHED | ERROR | EXPIRED
}

// 영상은 인스타가 받아 다시 인코딩하므로 오래 걸린다(12-08 시험: 6초 영상 한 장 22~33초) — 영상 장은 5초 × 72번(6분)까지 기다린다
async function waitFinished(containerId, label, maxTries = 30, every = 3000) {
  for (let i = 0; i < maxTries; i++) {
    const s = await getStatus(containerId);
    if (s === 'FINISHED') return;
    if (s === 'ERROR' || s === 'EXPIRED') throw new Error(`${label} 컨테이너 상태 ${s}`);
    await sleep(every);
  }
  throw new Error(`${label} 컨테이너가 시간 내 FINISHED 되지 않음`);
}

async function headOk(u, tries) {
  for (let i = 0; i < tries; i++) {
    try { if ((await fetch(u, { method: 'HEAD' })).ok) return true; } catch {}
    await sleep(6000);
  }
  return false;
}

// GitHub Pages가 이미지를 실제로 서빙할 때까지 대기 (푸시 직후 반영 지연 대비)
// SKIP_PAGES_WAIT=1 이면 건너뛴다 (세션 네트워크 정책이 github.io 접근을 막는 환경용;
// 실제 이미지 fetch는 Instagram 서버가 수행하므로 발행 자체에는 영향 없음)
async function waitForImages() {
  if (process.env.SKIP_PAGES_WAIT === '1') {
    console.log('· SKIP_PAGES_WAIT=1 → Pages 반영 확인 생략');
    return;
  }
  console.log('· GitHub Pages 이미지 반영 대기…');
  for (const u of imageUrls) {
    if (!(await headOk(u, 40))) throw new Error(`이미지 URL이 아직 공개되지 않음: ${u}`);   // 최대 ~4분
  }
  // 영상은 그림과 같은 커밋으로 올라가므로 그림이 보이면 곧 보인다 — 장마다 1분까지만 기다리고, 안 보이면 그 장은 그림으로
  let tries = 10;   // 한 장이 안 보이면 나머지도 같은 커밋이라 안 보일 가능성이 커서 짧게만 본다
  for (let i = 0; i < CARD_COUNT; i++) {
    if (videoUrls[i] && !(await headOk(videoUrls[i], tries))) { console.log(`· 슬라이드 ${i + 1} 영상이 공개되지 않음 → 그림`); videoUrls[i] = null; tries = 1; }
  }
  console.log('· 모든 이미지 공개 확인됨 ✅');
}

async function imageChild(i) {
  const params = { image_url: imageUrls[i], is_carousel_item: 'true' };
  if (altTexts[i]) params.alt_text = altTexts[i];
  return (await api(`${IG_USER}/media`, params)).id;
}

async function videoChild(i) {
  const params = { media_type: 'VIDEO', video_url: videoUrls[i], is_carousel_item: 'true' };
  // 1장(표지)은 피드 격자에 보이는 그림이 첫 화면(움직임 시작 전)이 되지 않게 끝 장면을 고른다. 받지 않으면 빼고 다시 만든다
  if (i === 0) {
    try { return (await api(`${IG_USER}/media`, { ...params, thumb_offset: '5500' })).id; }
    catch (e) { console.log(`· 슬라이드 1 thumb_offset 거절 → 빼고 다시 (${e.message})`); }
  }
  return (await api(`${IG_USER}/media`, params)).id;
}

// 슬라이드 컨테이너를 만들고 처리 완료까지 기다린다. 영상 장이 실패하면 그 장만 그림으로 바꾼다.
async function makeChildren(useVideo) {
  const ids = [], kinds = [];
  for (let i = 0; i < CARD_COUNT; i++) {
    let id = null, kind = '그림';
    if (useVideo && videoUrls[i]) {
      try { id = await videoChild(i); kind = '영상'; }
      catch (e) { console.log(`· 슬라이드 ${i + 1} 영상 컨테이너 실패 → 그림 (${e.message})`); }
    }
    if (!id) id = await imageChild(i);
    ids.push(id); kinds.push(kind);
    console.log(`· 슬라이드 ${i + 1} 컨테이너 생성(${kind}): ${id}`);
  }
  for (let i = 0; i < ids.length; i++) {
    if (kinds[i] !== '영상') { await waitFinished(ids[i], `슬라이드 ${i + 1}`); continue; }
    try { await waitFinished(ids[i], `슬라이드 ${i + 1} 영상`, 72, 5000); }
    catch (e) {
      console.log(`· 슬라이드 ${i + 1} 영상 처리 실패 → 그림 (${e.message})`);
      ids[i] = await imageChild(i); kinds[i] = '그림';
      await waitFinished(ids[i], `슬라이드 ${i + 1}`);
    }
  }
  return { ids, kinds };
}

async function latestMediaTime() {
  const r = await (await fetch(`${BASE}/${IG_USER}/media?fields=timestamp&limit=1&access_token=${TOKEN}`)).json();
  return r.data?.[0] ? Date.parse(r.data[0].timestamp) : 0;
}

async function publish(parentId) {
  // 컨테이너가 FINISHED여도 잠시 뒤에야 발행 가능한 경우가 있어 재시도
  for (let i = 0; ; i++) {
    try {
      return await api(`${IG_USER}/media_publish`, { creation_id: parentId });
    } catch (e) {
      if (i >= 5) throw e;
      console.log(`· 발행 재시도 ${i + 1}/5 (${e.message})`);
      await sleep(15000);
    }
  }
}

// 릴스 한 편 — 게시하면 media id, --dry-run 이면 null. 게시 전에 실패하면 throw(→ 캐러셀로), 게시 단계 오류인데 새 게시물이 이미 있으면 'posted'.
async function publishReel(t0, collab = true) {
  console.log(`\n▶ Instagram 릴스 발행 [${lang.toUpperCase()} ${session.toUpperCase()}] ${date} (${(fs.statSync(reelLocal).size / 1048576).toFixed(1)}MB)${DRY ? ' — 시험(게시 안 함)' : ''}`);
  console.log(`  video: ${reelUrl}`);
  if (process.env.SKIP_PAGES_WAIT === '1') console.log('· SKIP_PAGES_WAIT=1 → Pages 반영 확인 생략');
  else if (!(await headOk(reelUrl, 40))) throw new Error(`릴스 영상이 아직 공개되지 않음: ${reelUrl}`);   // 최대 ~4분
  const params = { media_type: 'REELS', video_url: reelUrl, caption, share_to_feed: 'true' };
  // 표지(피드 · 프로필 격자 그림)는 첫 화면(움직임 시작 전 — 거의 빈 화면)이 아니라 1장이 다 뜬 5초 화면. 받지 않으면 빼고 다시 만든다
  // 새 폼(2027-01-01 부터)은 첫 화면(날짜와 기간)이 표지다 — scripts/brief/build.mjs 가 reel.json 에 적어 둔 시각을 쓴다
  const metaFile = path.join(localCardDir, 'reel.json'), thumb = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')).thumb_offset : 5000;
  const makeReel = async (p) => {
    try { return await api(`${IG_USER}/media`, { ...p, thumb_offset: String(thumb) }); }
    catch (e) { console.log(`· thumb_offset 거절 → 빼고 다시 (${e.message})`); return api(`${IG_USER}/media`, p); }
  };
  // 영어 브리핑은 한국어 계정을 공동 작성자로 초대한다(2027-01-01 사용자 결정). 거절되면 초대 없이 올린다 — 브리핑이 빠지는 것이 더 나쁘다
  const co = collab ? briefCollaborators(lang, date) : [];
  let c = null;
  if (co.length) {
    try { c = await makeReel({ ...params, collaborators: JSON.stringify(co) }); console.log(`· 공동 작성자 초대: ${co.join(' · ')}`); }
    catch (e) { console.log(`⚠️ 공동 작성자 거절 → 초대 없이 올린다 (${e.message})`); }
  }
  c ??= await makeReel(params);
  console.log(`· 릴스 컨테이너 생성: ${c.id}`);
  await waitFinished(c.id, '릴스', 120, 5000);   // 60초 영상 — 10분까지 기다린다
  console.log('· 릴스 인코딩 완료 ✅');
  if (DRY) { console.log('\n🧪 --dry-run: 게시하지 않고 끝냄 (컨테이너는 24시간 뒤 만료)'); return null; }
  try { return (await publish(c.id)).id; }
  catch (e) {
    // 오류가 났어도 실제로는 올라갔을 수 있다 — 시작 뒤 새 게시물이 있으면 두 번 올리지 않는다
    if ((await latestMediaTime()) >= t0 - 5000) { console.log(`· 발행 응답은 오류였지만 새 게시물이 있음 — 다시 올리지 않음 (${e.message})`); return 'posted'; }
    throw e;
  }
}

async function main() {
  if (REEL) {
    if (!fs.existsSync(reelLocal)) throw new Error(`${cardSubPath}/reel.mp4 가 없습니다 — node ${['sat', 'sun'].includes(session) ? 'scripts/weekly/build-reel.mjs' : 'scripts/motion/animate-day.mjs'} ${date} ${lang} ${session} 로 릴스를 다시 만들고 커밋 · 푸시한 뒤 다시 발행한다(평일판은 릴스만 — 캐러셀로 올리지 않는다)`);
    const t0 = Date.now();
    for (let k = 1; ; k++) {
      try {
        const id = await publishReel(t0, k < 3);   // 두 번 실패하면 마지막은 공동 작성자 초대를 빼고 올린다
        if (id && id !== 'posted') console.log(`\n✅ 발행 완료! media id = ${id} [${lang.toUpperCase()} ${session.toUpperCase()}] · 릴스`);
        return id;
      } catch (e) {
        if (k >= 3) throw new Error(`릴스 3번 모두 실패 — ${e.message}`);
        console.log(`· 릴스 ${k}번째 시도 실패 → 1분 뒤 릴스로 다시 (${e.message})`);
        await sleep(60000);
        // 앞 시도가 오류를 냈어도 실제로는 올라갔을 수 있다 — 새 게시물이 있으면 다시 올리지 않는다
        if (!DRY && (await latestMediaTime()) >= t0 - 5000) { console.log('· 시작 뒤 새 게시물이 이미 있음 — 다시 올리지 않음'); return 'posted'; }
      }
    }
  }
  const nVideo = videoUrls.filter(Boolean).length;
  console.log(`\n▶ Instagram 발행 시작 [${lang.toUpperCase()}${session ? ' ' + session.toUpperCase() : ''}] ${date} (${CARD_COUNT}장${nVideo ? ` · 움직이는 카드 ${nVideo}장` : ''})${DRY ? ' — 시험(게시 안 함)' : ''}`);
  const t0 = Date.now();
  await waitForImages();

  // 1) 슬라이드 컨테이너 → 2) 처리 완료 대기
  let { ids, kinds } = await makeChildren(true);

  // 3) 캐러셀(부모) 컨테이너 생성 — 영상이 섞인 캐러셀이 실패하면 모두 그림으로 다시
  const makeParent = async () => {
    const parent = await api(`${IG_USER}/media`, { media_type: 'CAROUSEL', children: ids.join(','), caption });
    console.log(`· 캐러셀 컨테이너 생성: ${parent.id}`);
    await waitFinished(parent.id, '캐러셀', 40, 3000);
    return parent.id;
  };
  let parentId;
  try { parentId = await makeParent(); }
  catch (e) {
    if (!kinds.includes('영상')) throw e;
    console.log(`· 영상 섞인 캐러셀 실패 → 모두 그림으로 다시 (${e.message})`);
    ({ ids, kinds } = await makeChildren(false));
    parentId = await makeParent();
  }
  console.log(`· 슬라이드: ${kinds.map((k, i) => `${i + 1}${k === '영상' ? '▶' : ''}`).join(' ')} (▶ = 움직이는 카드)`);
  if (DRY) { console.log('\n🧪 --dry-run: 게시하지 않고 끝냄 (컨테이너는 24시간 뒤 만료)'); return null; }

  // 4) 발행
  let published;
  try { published = await publish(parentId); }
  catch (e) {
    if (!kinds.includes('영상')) throw e;
    // 오류가 났어도 실제로는 올라갔을 수 있다 — 시작 뒤 새 게시물이 있으면 두 번 올리지 않는다
    if ((await latestMediaTime()) >= t0 - 5000) { console.log(`· 발행 응답은 오류였지만 새 게시물이 있음 — 다시 올리지 않음 (${e.message})`); return null; }
    console.log(`· 영상 섞인 캐러셀 발행 실패 → 모두 그림으로 다시 (${e.message})`);
    ({ ids, kinds } = await makeChildren(false));
    parentId = await makeParent();
    published = await publish(parentId);
  }
  console.log(`\n✅ 발행 완료! media id = ${published.id} [${lang.toUpperCase()}${session ? ' ' + session.toUpperCase() : ''}] · 움직이는 카드 ${kinds.filter(k => k === '영상').length}장`);
  return published.id;
}

main().catch(err => {
  console.error(`\n❌ 발행 실패 [${lang}]:`, err.message);
  process.exit(1);
});
