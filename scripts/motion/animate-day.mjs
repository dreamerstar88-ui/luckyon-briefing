#!/usr/bin/env node
// 평일 브리핑 한 회차의 카드 10장을 움직이는 카드(모션그래픽) mp4 로 만든다 — 2026-12-09.
// 사용자가 12-08 장마다 확정한 판(브리핑 모션그래픽 시안_2026-12-06/정한 것_움직이는 카드.md)을 매일 루틴에서 그대로 뽑는다.
//
// 사용: node scripts/motion/animate-day.mjs <DATE> <ko|en> <am|pm> [--cards 1,2,3]
//   → cards/<DATE>/<SESSION>/<LANG>/card<N>.mp4 (같은 폴더의 card<N>.png 옆)
//
// 카드 HTML 은 render-cards-day.mjs 를 KEEP_CARD_HTML=1 로 한 번 더 돌려 얻는다(PNG 도 같은 내용으로 다시 써진다).
// 한 장이 실패하면 그 장의 mp4 만 없다 — publish-instagram.mjs 가 그 장은 PNG 로 올린다(캐러셀은 그림 · 영상을 섞을 수 있다).
// 모든 장이 실패해도 종료 코드는 0 — 움직이는 카드 때문에 브리핑이 멈추면 안 된다. 결과는 마지막 줄 「움직이는 카드 N/10」.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [date, lang, session] = process.argv.slice(2);
if (!date || !['ko', 'en'].includes(lang) || !['am', 'pm'].includes(session)) {
  console.error('사용: node scripts/motion/animate-day.mjs <DATE> <ko|en> <am|pm> [--cards 1,2,3]'); process.exit(2);
}
const i = process.argv.indexOf('--cards');
const only = i > 0 ? process.argv[i + 1].split(',').map(Number) : null;
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..', '..');
const tmp = `.motion-${session}-${lang}`;
const outDir = path.join(root, 'cards', date, session, lang);
const contentFile = path.join(root, 'content', `${date}-${session}.json`);

// 장마다 뽑는 설정
//   --end 4.5 --fit: 모든 장의 시간표를 같은 비율로 늘이거나 줄여 움직임이 4.5초에 끝나게 한다 — 영상은 6초, 끝 1.5초는 멈춤
//     (2026-12-13 사용자 「움직임 시간 비율은 똑같이 하되 모든 장수 움직임끝을 4.5초로 다 통일」. 그 전 12-08 판은 「5초 이하는 5초로」 · 7장만 5.5초,
//      자료가 길면 영상을 8초까지 늘렸다 — 이제는 늘 4.5초라 영상 길이가 늘지 않는다)
//   1 · 9 · 10장 --keep-end: 끝 장면(1장 시계 · 범위, 9장 시간 띠, 10장 시계)을 남긴다 — 마지막 화면이 게시 카드와 다르다
const opts = n => ['--end', '4.5', '--fit', ...([1, 9, 10].includes(n) ? ['--keep-end'] : [])];

const run = (cmd, args, env = {}) => new Promise(res => {
  const p = spawn(cmd, args, { cwd: root, env: { ...process.env, ...env } });
  let out = '';
  p.stdout.on('data', d => (out += d)); p.stderr.on('data', d => (out += d));
  p.on('close', code => res({ code, out: out.trim() }));
  p.on('error', e => res({ code: -1, out: String(e) }));
});

// 영상 변환 도구(ffmpeg) 찾기(2026-12-09): 클라우드 루틴은 npm install 이 403 으로 막힌 적이 있어(ROUTINE_COMMON §1) ffmpeg-static 이 없을 수 있다.
// 저장소 설치본 → FFMPEG_PATH → PATH → 전역 npm 설치본 → 임시 폴더에 npm 으로 받기 → pip(imageio-ffmpeg)로 받기.
// 쓸 수 있는지는 animate-card 와 같은 조합(H.264 + 소리 없는 AAC 트랙 + faststart)으로 0.2초짜리를 실제로 만들어 보고 정한다.
// 찾은 경로는 FFMPEG_PATH 로 animate-card 에 넘긴다. 끝내 못 찾으면 10장을 헛돌리지 않고 바로 끝낸다(PNG 로 발행).
// MOTION_FFMPEG_SKIP=static,env,path,global,npm,pip 로 단계를 건너뛰어 다음 단계를 시험할 수 있다.
const SKIP = (process.env.MOTION_FFMPEG_SKIP || '').split(',');
const works = p => { try { const q = spawnSync(p, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=30:d=0.2', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
  '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', path.join(os.tmpdir(), 'motion-ffmpeg-probe.mp4')], { encoding: 'utf8', timeout: 30000 }); return q.status === 0; } catch { return false; } };
