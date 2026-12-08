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
import { spawn } from 'node:child_process';
import fs from 'node:fs';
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

const t0 = Date.now();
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
