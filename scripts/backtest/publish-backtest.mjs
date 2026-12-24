// publish-backtest.mjs
// GitHub Pages 에 올라간 백테스트 릴스 mp4 를 Instagram 릴스로 발행한다.
// scripts/reels/publish-reel.mjs 와 같은 Graph API 경로를 쓰되 두 가지가 다르다.
//   · 경로를 fileURLToPath 로 푼다 (윈도우에서 /C:/... + %20 로 깨지는 문제 회피)
//   · 발행 직전에 캡션 안전장치를 한 번 더 확인한다 (되돌릴 수 없는 작업이므로)
//
// 사용법 (저장소 루트에서):
//   node --env-file="C:/Users/PSJ_1/.secrets/luckyon-ig.env" \
//     scripts/backtest/publish-backtest.mjs <STAMP> [ko|en] [--dry-run] [--ai]
//
// --ai: 인스타 「AI 콘텐츠」 표시를 켜고 올린다(is_ai_generated). 만든 목소리나 사실적인 그림이 들어간 영상에만 준다(배경음악만이면 안 준다 — 2026-12-24 사용자 결정).
//   메타 투명성 센터(2026-12-02 갱신): 표시가 필요한데 없으면 추천에서 빠질 수 있다. 올린 뒤에는 API 로 못 켠다.
//
// --env-file 을 쓰는 이유: 값이 셸 히스토리에 남지 않는다. Node 20.6+ 필요.
//
// 필요한 환경변수: IG_ACCESS_TOKEN, IG_USER_ID, PAGES_BASE_URL
//   (선택) GRAPH_VERSION, SKIP_PAGES_WAIT=1  ← 로컬 윈도우에서는 주지 말 것

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const argv = process.argv.slice(2)
const DRY = argv.includes('--dry-run')
const AI = argv.includes('--ai')
const positional = argv.filter((a) => !a.startsWith('--'))
const stamp = positional[0]
const lang = positional[1] || 'ko'

if (!stamp) {
  console.error('사용법: node scripts/backtest/publish-backtest.mjs <STAMP> [ko|en] [--dry-run]')
  process.exit(1)
}

// 윈도우 안전: new URL(...).pathname 은 /C:/... 와 %20 으로 깨진다
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

