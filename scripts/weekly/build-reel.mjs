#!/usr/bin/env node
// 주간 브리핑 릴스(60초 · 1080×1920 · 10장면 × 6초)를 회차 내용 파일에서 만든다 — 2026-12-20.
// 월요일 아침 「이번 주 일정」(SESSION=sun) · 토요일 「한 주 결산」(SESSION=sat). 사용자가 12-19~20 확정한 새 디자인(주간 브리핑 영상_2026-12-19).
//
// 사용: node scripts/weekly/build-reel.mjs <DATE> <ko|en> <sat|sun> [--stills <폴더>] [--no-video]
//   → cards/<DATE>/<SESSION>/<LANG>/reel.mp4   (publish-instagram.mjs 가 이 파일을 릴스로 올린다 — 캐러셀로 넘기지 않는다)
//   → cards/<DATE>/<SESSION>/positions.json    (지수 위치 자료 — 한국어 · 영어판이 같은 값을 쓰게 한 번만 받는다)
//
// 실패하면 종료 코드 1 이고 reel.mp4 를 남기지 않는다: 글이 칸을 넘침 · 자료를 못 받음 · 영상이 1800화면이 아님 · 소리가 안 들어감.
// 소리: assets/audio/weekly-reel-bgm.m4a 를 그대로 붙인다. 이미 60초로 다 섞어 둔 파일이다(주간새곡14 1곡(Suno) · 1분 120박 · 저음은 뒤로 ·
// 장면이 바뀌는 9곳에 종이 넘김 소리 · -14 LUFS · 56~60초 줄임 — 12-20 사용자 확정). 만든 곳: backtest-reels/배경음악/통한 프롬프트 — 릴스 배경음악.md
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deriveMon } from './derive.mjs';

const args = process.argv.slice(2), [date, lang, session] = args;
if (!/^\d{4}-\d\d-\d\d$/.test(date || '') || !['ko', 'en'].includes(lang) || !['sat', 'sun'].includes(session)) {
  console.error('사용: node scripts/weekly/build-reel.mjs <DATE> <ko|en> <sat|sun> [--stills <폴더>] [--no-video]'); process.exit(2);
}
const opt = k => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : null; };
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..', '..');
const outDir = path.join(root, 'cards', date, session, lang), reel = path.join(outDir, 'reel.mp4');
const FPS = 30, SEC = 6, t0 = Date.now();
const fail = m => { fs.rmSync(reel, { force: true }); console.log(`❌ 주간 릴스 못 만듦 [${lang} ${session}] — ${m}`); process.exit(1); };

