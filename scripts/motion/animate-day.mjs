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

// 장마다 뽑는 설정 — 12-08 확정판과 같다.
//   --end 5: 움직임이 5초보다 일찍 끝나면 시간표를 같은 비율로 늘려 5초에 끝낸다(사용자 「5초 이하는 5초로 맞추고」)
//   7장 --hold 0.5: 움직임이 5.5초에 끝난다(사용자 「움직임이 5.5초에 끝나도록」)
//   1 · 9 · 10장 --keep-end: 끝 장면(1장 시계 · 범위, 9장 시간 띠, 10장 시계)을 남긴다 — 마지막 화면이 게시 카드와 다르다
//   --auto-dur: 그날 자료가 길어 늦게 끝나면 영상을 최대 8초까지 늘린다(확정판에는 없던 것 — 매일 자료가 달라서 넣음)
const opts = n => ['--end', '5', '--auto-dur', ...(n === 7 ? ['--hold', '0.5'] : []), ...([1, 9, 10].includes(n) ? ['--keep-end'] : [])];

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
if (!ffPath) { console.log('움직이는 카드 0/10 — 영상 변환 도구(ffmpeg · H.264)를 찾지도 받지도 못함(PNG 로 발행)'); process.exit(0); }
process.env.FFMPEG_PATH = ffPath;
console.log(`· 영상 변환 도구: ${ffFrom} — ${ffPath}`);
const r = await run(process.execPath, [path.join(root, 'scripts', 'render-cards-day.mjs'), date, lang, session], { KEEP_CARD_HTML: '1', CARD_TMP: tmp });
if (r.code !== 0) { console.log(r.out.split('\n').slice(-5).join('\n')); console.log('움직이는 카드 0/10 — 카드 HTML 을 못 만듦(PNG 로 발행)'); process.exit(0); }

const cards = (only || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
let ok = 0;
const one = async n => {
  const html = path.join(root, 'cards', tmp, `card${n}.html`), out = path.join(outDir, `card${n}.mp4`);
  fs.rmSync(out, { force: true });
  if (!fs.existsSync(html)) { console.log(`· ${n}장: 카드 HTML 없음 → PNG`); return; }
  const a = await run(process.execPath, [path.join(here, 'animate-card.mjs'), html, out, ...opts(n)], { MOTION_CONTENT: contentFile });
  const last = a.out.split('\n').filter(Boolean).pop() || '';
  if (a.code === 0 && fs.existsSync(out) && fs.statSync(out).size > 10000) { ok++; console.log(`· ${n}장: ${last}`); }
  else { fs.rmSync(out, { force: true }); console.log(`· ${n}장: 실패 → PNG (${last.slice(0, 200)})`); }
};
// 두 장씩 함께(크롬 둘) — 한 장 6~10초
for (let k = 0; k < cards.length; k += 2) await Promise.all(cards.slice(k, k + 2).map(one));
fs.rmSync(path.join(root, 'cards', tmp), { recursive: true, force: true });
console.log(`움직이는 카드 ${ok}/${cards.length} [${lang} ${session}] · ${((Date.now() - t0) / 1000).toFixed(0)}초`);
