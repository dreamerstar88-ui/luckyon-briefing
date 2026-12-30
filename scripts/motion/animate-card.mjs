#!/usr/bin/env node
// 카드 HTML 한 장을 움직이는 카드(모션그래픽)로 찍어 mp4 파일로 내보낸다 — 시안(2026-12-06).
// 카드 HTML 은 `KEEP_CARD_HTML=1 node scripts/render-cards-day.mjs <DATE> <lang> <SESSION>` 이 cards/.tmp/ 에 남긴다.
//
// 사용: node scripts/motion/animate-card.mjs <card.html> <out.mp4> [--dur 6] [--fps 30] [--stills 0.5,2,6]
// 마지막 화면은 게시 카드(움직임 없는 화면)와 같아야 한다 — 다르면 종료 코드 1.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const [html, outMp4] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!html || !outMp4) { console.error('사용: node scripts/motion/animate-card.mjs <card.html> <out.mp4> [--dur 6] [--fps 30] [--stills 0.5,2,6]'); process.exit(2); }
let DUR = +opt('--dur', 6); const FPS = +opt('--fps', 30);
const stills = (opt('--stills', '') || '').split(',').filter(Boolean).map(Number);
// ffmpeg: ffmpeg-static 이 있으면 그것, 없으면(클라우드에서 npm install 이 막힌 경우) FFMPEG_PATH 나 PATH 의 ffmpeg(2026-12-09)
let ffmpeg = null;
try { ffmpeg = (await import('ffmpeg-static')).default; } catch {}
if (!ffmpeg || !fs.existsSync(ffmpeg)) ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
const runtime = path.join(path.dirname(fileURLToPath(import.meta.url)), 'runtime.js');

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const pg = await browser.newPage({ viewport: { width: 1080, height: +(process.env.CARD_H || 1350) }, deviceScaleFactor: 1 });
await pg.goto('file://' + path.resolve(html).replace(/\\/g, '/'), { waitUntil: 'networkidle' });
await pg.evaluate(() => document.fonts.ready);
const still = await pg.screenshot({ type: 'png' });                 // 게시 카드와 같은 화면
// 꺾은선 머리 이름표에 쓸 종가: MOTION_CONTENT=<회차 content json> 이면 chart_series_values 를 넘긴다(2026-12-07)
if (process.env.MOTION_CONTENT) { const C = JSON.parse(fs.readFileSync(process.env.MOTION_CONTENT, 'utf8')); await pg.evaluate(v => { window.MOTION_SERIES = v; }, C.chart_series_values || null);
  // 다음 브리핑 자리(2026-12-20 — 휴장으로 다음 회차를 건너뛰는 날도 맞게): 10장 시계 · 9장 노란 점이 쓴다. 파일 이름 content/<DATE>-<SESSION>.json
  const m = path.basename(process.env.MOTION_CONTENT).match(/^(\d{4}-\d{2}-\d{2})-(am|pm)\.json$/);
  if (m) { const { nextBrief } = await import('../skip-session.mjs'); const n = nextBrief(m[1], m[2]); if (n) await pg.evaluate(v => { window.MOTION_NEXT = v; }, { fromHour: n.fromHour, minutes: n.minutes }); } }
await pg.addScriptTag({ path: path.join(path.dirname(runtime), 'layout-watch.js') });   // 글 떨림 검사 — 원래 카드의 글자리를 적어 두려고 runtime 보다 먼저(2026-12-30)
await pg.addScriptTag({ path: runtime });
const end0 = await pg.evaluate(() => window.MOTION_END);
// --end N: 움직임이 N초보다 일찍 끝나면 시간표 전체를 같은 비율로 늘려 N초에 끝나게 한다(--fit 이 없으면 늦게 끝나는 장은 그대로).
// 12-08 사용자 「5초 이하는 5초로 맞추고 7장은 그대로 둬」
const TARGET = opt('--end', null) == null ? null : +opt('--end', null);
// --fit: 늦게 끝나는 장도 같은 비율로 줄여 정확히 TARGET 에 끝낸다(12-13 사용자 「움직임 시간 비율은 똑같이 하되 모든 장 움직임 끝을 4.5초로 통일」)
const K = TARGET && (args.includes('--fit') || end0 < TARGET) ? end0 / TARGET : 1, end = end0 / K;
const HOLD = +opt('--hold', 1);   // 끝에 멈춰 있을 최소 시간(초). 기본 1초는 제가 정한 값(사용자 확인 없음). 12-08 7장 「움직임이 5.5초에 끝나도록」은 --hold 0.5
// --auto-dur: 그날 자료가 길어 움직임이 늦게 끝나면 멈춤 시간을 지키도록 영상을 늘린다(최대 8초) — 매일 루틴용(2026-12-09)
if (args.includes('--auto-dur') && end > DUR - HOLD + 1e-6 && end + HOLD <= 8) DUR = Math.ceil((end + HOLD) * FPS) / FPS;
if (end > DUR - HOLD + 1e-6) { console.error(`움직임이 ${end.toFixed(2)}초에 끝나 ${DUR}초 안에서 ${HOLD}초도 멈춰 있지 못한다 — --dur 를 늘리거나 --hold 를 줄인다`); process.exit(1); }

