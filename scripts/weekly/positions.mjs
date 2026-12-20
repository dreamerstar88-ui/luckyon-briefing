// 주간 영상의 「지금 어디쯤」 눈금자에 쓰는 값: 기준일 종가 · 52주(252거래일) 장중 고저 · 20일선 · 200일선 · 주간 등락률.
// 받는 곳은 Yahoo chart API(2년 일봉) — fetch-sat-indexes.mjs 와 같은 주소 · 같은 짧은 UA · 같은 재시도(첫 요청은 429 가 흔하다).
// 사용: node scripts/weekly/positions.mjs <기준일 YYYY-MM-DD> [--all] [--json]   (--all = 지수 5 + ETF 4 + 기업 6 — 토요일 편)
// build-reel.mjs 는 이 파일을 NODE_USE_ENV_PROXY=1 을 준 별도 프로세스로 돌린다 — 클라우드 루틴에서는 그 설정이 있어야 노드의 fetch 가 Yahoo 까지 나간다(ROUTINE_COMMON.md)
const YF = 'https://query1.finance.yahoo.com/v8/finance/chart';
const UA = process.env.YF_UA || 'Mozilla/5.0';

export const SYMBOLS = {
  idx: [
    { t: '^IXIC', name_ko: '나스닥', name_en: 'Nasdaq' }, { t: '^GSPC', name_ko: 'S&P 500', name_en: 'S&P 500' }, { t: '^DJI', name_ko: '다우', name_en: 'Dow' },
    { t: '^KS11', name_ko: '코스피', name_en: 'KOSPI' }, { t: '^KQ11', name_ko: '코스닥', name_en: 'KOSDAQ' },
  ],
  // 토요일 편 「지금 어디쯤」에 더 싣는 ETF 4개 · 기업 6개(2026-12-19 사용자: TQQQ 는 빼고 마이크로소프트 대신 구글)
  etf: [
    { t: 'QQQ', name_ko: '나스닥100 (QQQ)', name_en: 'Nasdaq-100 (QQQ)' }, { t: 'SPY', name_ko: 'S&P 500 (SPY)', name_en: 'S&P 500 (SPY)' },
    { t: 'SMH', name_ko: '반도체 (SMH)', name_en: 'Semis (SMH)' }, { t: 'IWM', name_ko: '미국 소형주 (IWM)', name_en: 'Small caps (IWM)' },
  ],
  co: [
    { t: 'NVDA', name_ko: '엔비디아', name_en: 'Nvidia' }, { t: 'GOOGL', name_ko: '구글(알파벳)', name_en: 'Alphabet' }, { t: 'AAPL', name_ko: '애플', name_en: 'Apple' }, { t: 'TSLA', name_ko: '테슬라', name_en: 'Tesla' },
    { t: '005930.KS', name_ko: '삼성전자', name_en: 'Samsung Electronics' }, { t: '000660.KS', name_ko: 'SK하이닉스', name_en: 'SK hynix' },
  ],
};
for (const g of Object.keys(SYMBOLS)) for (const s of SYMBOLS[g]) s.g = g;

async function get(url) {
  for (let k = 0; k < 5; k++) {
    if (k) await new Promise(r => setTimeout(r, 1500 * 2 ** (k - 1)));
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(25000) });
      if (res.status === 429 || res.status >= 500) continue;
      if (!res.ok) return null;
      return await res.json();
    } catch { /* 다음 시도 */ }
  }
  return null;
}

async function bars(symbol, asOf) {
  const j = await get(`${YF}/${encodeURIComponent(symbol)}?range=2y&interval=1d`);
  const r = j?.chart?.result?.[0], q = r?.indicators?.quote?.[0];
  if (!r?.timestamp || !q) return null;
  const n = r.timestamp.length - 1;
  // 마지막 봉의 종가는 장이 끝난 뒤에도 null 로 올 때가 있다 — 그 한 칸만 meta.regularMarketPrice 로 메운다(fetch-sat-indexes.mjs 와 같음)
  return r.timestamp.map((ts, i) => ({ date: new Date((ts + (r.meta?.gmtoffset || 0)) * 1000).toISOString().slice(0, 10), h: q.high?.[i], l: q.low?.[i],
    c: (i === n && q.close?.[i] == null) ? r.meta?.regularMarketPrice : q.close?.[i] }))
    .filter(b => [b.h, b.l, b.c].every(v => typeof v === 'number' && Number.isFinite(v)) && b.date <= asOf);
}

// 주간 등락률 = 기준 주의 마지막 종가 ÷ 그 앞 주의 마지막 종가(휴장이 낀 주에도 흔들리지 않게 달력 주로 묶는다)
const monday = d => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7); return t.toISOString().slice(0, 10); };

export function compute(spec, bs) {
  if (!bs || bs.length < 200) return null;
  const last = bs[bs.length - 1], win = bs.slice(-252), cl = bs.map(b => b.c);
  const hi = Math.max(...win.map(b => b.h)), lo = Math.min(...win.map(b => b.l));
  const sma = n => cl.slice(-n).reduce((a, b) => a + b, 0) / n, ma20 = sma(20), ma200 = sma(200);
  const pos = v => +Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)).toFixed(1);
  const wk0 = monday(last.date), prev = bs.filter(b => b.date < wk0).pop();
  const yEnd = bs.filter(b => b.date < last.date.slice(0, 4) + '-01-01').pop();
  // 요일별 등락률(그 주 거래일마다 앞 거래일 종가 대비) — 토요일 편의 한 주 길
  const week = bs.map((b, i) => ({ date: b.date, chg: i ? +((b.c / bs[i - 1].c - 1) * 100).toFixed(2) : null })).filter(b => b.date >= wk0);
  return { ...spec, last: last.date, close: +last.c.toFixed(2), hi: +hi.toFixed(2), lo: +lo.toFixed(2), n: win.length,
    fromHi: +((last.c / hi - 1) * 100).toFixed(2), pos: pos(last.c), ma20: +ma20.toFixed(2), ma20Pos: pos(ma20), ma200: +ma200.toFixed(2), ma200Pos: pos(ma200),
    prevDate: prev?.date || null, wk: prev ? +((last.c / prev.c - 1) * 100).toFixed(2) : null,
    ytd: yEnd ? +((last.c / yEnd.c - 1) * 100).toFixed(2) : null, week };
}

export async function fetchPositions(asOf, specs = SYMBOLS.idx) {
  const out = [];
  for (const s of specs) {
    const p = compute(s, await bars(s.t, asOf));
    if (!p) throw new Error(`${s.t}(${s.name_ko}) 일봉을 받지 못했다 — 잠시 뒤 다시 돌린다(Yahoo 는 첫 요청에 429 가 흔하다)`);
    out.push(p);
  }
  return out;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('weekly/positions.mjs')) {
  let p; try { p = await fetchPositions(process.argv[2] || new Date().toISOString().slice(0, 10), process.argv.includes('--all') ? [...SYMBOLS.idx, ...SYMBOLS.etf, ...SYMBOLS.co] : SYMBOLS.idx); } catch (e) { console.error(e.message); process.exit(1); }
  if (process.argv.includes('--json')) console.log(JSON.stringify(p));
  else for (const x of p) console.log(`${x.name_ko} ${x.last} 종가 ${x.close} · 52주 ${x.lo}~${x.hi}(${x.n}일) · 고점 대비 ${x.fromHi}% · 20일선 ${x.ma20} · 200일선 ${x.ma200} · 주간 ${x.wk}% · 연초 대비 ${x.ytd}%`);
}