// ── 자료
const contentFile = path.join(root, 'content', `${date}-${session}.json`);
if (!fs.existsSync(contentFile)) fail(`content/${date}-${session}.json 이 없다`);
const C = JSON.parse(fs.readFileSync(contentFile, 'utf8'));
// 기준일 = 그 회차 날짜 앞의 마지막 금요일(월요일 편은 사흘 전 · 토요일 편은 하루 전). 금요일이 휴장이면 그 앞 거래일 종가가 잡힌다
const d0 = new Date(date + 'T00:00:00Z'); d0.setUTCDate(d0.getUTCDate() - ((d0.getUTCDay() + 2) % 7 || 7));
const asOf = d0.toISOString().slice(0, 10);
const posFile = path.join(root, 'cards', date, session, 'positions.json');
let positions;
if (fs.existsSync(posFile) && JSON.parse(fs.readFileSync(posFile, 'utf8')).asOf === asOf) positions = JSON.parse(fs.readFileSync(posFile, 'utf8')).positions;
else {
  const r = spawnSync(process.execPath, [path.join(here, 'positions.mjs'), asOf, '--json', ...(session === 'sat' ? ['--all'] : [])], { encoding: 'utf8', timeout: 240000, env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  try { positions = JSON.parse(r.stdout); } catch { fail((r.stderr || '').trim().split('\n').pop() || '지수 일봉을 받지 못했다 — 잠시 뒤 다시 돌린다'); }
  fs.mkdirSync(path.dirname(posFile), { recursive: true });
  fs.writeFileSync(posFile, JSON.stringify({ asOf, source: 'Yahoo chart API · 일봉 2년 · 52주 = 252거래일 장중 고저', positions }, null, 1));
}
let WK;
try { WK = session === 'sun' ? deriveMon(C, lang, date, positions) : (await import('./derive-sat.mjs')).deriveSat(C, lang, date, positions); } catch (e) { fail(e.message); }
for (const w of WK.warn || []) console.log(`⚠ ${w}`);

// ── 화면
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const pg = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const pageErr = []; pg.on('pageerror', e => pageErr.push(e.message));
await pg.addInitScript(`window.WK = ${JSON.stringify(WK)};`);
await pg.goto(pathToFileURL(path.join(here, session === 'sun' ? 'mon.html' : 'sat.html')).href);
try { await pg.waitForFunction(() => window.WK_READY === true, null, { timeout: 30000 }); }
catch { await browser.close(); fail(`화면을 그리지 못했다 — ${pageErr.join(' / ') || '30초 안에 준비되지 않음'}`); }
const over = await pg.evaluate(() => window.wkOverflow());
const ids = await pg.evaluate(() => [...document.querySelectorAll('.scene')].map(s => s.id));
const stillsDir = opt('--stills');
if (stillsDir) { fs.mkdirSync(stillsDir, { recursive: true }); for (const id of ids) await pg.locator('#' + id).screenshot({ path: path.join(stillsDir, `${session}_${lang}_${id}.png`) }); }
if (over.length) { await browser.close(); fail(`글이 칸을 넘친다(${over.length}곳) — 내용 파일의 그 글을 줄인 뒤 다시 돌린다\n   · ` + over.slice(0, 12).join('\n   · ')); }
if (ids.length !== 10) { await browser.close(); fail(`장면이 ${ids.length}개 — 10개여야 60초가 된다`); }
if (args.includes('--no-video')) { await browser.close(); console.log(`장면 ${ids.length}개 · 넘침 없음 [${lang} ${session}] (영상은 만들지 않음)`); process.exit(0); }

// ── 영상 변환 도구(ffmpeg): 평일판 animate-day.mjs 와 같은 순서로 찾는다(저장소 설치본 → FFMPEG_PATH → PATH → 임시 폴더에 npm · pip 로 받기)
const works = p => { try { return spawnSync(p, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=30:d=0.2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(os.tmpdir(), 'weekly-ffmpeg-probe.mp4')], { timeout: 30000 }).status === 0; } catch { return false; } };
const sh = cmd => spawnSync(cmd, { shell: true, encoding: 'utf8', timeout: 180000 });
async function findFfmpeg() {
  const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const steps = [
    async () => { try { return (await import('ffmpeg-static')).default; } catch { return null; } },
    async () => process.env.FFMPEG_PATH || null,
    async () => 'ffmpeg',
    async () => { const d = path.join(os.tmpdir(), 'motion-ffmpeg-npm'); sh(`npm install --no-save --no-audit --no-fund --prefix "${d}" ffmpeg-static`); return path.join(d, 'node_modules', 'ffmpeg-static', exe); },
    async () => { const d = path.join(os.tmpdir(), 'motion-ffmpeg-pip'); sh(`python3 -m pip install --quiet --target "${d}" imageio-ffmpeg || python -m pip install --quiet --target "${d}" imageio-ffmpeg`); const b = path.join(d, 'imageio_ffmpeg', 'binaries'); const f = fs.existsSync(b) && fs.readdirSync(b).find(n => /^ffmpeg/.test(n)); if (f && process.platform !== 'win32') fs.chmodSync(path.join(b, f), 0o755); return f ? path.join(b, f) : null; },
  ];
  for (const get of steps) { const p = await get(); if (p && (p === 'ffmpeg' || fs.existsSync(p)) && works(p)) return p; }
  return null;
}
const ffmpeg = await findFfmpeg();
if (!ffmpeg) { await browser.close(); fail('영상 변환 도구(ffmpeg · H.264)를 찾지도 받지도 못했다'); }
const bgm = path.join(root, 'assets', 'audio', 'weekly-reel-bgm.m4a');
if (!fs.existsSync(bgm)) { await browser.close(); fail('배경음악 파일(assets/audio/weekly-reel-bgm.m4a)이 없다 — main 에 그 파일이 있는지 본다'); }

// ── 기록: 장면마다 6초. 움직임은 4.5초에 끝나고(MOTION.END) 그 뒤 1.5초는 움직임 없는 화면 그대로
fs.mkdirSync(outDir, { recursive: true }); fs.rmSync(reel, { force: true });
const ff = spawn(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-i', bgm,
  '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-t', String(ids.length * SEC), '-movflags', '+faststart', reel], { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = new Promise(r => ff.on('close', r));
const write = b => new Promise(r => (ff.stdin.write(b) ? r() : ff.stdin.once('drain', r)));
const shot = () => pg.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 1080, height: 1920 } });
await pg.addScriptTag({ path: path.join(here, 'motion.js') });
if (!(await pg.evaluate(() => !!window.MOTION))) { ff.stdin.end(); await browser.close(); fail(`움직임 코드가 서지 못했다 — ${pageErr.join(' / ') || '까닭 모름'}`); }
const END = await pg.evaluate(() => window.MOTION.END), diff = [];
for (const id of ids) {
  await pg.evaluate(i => window.MOTION.show(i), id);
  const still = await shot();
  for (let k = 0; k < SEC * FPS; k++) {
    const t = k / FPS;
    if (t < END) { await pg.evaluate(([i, tt]) => window.MOTION.render(i, tt), [id, t]); await write(await shot()); }
    else { if (Math.abs(t - END) < .5 / FPS) { await pg.evaluate(([i, tt]) => window.MOTION.render(i, tt), [id, SEC]); const e = await shot(); if (Buffer.compare(e, still)) { diff.push(id); if (stillsDir) fs.writeFileSync(path.join(stillsDir, `${session}_${lang}_${id}_end.png`), e); } } await write(still); }
  }
}
ff.stdin.end(); const code = await ffDone; await browser.close();
// 끝 화면은 정지 화면과 화소가 조금 다르다(12-20 잰 값: 노란 띠 · 점 자리에서 밝기 차 최대 2~28 — 눈에 안 보임). 영상에는 정지 화면이 들어간다. --stills 를 주면 다른 장면의 끝 화면을 남긴다
if (diff.length && stillsDir) console.log(`· 끝 화면이 정지 화면과 화소가 다른 장면: ${diff.join(' ')} → ${stillsDir} 의 *_end.png 로 견줘 본다`);

// ── 확인: 화면 수(1800 = 60초)와 소리(무음이면 -91dB · 이 배경음악은 약 -15dB)
const f = spawnSync(ffmpeg, ['-hide_banner', '-i', reel, '-map', '0:v', '-map', '0:a', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8', timeout: 120000 });
const frames = +((f.stderr || '').match(/frame=\s*(\d+)/g)?.pop()?.match(/\d+/)?.[0] || 0), mean = +((f.stderr || '').match(/mean_volume:\s*(-?[\d.]+)/)?.[1] ?? -999);
if (code !== 0 || frames !== ids.length * SEC * FPS || !(mean > -30)) fail(`끝값 ${code} · ${frames}화면 · 소리 평균 ${mean}dB → 이 명령을 다시 돌린다(릴스가 없으면 발행하지 않는다)`);
console.log(`주간 릴스 reel.mp4 — ${frames}화면 · ${frames / FPS}초 · 배경음악 평균 ${mean}dB · ${(fs.statSync(reel).size / 1048576).toFixed(1)}MB · 기준일 ${asOf} [${lang} ${session}] · ${((Date.now() - t0) / 1000).toFixed(0)}초 걸림`);