fs.mkdirSync(path.dirname(path.resolve(outMp4)), { recursive: true });
// 소리 없는 오디오 트랙(AAC 48kHz)을 넣는다(2026-12-09): 인스타가 받는 것을 확인한 영상(raw 주소 · 영상 10장 캐러셀 FINISHED)은 모두 소리 트랙이 있었고,
// 무음(트랙 없음) 영상은 확인할 공개 파일이 없었다. 화면은 그대로, 들리는 소리는 없다
const ff = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v', '-map', '1:a',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', '-c:a', 'aac', '-b:a', '32k', '-shortest', '-movflags', '+faststart', outMp4], { stdio: ['pipe', 'inherit', 'inherit'] });
const write = b => new Promise(r => (ff.stdin.write(b) ? r() : ff.stdin.once('drain', r)));
const n = Math.round(DUR * FPS), t0 = Date.now();
let last, endShot = null;
// --keep-end: 움직임이 끝난 뒤 게시 카드 그림 대신 끝 장면(render(끝))을 그대로 둔다 — 9장 가안처럼 끝 장면이 게시 카드와 다른 판(12-08)
const KEEP = args.includes('--keep-end');
for (let i = 0; i <= n - 1; i++) {
  const t = i / FPS;
  // 움직임이 끝난 뒤는 게시 카드 그림 그대로(12-08 — 저녁 1장 지구본 아이콘을 다시 그리면 화소 11개가 밝기 최대 29 달라졌다)
  if (t >= end) { if (!KEEP) last = still; else { if (!endShot) { await pg.evaluate(tt => window.render(tt), end0); endShot = await pg.screenshot({ type: 'png' }); } last = endShot; } }
  else { await pg.evaluate(([tt, s]) => { window.render(tt); window.LAYOUT_STEP(s); }, [t * K, t]); last = await pg.screenshot({ type: 'png' }); }
  await write(last);
  for (const s of stills) if (Math.abs(s - t) < 0.5 / FPS) fs.writeFileSync(outMp4.replace(/\.mp4$/, `_${s.toFixed(1)}s.png`), last);
}
ff.stdin.end();
await new Promise((r, j) => ff.on('close', c => (c ? j(new Error('ffmpeg ' + c)) : r())));
await pg.evaluate(tt => { window.render(tt); window.LAYOUT_STEP(tt); }, DUR);
const shaky = await pg.evaluate(() => window.LAYOUT_BAD());
const fin = await pg.screenshot({ type: 'png' });
await browser.close();
const same = Buffer.compare(fin, still) === 0;
if (!same) { fs.writeFileSync(outMp4.replace(/\.mp4$/, '_final.png'), fin); fs.writeFileSync(outMp4.replace(/\.mp4$/, '_card.png'), still); }
console.log(`${path.basename(outMp4)} — ${n}화면 · ${DUR}초 · 움직임 끝 ${end.toFixed(2)}초${K !== 1 ? `(원래 ${end0.toFixed(2)}초 → ×${(1 / K).toFixed(3)} ${K < 1 ? '늘림' : '줄임'})` : ''} ·${((Date.now() - t0) / 1000).toFixed(1)}초 걸림 · 마지막 화면 = 게시 카드: ${same ? '같음' : '다름'}`);
if (shaky.length) console.log(`글 떨림 ${shaky.length}곳 — ${shaky.slice(0, 3).join(' · ')}`);   // animate-day 는 마지막 줄을 보여 준다
process.exitCode = !shaky.length && (same || KEEP) ? 0 : 1;   // --keep-end 는 끝 장면이 게시 카드와 다른 것이 정상
