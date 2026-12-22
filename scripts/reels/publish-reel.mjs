// publish-reel.mjs
// GitHub Pages 에 올라간 mp4 를 Instagram 릴스로 발행한다.
// (캐러셀용 publish-instagram.mjs 와 같은 API 를 쓰지만 media_type=REELS 경로다.
//  영상은 서버가 인코딩하므로 컨테이너가 FINISHED 될 때까지 더 오래 기다린다.)
//
// 사용법: node scripts/reels/publish-reel.mjs <stamp|latest> [ko|en]
//   예)   node scripts/reels/publish-reel.mjs week-2026-07-20
//         node scripts/reels/publish-reel.mjs latest --dry-run
//
// 필요한 환경변수: IG_ACCESS_TOKEN, IG_USER_ID, PAGES_BASE_URL
//   (선택) GRAPH_VERSION, SKIP_PAGES_WAIT=1

import fs from 'node:fs';
import path from 'node:path';

import { fileURLToPath } from 'node:url';
import { igAccount } from '../lib/ig-account.mjs';
const argv = process.argv.slice(2);
const DRY = argv.includes('--dry-run');
const positional = argv.filter((a) => !a.startsWith('--'));
const lang = positional[1] || 'ko';

// 경로에 공백이 있거나 윈도우에서 돌 때 URL.pathname 은 '/C:/…/SJ%20PARK%20Project/…' 를
// 돌려줘 파일을 못 찾는다. fileURLToPath 는 두 경우 모두 올바른 경로를 준다.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const dataDir = path.join(root, 'data', 'reels');

let stamp = positional[0];
if (!stamp || stamp === 'latest') {
  const p = path.join(dataDir, 'latest.txt');
  if (!fs.existsSync(p)) {
    console.error('Usage: node scripts/reels/publish-reel.mjs <stamp|latest> [ko|en]');
    process.exit(1);
  }
  stamp = fs.readFileSync(p, 'utf8').trim();
}

function required(k) {
  const v = process.env[k];
  if (!v) { console.error(`❌ 환경변수 ${k} 가 없습니다.`); process.exit(1); }
  return v;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const { token: TOKEN, user: IG_USER } = DRY ? { token: 'dry', user: 'dry' } : igAccount(lang);   // 영어판은 2027-01-01 부터 새 계정
const PAGES = required('PAGES_BASE_URL').replace(/\/$/, '');
const VER = process.env.GRAPH_VERSION || 'v21.0';
const BASE = `https://graph.instagram.com/${VER}`;

// 발행할 파일
const relDir = `cards/reels/${stamp}/${lang}`;
const localMp4 = path.join(root, ...relDir.split('/'), 'reel.mp4');
if (!fs.existsSync(localMp4)) {
  console.error(`❌ 영상이 없습니다: ${relDir}/reel.mp4\n   먼저 render-reel.mjs 를 실행하세요.`);
  process.exit(1);
}
const videoUrl = `${PAGES}/${relDir}/reel.mp4`;
const coverUrl = `${PAGES}/${relDir}/cover.png`;

// 캡션
const captionFile = path.join(root, ...relDir.split('/'), 'caption.txt');
if (!fs.existsSync(captionFile)) {
  console.error(`❌ 캡션 파일이 없습니다: ${relDir}/caption.txt`);
  process.exit(1);
}
let caption = fs.readFileSync(captionFile, 'utf8').trim();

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
  const res = await fetch(`${BASE}/${id}?fields=status_code,status&access_token=${TOKEN}`);
  const j = await res.json();
  return { code: j.status_code, detail: j.status };
}

// 영상은 인코딩 때문에 이미지보다 훨씬 오래 걸린다 (최대 ~5분 대기)
async function waitFinished(id, maxTries = 60) {
  for (let i = 0; i < maxTries; i++) {
    const { code, detail } = await getStatus(id);
    if (code === 'FINISHED') return;
    if (code === 'ERROR' || code === 'EXPIRED') {
      throw new Error(`컨테이너 상태 ${code}${detail ? ` — ${detail}` : ''}`);
    }
    if (i % 5 === 0) process.stdout.write(`  인코딩 대기… ${i * 5}s\r`);
    await sleep(5000);
  }
  throw new Error('영상 컨테이너가 시간 내 FINISHED 되지 않음');
}

async function waitForPages() {
  if (process.env.SKIP_PAGES_WAIT === '1') {
    console.log('· SKIP_PAGES_WAIT=1 → Pages 반영 확인 생략');
    return;
  }
  console.log('· GitHub Pages 반영 대기…');
  for (const u of [videoUrl, coverUrl]) {
    let ok = false;
    for (let i = 0; i < 40; i++) {
      try { if ((await fetch(u, { method: 'HEAD' })).ok) { ok = true; break; } } catch {}
      await sleep(6000);
    }
    if (!ok) throw new Error(`아직 공개되지 않음: ${u}`);
  }
  console.log('· 공개 확인됨 ✅');
}

async function main() {
  const sizeMb = (fs.statSync(localMp4).size / 1048576).toFixed(2);
  console.log(`\n▶ 릴스 발행 [${lang.toUpperCase()}] ${stamp} (${sizeMb} MB)`);
  console.log(`  video: ${videoUrl}`);
  console.log(`  cover: ${coverUrl}`);
  console.log(`  caption:\n${caption.split('\n').map((l) => '    ' + l).join('\n')}`);

  if (DRY) { console.log('\n· --dry-run: 실제 발행은 하지 않습니다.'); return; }

  await waitForPages();

  // 1) 릴스 컨테이너 생성
  const c = await api(`${IG_USER}/media`, {
    media_type: 'REELS',
    video_url: videoUrl,
    cover_url: coverUrl,
    caption,
    share_to_feed: 'true',
  });
  console.log(`· 컨테이너 생성: ${c.id}`);

  // 2) 인코딩 완료 대기
  await waitFinished(c.id);
  console.log('\n· 인코딩 완료 ✅');

  // 3) 발행
  const pub = await api(`${IG_USER}/media_publish`, { creation_id: c.id });
  console.log(`\n✅ 발행 완료! media id = ${pub.id}`);
}

main().catch((e) => { console.error(`\n❌ 발행 실패: ${e.message}`); process.exit(1); });
