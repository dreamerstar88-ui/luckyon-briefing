// 7 · 8장: 기사 제목에서 아이콘 · 방향 · 큰 숫자를 고른다. 내용 파일의 기사에 key: { ko, en, dir } 가 있으면 그것이 이긴다.
// 원칙: 제목에 없는 숫자를 크게 내세우지 않는다(본문 숫자가 다른 회사 이야기일 수 있다). 마땅한 숫자가 없으면 아이콘을 쓴다.
const UP = /상승|급등|강세|반등|올랐|오른|오름|뛰|최고|회복|증가|돌파|순매수|위로/, DN = /하락|급락|약세|내린|내렸|떨어|최저|감소|급감|순매도|낙폭/, OFF = /메워|만회|줄여|경신 실패/;
export const dirOf = s => { const ar = [...s.matchAll(/%p?\s?([↑▲↓▼])/g)].map(m => /[↑▲]/.test(m[1])); if (ar.length && ar.every(v => v === ar[0])) return ar[0] ? 'up' : 'down'; const g = [...s.matchAll(/([+\-−])\d[\d.]*%/g)].map(m => m[1] === '+'); if (g.length && g.every(v => v === g[0])) return g[0] ? 'up' : 'down'; const u = UP.test(s), d = DN.test(s); return OFF.test(s) || u === d ? 'ink' : u ? 'up' : 'down'; };
export function iconOf(ko) { const h = ko.headline_ko, d = dirOf(h);
  if (/법|규제|통제|기소|소송|법원|제재|거부권|명단|허가|승인|검찰|독점/.test(h)) return ['gavel', d];
  if (d === 'up') return ['rate', 'up']; if (d === 'down') return ['drop', 'down'];
  if (/모델|AI ?안전|연구|시험|암호|챗봇|제미나이|GPT|클로드/.test(h)) return ['atom', 'ink'];
  if (/공습|공격|타격|피격|방산|군사|전쟁|미사일/.test(h)) return ['shield', 'ink']; if (/S&P|나스닥|코스피|코스닥|지수|증시|금리|환율|원\/달러/.test(h)) return ['rate', 'ink'];
  if (/[中美日歐英獨臺弗]|중국|미국|일본|유럽|싱가포르|트럼프|이란|쿠바|해외|수출|호르무즈/.test(h)) return ['globe', 'ink'];
  return ['chip', 'ink']; }
const U_KO = '%p|%|조 ?원|억 ?원|만 ?원|조 ?달러|억 ?달러|만 ?달러|조 ?엔|억 ?엔|억弗|弗|조|억|만 ?[개장명대건톤]|원|달러|엔|곳|개|장|명|건|척|대|배|bp|포인트|p(?![a-z])|일(?= ?(?:연속|째))';
export function keyOf(n, lang) { if (n.key?.[lang]) { const m = n.key[lang].match(/^([+\-−]?[$₩¥€£]?[\d,.]+%?[KMBT]?)\s*(.*)$/); if (m) return { num: m[1], unit: m[2], dir: n.key.dir || 'ink' }; }
  const d = dirOf(n.headline_ko), h = n[`headline_${lang}`], b = n[`body_${lang}`] || '', lv = /상회/.test(n.headline_ko) ? 'up' : /하회/.test(n.headline_ko) ? 'down' : 'ink', sg = (s, pct) => !pct && /^[+\-−]/.test(s) ? lv : /^[+]/.test(s) ? 'up' : /^[-−]/.test(s) ? 'down' : d, out = [];      // 부호 붙은 수준 값(소비자신뢰 -16.1)은 부호가 아니라 예상 대비로 색을 정한다
  if (lang === 'ko') {
    for (const m of h.matchAll(new RegExp(`(?<![\\dA-Za-z.,~])([+\\-−]?[$₩€¥]?\\d[\\d,]*(?:\\.\\d+)?)\\s?(${U_KO})?`, 'g'))) { if (/S&P ?$|~ ?$|월 ?$/.test(h.slice(0, m.index))) continue; const u = (m[2] || '').replace(/ /g, ''), ar = (h.slice(m.index + m[0].length).match(/^p?\s?([↑▲↓▼])/) || [])[1], cur = /[$₩€¥]/.test(m[1]);
      if (!u && !cur && !/^[+\-−]\d+\.\d/.test(m[1])) continue; out.push(/^%p?$/.test(u) ? { num: m[1] + '%', unit: u === '%p' ? 'p' : '', dir: ar ? (/[↑▲]/.test(ar) ? 'up' : 'down') : sg(m[1], 1), pct: 1 } : { num: m[1], unit: u, dir: sg(m[1]) }); }
  } else for (const m of h.matchAll(/(?<![\dA-Za-z.,&])([+\-−]?[$₩€¥£]?\d[\d,]*(?:\.\d+)?)(%|[TBMK](?![A-Za-z]))?(?!-)(?: ([A-Za-z]+)(?: ([A-Za-z]+))?)?/g)) { if (/(S&P|Nasdaq|Nikkei|Dow|Kosdaq|KOSPI|Russell) $/i.test(h.slice(0, m.index)) || (/^(19|20)\d\d$/.test(m[1]) && !m[2])) continue;
    const plain = !m[2] && !/[$₩€¥£,]|^[+\-−]\d+\.\d/.test(m[1]), w = m[3] ? /s$/.test(m[3]) ? m[3] : /s$/.test(m[4] || '') ? `${m[3]} ${m[4]}` : '' : ''; if (plain && !w) continue;
    out.push({ num: m[1] + (m[2] || ''), unit: m[2] || /[$₩€¥£]/.test(m[1]) ? '' : w, dir: sg(m[1], m[2] === '%'), pct: m[2] === '%' ? 1 : 0 }); }
  const hit = out.find(q => q.pct && /\./.test(q.num)) || out.find(q => q.pct) || out[0]; if (hit) return hit;
  // 제목이 오름 · 내림을 말하고 본문에 같은 부호의 등락률이 있으면 그 숫자(예: 「유럽 증시 상승세」 → DAX +0.79%)
  if (d !== 'ink') { const m = b.match(d === 'up' ? /\+\d[\d.]*%/ : /[-−]\d[\d.]*%/); if (m) return { num: m[0], unit: '', dir: d }; }
  const [ic, dir] = iconOf(n); return { icon: ic, dir }; }