const sh = (cmd, t = 180000) => spawnSync(cmd, { shell: true, encoding: 'utf8', timeout: t });
async function findFfmpeg() {
  const steps = [
    ['static', async () => { try { return (await import('ffmpeg-static')).default; } catch { return null; } }],
    ['env', async () => process.env.FFMPEG_PATH || null],
    ['path', async () => 'ffmpeg'],
    ['global', async () => { const g = sh('npm root -g', 30000).stdout?.trim(); return g ? path.join(g, 'ffmpeg-static', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg') : null; }],
    ['npm', async () => { const d = path.join(os.tmpdir(), 'motion-ffmpeg-npm'); sh(`npm install --no-save --no-audit --no-fund --prefix "${d}" ffmpeg-static`); return path.join(d, 'node_modules', 'ffmpeg-static', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'); }],
    ['pip', async () => { const d = path.join(os.tmpdir(), 'motion-ffmpeg-pip'); sh(`python3 -m pip install --quiet --target "${d}" imageio-ffmpeg || python -m pip install --quiet --target "${d}" imageio-ffmpeg`); const b = path.join(d, 'imageio_ffmpeg', 'binaries'); const f = fs.existsSync(b) && fs.readdirSync(b).find(n => /^ffmpeg/.test(n)); if (f && process.platform !== 'win32') fs.chmodSync(path.join(b, f), 0o755); return f ? path.join(b, f) : null; }],
  ];
  for (const [name, get] of steps) {
    if (SKIP.includes(name)) continue;
    const p = await get(); if (!p || (p !== 'ffmpeg' && !fs.existsSync(p))) continue;
    if (works(p)) return [name, p];
  }
  return [null, null];
}
const t0 = Date.now();
const [ffFrom, ffPath] = await findFfmpeg();
if (!ffPath) { console.log('❌ 릴스 못 만듦 — 영상 변환 도구(ffmpeg · H.264)를 찾지도 받지도 못함 → 도구를 갖추고 다시 돌린다'); process.exit(date >= '2027-01-01' ? 1 : 0); }
process.env.FFMPEG_PATH = ffPath;
console.log(`· 영상 변환 도구: ${ffFrom} — ${ffPath}`);
// 2027-01-01 회차부터 평일 릴스는 새 폼(밤하늘 · 클로버볼 — scripts/brief/build.mjs)만 쓴다(2026-12-31 사용자 결정).
// 실패하면 옛 폼으로 넘기지 않고 새 폼으로 다시 한다(build.mjs 안에서 3번까지). 아래의 옛 폼은 2026년 회차를 다시 뽑을 때만 쓴다.
// 새 폼은 60초를 통째로 그리므로 card<N>.mp4 는 생기지 않는다. BRIEF_FORM=new 면 2026년 회차도 새 폼으로 뽑는다(시험용).
if ((date >= '2027-01-01' || process.env.BRIEF_FORM === 'new') && !only) {
  console.log('▶ 새 폼 릴스를 만드는 중 — 한 언어에 10분 안팎. 마지막 줄에 「릴스 reel.mp4 — …」 가 찍혀야 끝난 것이다');
  process.exit(await new Promise(res => { const p = spawn(process.execPath, [path.join(root, 'scripts', 'brief', 'build.mjs'), date, lang, session], { cwd: root, env: process.env, stdio: 'inherit' }); p.on('close', c => res(c ?? 1)); p.on('error', () => res(1)); }));
}
// 릴스용 늘린 판(2026-12-22 사용자 「10장 모두 바꿔」): 카드 1388 높이로 그린다 — 그 PNG 는 임시 폴더에(사진 카드 1350 은 덮지 않는다)
const REEL_H = 1388;
const r = await run(process.execPath, [path.join(root, 'scripts', 'render-cards-day.mjs'), date, lang, session], { KEEP_CARD_HTML: '1', CARD_TMP: tmp, CARD_H: String(REEL_H), CARD_PNG_DIR: path.join(root, 'cards', tmp, 'png') });
if (r.code !== 0) { console.log(r.out.split('\n').slice(-5).join('\n')); console.log('움직이는 카드 0/10 — 카드 HTML 을 못 만듦(PNG 로 발행)'); process.exit(0); }

const cards = (only || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
let ok = 0;
const one = async n => {
  const html = path.join(root, 'cards', tmp, `card${n}.html`), out = path.join(outDir, `card${n}.mp4`);
  fs.rmSync(out, { force: true });
  if (!fs.existsSync(html)) { console.log(`· ${n}장: 카드 HTML 없음 → PNG`); return; }
  const a = await run(process.execPath, [path.join(here, 'animate-card.mjs'), html, out, ...opts(n)], { MOTION_CONTENT: contentFile, CARD_H: String(REEL_H) });
  const last = a.out.split('\n').filter(Boolean).pop() || '';
  if (a.code === 0 && fs.existsSync(out) && fs.statSync(out).size > 10000) { ok++; console.log(`· ${n}장: ${last}`); }
  else { fs.rmSync(out, { force: true }); console.log(`· ${n}장: 실패 → PNG (${last.slice(0, 200)})`); }
};
// 두 장씩 함께(크롬 둘) — 한 장 6~10초
for (let k = 0; k < cards.length; k += 2) await Promise.all(cards.slice(k, k + 2).map(one));
fs.rmSync(path.join(root, 'cards', tmp), { recursive: true, force: true });
console.log(`움직이는 카드 ${ok}/${cards.length} [${lang} ${session}] · ${((Date.now() - t0) / 1000).toFixed(0)}초`);

// 릴스 — 2026-12-14 아침부터 평일판은 캐러셀 대신 10장을 이은 세로 릴스 한 편만 올린다(12-13 사용자 결정, publish-instagram.mjs).
// 12-13 시안(브리핑 모션그래픽 시안_2026-12-06/세로릴스_움직이는카드_12월11일아침)과 같은 설정: 1080×1920 · 카드 위 끝 y=134(2026-12-21 부터 카드를 110% 로 키움 — 아래 pad 줄) ·
// 바깥 #08090c(카드 아래 가장자리 색) · 장마다 6초. mp4 가 없는 장은 그 장 PNG 를 6초 멈춘 화면으로 넣는다.
// 소리 — 2026-12-15 아침부터 배경음악(12-14 사용자 〔내일 아침부터 배경음악이 들어가게〕): assets/audio/brief-reel-bgm.m4a 를 그대로 붙인다.
// 이미 60초로 다 섞어 둔 파일이다(1분 120박 · 리듬 6.0초 진입 · 장이 바뀌는 9곳에 종이 넘김 소리 · -14 LUFS · 56~60초 서서히 줄임 ·
// AAC 48kHz 스테레오 128kbps) — 매일 다시 섞지 않고 복사만 한다(-shortest 는 AAC 앞머리 보정 때문에 1798화면에서 끊어서 -t 60 으로 자른다). 만든 곳: 브리핑 모션그래픽 시안_2026-12-06/세로릴스_소리시안_12월11일저녁.
const reel = path.join(outDir, 'reel.mp4');
const bgm = path.join(root, 'assets', 'audio', 'brief-reel-bgm.m4a');
fs.rmSync(reel, { force: true });
const ins = [], chains = [];
for (let n = 1; n <= 10; n++) {
  const mp4 = path.join(outDir, `card${n}.mp4`), png = path.join(outDir, `card${n}.png`);
  if (fs.existsSync(mp4)) { ins.push('-i', mp4); chains.push(''); }
  else if (fs.existsSync(png)) { ins.push('-loop', '1', '-framerate', '30', '-t', '6', '-i', png); chains.push('png'); }
}
if (!fs.existsSync(bgm)) console.log(`릴스 못 만듦 — 배경음악 파일이 없음(${path.relative(root, bgm)}) → 소리 없이 만들지 않는다. main 에 그 파일이 있는지 본다`);
else if (chains.length === 10) {
  // 2026-12-21 사용자 「110%로 적용」: 카드(4:5)를 110%(1188×1486)로 키워 좌우 54px 를 잘라 내고 위 끝 134 에 둔다 — 카드 아래 끝이
  // 인스타 글 · 버튼이 덮는 선(1620, backtest-reels/docs/제작 틀.md)에 닿는다. 카드 안 글 · 칸은 좌우 70px 안쪽이라(20장 실측) 잘리지 않고 여백 22px.
  // 크기를 정해 키우므로 2배 크기(2160×2700) PNG 로 대신 넣는 장도 같은 자리에 온다. 전에는 1350 그대로 붙여 아래 436px 이 비었다
  // 2026-12-22 사용자 「10장 모두 바꿔」: 영상 장은 늘린 판(1080×1388 → 110% 1188×1526 · 아래 끝 1660). 1526 은 짝수여야 해서 1388×1.1=1526.8 을 1526 으로(0.05% 납작)
  // 멈춘 그림으로 대신 넣는 장은 사진 카드(1350)라 전처럼 1486 으로 키운다 — 위 끝은 같고 아래 끝만 1620
  const pad = 'scale=1188:1526:flags=lanczos,crop=1080:1526:54:0,pad=1080:1920:0:134:color=0x08090c,setsar=1';
  const padPng = 'format=yuv420p,scale=1188:1486:flags=lanczos,crop=1080:1486:54:0,pad=1080:1920:0:134:color=0x08090c,setsar=1';
  const fc = chains.map((c, i) => `[${i}:v]${c === 'png' ? padPng : pad}[v${i}]`).join(';') + ';' + chains.map((_, i) => `[v${i}]`).join('') + 'concat=n=10:v=1:a=0[v]';
  const q = spawnSync(ffPath, ['-hide_banner', '-loglevel', 'error', '-y', ...ins, '-i', bgm,
    '-filter_complex', fc, '-map', '[v]', '-map', '10:a', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p',
    '-c:a', 'copy', '-t', '60', '-movflags', '+faststart', reel], { encoding: 'utf8', timeout: 300000 });
  // 화면 수를 세어 60초(1800화면)인지, 소리의 평균 크기로 배경음악이 실제로 들어갔는지(무음이면 -91dB, 이 파일은 약 -17dB) 본다 — 아니면 지운다.
  // 평일판은 릴스만 올리므로(캐러셀로 넘기지 않음) 릴스가 없으면 발행이 멈춘다 — 이 명령을 다시 돌린다
  const f = spawnSync(ffPath, ['-hide_banner', '-i', reel, '-map', '0:v', '-map', '0:a', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8', timeout: 120000 });
  const frames = +((f.stderr || '').match(/frame=\s*(\d+)/g)?.pop()?.match(/\d+/)?.[0] || 0);
  const mean = +((f.stderr || '').match(/mean_volume:\s*(-?[\d.]+)/)?.[1] ?? -999);
  if (q.status === 0 && frames === 1800 && mean > -30) console.log(`릴스 reel.mp4 — 1800화면 · 60초 · 배경음악 평균 ${mean}dB · ${(fs.statSync(reel).size / 1048576).toFixed(1)}MB · 영상 ${chains.filter(c => !c).length}장 + 멈춘 그림 ${chains.filter(Boolean).length}장`);
  else { fs.rmSync(reel, { force: true }); console.log(`릴스 못 만듦 — 끝값 ${q.status} · ${frames}화면 · 소리 평균 ${mean}dB (${(q.stderr || '').trim().slice(-200)}) → 이 명령을 다시 돌린다(릴스가 없으면 발행하지 않는다)`); }
} else console.log(`릴스 못 만듦 — 카드 ${chains.length}/10장만 있음 → 이 명령을 다시 돌린다(릴스가 없으면 발행하지 않는다)`);
