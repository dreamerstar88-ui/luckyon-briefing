// 대상 주의 5분봉을 야후에서 받아 {d,o,h,l,c} 배열로 저장한다.
// d 는 미 동부 시각 "YYYY-MM-DD HH:MM". verify-shorts.mjs 와 같은 규칙이다.
//
//   node scripts/weekly-shorts/render/fetch-week.mjs \
//        --symbol=NQZ26.CME --from=2026-09-21 --to=2026-09-25 --out=data/weekly-shorts/2026-09-21.5m.json
//
// 심볼은 그 주의 실제 월물이다. 연속 심볼 NQ=F 는 쓰지 않는다(지침서 2장).
// 서머타임은 스스로 맞춘다(아래 etStr). 예전의 --etoffset 은 없앴다.
// 야후가 통째로 빠뜨린 구간(휴장 · 조기 마감 주): --fill="2026-12-24 00:00~2026-12-24 09:25" 이면 그 구간의 빈 봉만 CNBC 로 채운다.
// make-episode.mjs --fetch 는 매니페스트 window.gap_fill 을 읽어 이 값을 넘긴다(12회차 대표 결정 «채워야지 cnbc로 채워줘»).
// 2년치 1시간봉: --interval=1h --range=2y --symbol=NQ=F --out=data/weekly-shorts/us1h_nqf.json
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.join('=') || true];
}));

const SYMBOL = args.symbol || 'NQZ26.CME';
const FROM = args.from, TO = args.to;
const INTERVAL = args.interval || '5m';
const RANGE = args.range || '1mo';
// 미 동부 시각 문자열 «YYYY-MM-DD HH:MM». 서머타임(3월 둘째 일요일 ~ 11월 첫 일요일)을 스스로 따른다.
// 예전에는 −4시간을 고정으로 더해 겨울(EST) 봉이 전부 한 시간 늦게 적혔다. 2년치 1시간봉으로
// 과거 분포를 세다가 겨울 주를 금요일 15:00 에서 잘랐다(2026-09-26 검증에서 발견).
const ET_FMT = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const etStr = (sec) => ET_FMT.format(new Date(sec * 1000)).replace(',', '').slice(0, 16);
if (!FROM || !TO) { console.error('--from=YYYY-MM-DD --to=YYYY-MM-DD 가 필요하다'); process.exit(1); }

const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(SYMBOL)}`
          + `?interval=${INTERVAL}&range=${RANGE}`;

const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
if (!res.ok) { console.error(`야후 응답 ${res.status}. 프록시 환경이면 NODE_USE_ENV_PROXY=1 을 켠다.`); process.exit(1); }
const j = await res.json();
const r = j?.chart?.result?.[0];
if (!r) { console.error('야후가 자료를 주지 않았다:', JSON.stringify(j).slice(0, 300)); process.exit(1); }

const q = r.indicators.quote[0];
const all = [];
r.timestamp.forEach((t, i) => {
  if (q.close[i] == null) return;
  all.push({
    d: etStr(t),
    o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i],
  });
});

if (args.fill) {
  const [a, b] = args.fill.split('~'), ts = (d) => d.replace(/[- :]/g, '') + '00';
  const end = new Date(Date.parse(b.replace(' ', 'T') + ':00Z') + 3e5).toISOString().slice(0, 16).replace('T', ' ');
  const cr = await fetch(`https://ts-api.cnbc.com/harmony/app/bars/@ND.1/5M/${ts(a)}/${ts(end)}/unadjusted/EST5EDT.json`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const have = new Set(all.map((x) => x.d));
  const add = ((await cr.json())?.barData?.priceBars || []).map((x) => ({ d: x.tradeTime.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d).*$/, '$1-$2-$3 $4:$5'), o: +x.open, h: +x.high, l: +x.low, c: +x.close, src: 'cnbc' }))
    .filter((x) => a <= x.d && x.d <= b && !have.has(x.d));
  if (!add.length) { console.error(`CNBC 로 채울 봉이 없다(${args.fill})`); process.exit(1); }
  all.push(...add); all.sort((x, y) => (x.d < y.d ? -1 : 1));
  console.log(`CNBC 로 채운 봉 ${add.length}개 (${add[0].d} ~ ${add.at(-1).d})`);
}

// 4회차부터 창은 월요일 프리장(미 동부 04:00)부터다 — 대표 지시 «주가 변화 프리장부터».
const lo = `${FROM} 04:00`, hi = `${TO} 16:00`;
const bars = all.filter(x => lo <= x.d && x.d <= hi);
if (!bars.length) { console.error(`대상 주(${lo} ~ ${hi})에 봉이 없다. 야후 5분봉은 약 1개월치만 준다.`); process.exit(1); }

const OUT = args.out || `data/weekly-shorts/${FROM}.5m.json`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(all));

const wk = (bars.at(-1).c / bars[0].o - 1) * 100;
console.log(`심볼 ${r.meta.symbol} · 받은 봉 ${all.length}개 (전체 1개월)`);
console.log(`대상 주 ${lo} ~ ${hi} · 봉 ${bars.length}개 · 주간 ${wk >= 0 ? '+' : ''}${wk.toFixed(3)}%`);
console.log(`저장: ${OUT}`);
if (INTERVAL === '5m' && (bars.length < 1180 || bars.length > 1260)) {
  console.log(`⚠ 봉 개수가 평소(프리장부터 약 1,245~1,249개)와 다르다. 휴장일이 낀 주인지 확인한다.`);
}