function required(k) {
  const v = process.env[k]
  if (!v) {
    console.error(`환경변수 ${k} 가 없습니다. --env-file 로 주입했는지 확인하세요.`)
    process.exit(1)
  }
  return v
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const TOKEN = DRY ? 'dry' : required('IG_ACCESS_TOKEN')
const IG_USER = DRY ? 'dry' : required('IG_USER_ID')
const PAGES = required('PAGES_BASE_URL').replace(/\/$/, '')
const VER = process.env.GRAPH_VERSION || 'v21.0'
const BASE = `https://graph.instagram.com/${VER}`

const relDir = `cards/backtest/${stamp}/${lang}`
const absDir = path.join(root, ...relDir.split('/'))

// 파일 이름에 티커가 붙는다 (reel_qqq_qld_tqqq.mp4). 예전 이름(reel.mp4)도 받아준다.
function pick(prefix, ext, legacy) {
  if (!fs.existsSync(absDir)) return path.join(absDir, legacy)
  const hit = fs
    .readdirSync(absDir)
    .filter((f) => f.startsWith(prefix) && f.endsWith(ext))
    .sort()
  return path.join(absDir, hit[0] ?? legacy)
}

const localMp4 = pick('reel', '.mp4', 'reel.mp4')
const localCover = pick('cover', '.png', 'cover.png')
const captionFile = path.join(absDir, 'caption.txt')

for (const [label, p] of [
  ['영상', localMp4],
  ['커버', localCover],
  ['캡션', captionFile],
]) {
  if (!fs.existsSync(p)) {
    console.error(`${label}이 없습니다: ${path.relative(root, p)}`)
    console.error('먼저 render-backtest-reel.mjs 와 write-caption.mjs 를 실행하세요.')
    process.exit(1)
  }
}

let caption = fs.readFileSync(captionFile, 'utf8').trim()

// ─── 인스타 캡션 2,200자 맞추기 ─────────────────────────────────────
// 인스타 캡션 상한은 2,200자다. 넘으면 인스타가 뒤를 잘라 끝에 둔 해시태그가 통째로 빠진다
// (2026-12-08 EP.41 마이크론: 2,745자가 2,199자로 잘려 해시태그 0개). 멈추지 않고 줄여서 올린다(사용자 지시).
// 줄이는 법: 빈 줄로 나뉜 문단을 캡션 끝에서부터 하나씩 뺀다 — 한·영 캡션이면 영어 본문부터 빠진다.
// 빼지 않는 문단: 첫 문단 · 구분선(- - -)과 그 바로 다음 문단 · 해시태그가 든 문단 · 면책 · 고지 문단.
// 그래도 넘으면(남은 것이 전부 빼지 않는 문단) null — 그때만 멈춘다.
// 이 함수는 publish-backtest.mjs · reels/publish-reel.mjs · publish-carousel.mjs 세 곳에 똑같이 들어 있다.
// 따로 파일로 빼지 않은 까닭: 주간 복기 발행(publish-episode.mjs)이 publish-reel.mjs 한 파일만 복사해 돌린다.
function fitCaption(text, max = 2200) {
  if (text.length <= max) return { text, dropped: [] }
  const ps = text.split(/\r?\n[ \t]*\r?\n/)
  const isSep = (p) => /^[\s\-–—=_·.*~]+$/.test(p)
  const keep = ps.map((p, i) => i === 0 || isSep(p) || isSep(ps[i - 1] ?? 'x') || /(^|\s)#[^\s#]+/.test(p) ||
    /(투자 권유|보장하지 않|not (investment|financial) advice|does not guarantee|not a guarantee)/i.test(p))
  const alive = ps.map(() => true), dropped = []
  const now = () => ps.filter((_, i) => alive[i]).join('\n\n')
  for (let i = ps.length - 1; i >= 0 && now().length > max; i--) if (!keep[i]) { alive[i] = false; dropped.unshift(ps[i]) }
  const out = now()
  return out.length <= max ? { text: out, dropped } : null
}

const captionBefore = caption.length
const fit = fitCaption(caption)
if (!fit) {
  console.error(`❌ 캡션이 ${captionBefore}자입니다. 첫 문단 · 해시태그 · 면책 문단만 남겨도 2,200자를 넘어 줄일 수 없습니다. 캡션을 고쳐 주세요.`)
  process.exit(1)
}
caption = fit.text
if (fit.dropped.length) {
  console.log(`· 캡션 ${captionBefore}자 → ${caption.length}자로 줄여 올립니다 (인스타 상한 2,200자). 뺀 문단 ${fit.dropped.length}개:`)
  for (const d of fit.dropped) { const t = d.replace(/\s+/g, ' '); console.log(`    - ${t.length > 70 ? t.slice(0, 70) + '…' : t}`) }
}

// ─── 발행 직전 안전장치 ──────────────────────────────────────────
// lint-caption.mjs 를 이미 돌렸더라도, 발행은 되돌릴 수 없으므로 최소한만 다시 본다.
const GUARDS = [
  { re: /(투자 권유가 아닙니다|Not investment advice)/i, msg: '면책 문구가 없습니다' },
  { re: /(보장하지 않습니다|does not guarantee)/i, msg: '과거성과 고지가 없습니다' },
]
const BANNED = [
  { re: /매수\s*(하세요|추천|하시길|권장)/, msg: '매수 권유 표현' },
  { re: /지금\s*(사|매수|들어가)/, msg: '타이밍 권유' },
  { re: /(무조건|반드시)\s*(오|올라|상승|수익)/, msg: '수익 단정' },
  { re: /(보장|확정)(합니다|됩니다|드립니다)/, msg: '수익 보장 표현' },
]
const problems = []
for (const g of GUARDS) if (!g.re.test(caption)) problems.push(g.msg)
for (const b of BANNED) {
  const m = caption.match(b.re)
  if (m) problems.push(`${b.msg}: "${m[0]}"`)
}
const tagCount = (caption.match(/#[^\s#]+/g) ?? []).length
// 인스타그램 게시물당 해시태그 상한은 **30개**다.
// 여기 5 로 적혀 있었는데 틀린 값이다 — backtest-reels/scripts/write-caption.mjs 는
// 2026-08-31 에 이미 바로잡고 20개를 쓰고 있었다. 그런데 EP.07~EP.10 을 인스타에
// 안 올려서 이 불일치가 오늘(2026-09-02 EP.11)까지 안 드러났다.
if (tagCount > 30) problems.push(`해시태그 ${tagCount}개 (인스타그램 상한 30개)`)

if (problems.length) {
  console.error('\n캡션 안전장치에 걸렸습니다. 발행을 중단합니다.')
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}

const videoUrl = `${PAGES}/${relDir}/${path.basename(localMp4)}`
const coverUrl = `${PAGES}/${relDir}/${path.basename(localCover)}`

async function api(pathPart, params) {
  const res = await fetch(new URL(`${BASE}/${pathPart}`), {
    method: 'POST',
    body: new URLSearchParams({ ...params, access_token: TOKEN }),
  })
  const json = await res.json()
  if (!res.ok || json.error) {
    throw new Error(`API 오류 (${pathPart}): ${JSON.stringify(json.error || json)}`)
  }
  return json
}

async function getStatus(id) {
  const res = await fetch(`${BASE}/${id}?fields=status_code,status&access_token=${TOKEN}`)
  const j = await res.json()
  return { code: j.status_code, detail: j.status }
}

// 영상은 서버 인코딩 때문에 오래 걸린다 (최대 5분)
async function waitFinished(id, maxTries = 60) {
  for (let i = 0; i < maxTries; i++) {
    const { code, detail } = await getStatus(id)
    if (code === 'FINISHED') return
    if (code === 'ERROR' || code === 'EXPIRED') {
      throw new Error(`컨테이너 상태 ${code}${detail ? ` — ${detail}` : ''}`)
    }
    if (i % 5 === 0) process.stdout.write(`  인코딩 대기… ${i * 5}s\r`)
    await sleep(5000)
  }
  throw new Error('영상 컨테이너가 시간 내 FINISHED 되지 않음')
}

async function waitForPages() {
  if (process.env.SKIP_PAGES_WAIT === '1') {
    console.log('· SKIP_PAGES_WAIT=1 → Pages 반영 확인 생략 (로컬에서는 권장하지 않음)')
    return
  }
  console.log('· GitHub Pages 반영 대기…')
  for (const u of [videoUrl, coverUrl]) {
    let ok = false
    for (let i = 0; i < 40; i++) {
      try {
        if ((await fetch(u, { method: 'HEAD' })).ok) {
          ok = true
          break
        }
      } catch {}
      await sleep(6000)
    }
    if (!ok) throw new Error(`아직 공개되지 않음: ${u}`)
  }
  console.log('· 공개 확인됨')
}

async function main() {
  const sizeMb = (fs.statSync(localMp4).size / 1048576).toFixed(2)
  console.log(`\n▶ 백테스트 릴스 발행 [${lang.toUpperCase()}] ${stamp} (${sizeMb} MB)`)
  console.log(`  video: ${videoUrl}`)
  console.log(`  cover: ${coverUrl}`)
  console.log(`  캡션 ${caption.length}자 · 해시태그 ${tagCount}개 · AI 표시 ${AI ? '켬' : '끔(--ai 를 주면 켠다)'}`)
  console.log(`\n${caption.split('\n').map((l) => '    ' + l).join('\n')}`)

  if (DRY) {
    console.log('\n· --dry-run: 실제 발행은 하지 않습니다.')
    return
  }

  await waitForPages()

  const c = await api(`${IG_USER}/media`, {
    media_type: 'REELS',
    video_url: videoUrl,
    cover_url: coverUrl,
    caption,
    share_to_feed: 'true',
    ...(AI ? { is_ai_generated: 'true' } : {}),
  })
  console.log(`· 컨테이너 생성: ${c.id}`)

  await waitFinished(c.id)
  console.log('\n· 인코딩 완료')

  const pub = await api(`${IG_USER}/media_publish`, { creation_id: c.id })
  console.log(`\n발행 완료. media id = ${pub.id}`)
}

main().catch((e) => {
  console.error(`\n발행 실패: ${e.message}`)
  process.exit(1)
})
