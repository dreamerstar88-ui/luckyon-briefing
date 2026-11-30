// 네이버 클립 «게시물» 수동 업로드용 모바일 다운로드 페이지 생성 (한국어 카드만)
// 사용: node scripts/naver/make-clip-page.mjs <DATE> <SESSION>
//  → naver/<DATE>-<SESSION>-ko.html  (claude/live 에 카드와 함께 올리면 Pages 에서 열린다)
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
const [date, session] = process.argv.slice(2);
if (!date || !session) { console.error('usage: make-clip-page.mjs <DATE> <SESSION>'); process.exit(1); }
const p = `content/${date}-${session}.json`;
const raw = existsSync(p) ? readFileSync(p, 'utf8') : execSync(`git show origin/claude/live:${p}`, { maxBuffer: 1e8 }).toString();
const c = JSON.parse(raw);
const esc = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const caption = c.caption_ko || '';
const imgs = Array.from({ length: 10 }, (_, i) => `../cards/${date}/${session}/ko/card${i + 1}.png`);
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>luckyon ${esc(date)} ${esc(session)} 클립용 카드</title>
<style>body{margin:0;background:#111;color:#eee;font:16px/1.5 -apple-system,sans-serif}main{max-width:640px;margin:0 auto;padding:16px}
h1{font-size:18px}.card{margin:20px 0}.card img{width:100%;display:block;border-radius:8px}
.card a,button{display:block;margin-top:8px;padding:12px;text-align:center;background:#f5b400;color:#111;font-weight:700;border:0;border-radius:8px;text-decoration:none;width:100%;font-size:16px}
textarea{width:100%;height:220px;background:#222;color:#eee;border:1px solid #444;border-radius:8px;padding:8px;box-sizing:border-box}</style></head><body><main>
<h1>${esc(c.dateLabel_ko || date)} · 네이버 클립 게시물용</h1>
<p>사진마다 «이 사진 저장»을 누르거나 사진을 길게 눌러 저장하세요. 클립 크리에이터 앱 → 게시물 탭에서 1번부터 순서대로 고르면 됩니다.</p>
<textarea id="cap" readonly>${esc(caption)}</textarea><button onclick="navigator.clipboard.writeText(document.getElementById('cap').value).then(()=>this.textContent='복사됨 ✓')">본문 복사</button>
${imgs.map((u, i) => `<div class="card"><img src="${u}" alt="${i + 1}번 카드" loading="lazy"><a href="${u}" download="luckyon-${date}-${session}-${String(i + 1).padStart(2, '0')}.png">${i + 1}번 사진 저장</a></div>`).join('\n')}
</main></body></html>`;
mkdirSync('naver', { recursive: true });
const out = `naver/${date}-${session}-ko.html`;
writeFileSync(out, html);
console.log(out, 'caption chars', caption.length);
