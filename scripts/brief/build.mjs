#!/usr/bin/env node
// 평일 브리핑 릴스 한 편(밤하늘 · 클로버볼 새 폼) — 2027-01-01 아침부터 평일 회차는 모두 이 폼이다(2026-12-31 사용자 결정 — 옛 폼으로 대신하지 않고, 실패하면 이 폼으로 다시).
// 사용: node scripts/brief/build.mjs <DATE> <ko|en> <am|pm>        (절차서의 scripts/motion/animate-day.mjs 가 이것을 부른다)
//   → cards/<DATE>/<SESSION>/<LANG>/reel.mp4 · reel.json(표지로 쓸 시각 — 발행 코드가 읽는다) · reel_cover.png
// 1) 끝 화면 10장(깨진 글 · 화면 밖 · 인스타 단추 가림 · 글 겹침 · 빠진 글 · 작은 글자)과 글 떨림을 잰다. 걸리면 끝값 3 — 찍힌 글을 JSON 에서 고치고 다시 돌린다.
//    두 번 고쳐도 남으면 BRIEF_LAYOUT=warn 을 붙여 그대로 만든다(회차가 비지 않게). 깨진 글(undefined 등)은 이것으로도 넘어가지 않는다.
// 2) 영상을 만든다. 실패하면 처음부터 다시 — 3번까지. 모두 실패하면 끝값 1.
import { spawn, spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const [date, lang, session] = process.argv.slice(2);
if (!/^\d{4}-\d\d-\d\d$/.test(date || '') || !['ko', 'en'].includes(lang) || !['am', 'pm'].includes(session)) { console.error('사용: node scripts/brief/build.mjs <DATE> <ko|en> <am|pm>'); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), ses = `${date}-${session}`, FF = process.env.FFMPEG_PATH || 'ffmpeg', warn = process.env.BRIEF_LAYOUT === 'warn';
const dir = path.join(root, 'cards', date, session, lang), F = n => path.join(dir, n), tmp = F('new-form.mp4'), tmpCover = F('new-form_cover.png'), t0 = Date.now(), sec = () => Math.round((Date.now() - t0) / 1000);
const clean = () => [tmp, tmpCover].forEach(f => fs.rmSync(f, { force: true })), wait = ms => new Promise(r => setTimeout(r, ms));
const run = (file, args, min) => new Promise(res => { const p = spawn(process.execPath, [path.join(here, 'lib', file), ...args], { cwd: root, env: process.env }); let out = '';
  const kill = setTimeout(() => { out += `\n${min}분 시한 넘김`; p.kill('SIGKILL'); }, min * 60000); for (const s of [p.stdout, p.stderr]) s.on('data', d => { out += d; if (file === 'render.mjs') process.stdout.write(d); });
  p.on('close', code => { clearTimeout(kill); res({ code, out: out.trim() }); }); p.on('error', e => { clearTimeout(kill); res({ code: -1, out: String(e) }); }); });
fs.mkdirSync(dir, { recursive: true }); clean(); for (const n of ['reel.mp4', 'reel.json', 'reel_cover.png']) fs.rmSync(F(n), { force: true });
const left = []; for (const [name, file] of [['화면 점검', 'check.mjs'], ['글 떨림', 'shake.mjs']]) { let r; for (let k = 1; k <= 3; k++) { r = await run(file, [`${ses}:${lang}`], 6); if (r.code === 0 || /^══.*\n/m.test(r.out) && !/화면이 만들어지지 않음/.test(r.out)) break; console.log(`· ${name} ${k}번째 시도가 끝까지 못 돎 → 다시 (${r.out.split('\n').pop().slice(0, 200)})`); await wait(3000); }
  console.log(`· ${name} ${r.code === 0 ? '이상 없음' : '걸림'} · ${sec()}초`); if (r.code === 0) continue; console.log(r.out.slice(0, 2500));
  if (!warn || /깨진 글|화면이 만들어지지 않음/.test(r.out)) { console.log(`❌ 릴스 못 만듦 [${lang} ${session}] — ${name}에서 걸림. 위에 찍힌 글을 JSON 에서 고치고(길면 줄이고) 같은 명령을 다시 돌린다`); process.exit(3); } left.push(name); }
let why = ''; for (let k = 1; k <= 3; k++) { clean(); const r = await run('render.mjs', [ses, lang, tmp], 25); why = r.code ? r.out.split('\n').pop() : '';
  if (!why) { const f = spawnSync(FF, ['-hide_banner', '-i', tmp, '-map', '0:v', '-map', '0:a', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8', timeout: 180000 }).stderr || '';      // 만든 파일에서 화면 수와 소리를 다시 잰다(무음 -91dB · 이 음악 약 -17dB)
    const frames = +(f.match(/frame=\s*(\d+)/g)?.pop().match(/\d+/)[0] || 0), mean = +(f.match(/mean_volume:\s*(-?[\d.]+)/)?.[1] ?? -999), mb = fs.statSync(tmp).size / 1048576;
    if (frames === 1800 && mean > -30 && mb > 3 && mb < 95) { fs.renameSync(tmp, F('reel.mp4')); fs.renameSync(tmpCover, F('reel_cover.png')); fs.writeFileSync(F('reel.json'), JSON.stringify({ form: '2027', thumb_offset: 0 }) + '\n');
      console.log(`릴스 reel.mp4 — 1800화면 · 60초 · 배경음악 평균 ${mean}dB · ${mb.toFixed(1)}MB · ${sec()}초${left.length ? ` · ⚠ 남은 것: ${left.join(' · ')}` : ''}`); process.exit(0); }
    why = `영상이 이상함 — ${frames}화면 · 소리 ${mean}dB · ${mb.toFixed(1)}MB`; }
  console.log(`· 릴스 ${k}번째 시도 실패${k < 3 ? ' → 처음부터 다시' : ''} (${why})`); if (k < 3) await wait(5000); }
clean(); console.log(`❌ 릴스 못 만듦 [${lang} ${session}] — 3번 모두 실패 (${why}) → 같은 명령을 다시 돌린다`); process.exit(1);
