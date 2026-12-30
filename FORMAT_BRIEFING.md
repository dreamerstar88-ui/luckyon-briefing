# 브리핑 카드 구조·양식 (FORMAT)

> **이 문서가 정의하는 것**: 카드의 **구조·스키마·분량**. 렌더러와의 계약서다.
>
> **세션마다 따르는 절이 다르다.**
>
> | 세션 | 편성 | 따르는 절 | 렌더러 |
> |---|---|---|---|
> | `am` · `pm` | `sections` 5장 + 4 = **9장** | §1 · §2 · §3 · §5 | `render-cards.mjs` |
> | `sat` | 고정 **10장** | **§2-A** | `render-cards-sat.mjs` |
> | `sun` | 고정 **10장** | **§2-B** | `render-cards-sun.mjs` |
>
> **주말은 둘 다 고정 편성이다.** 토요일이 2026-08-08 에, 일요일이 2026-08-09 에 갈라져 나왔다.
> 호출 명령은 셋 다 같다 — `render-cards.mjs` 가 `sat`·`sun` 을 알아서 전용 렌더러로 넘긴다.
> **§1 의 `sections` 규칙은 주말에 적용되지 않는다.** §4(언어 무관 필드)·§6(분량 확인)·§7 은 전 세션 공용이다.
>
> **이 문서가 정의하지 않는 것**
> - 무엇을 조사하고 무엇을 쓸지 → 축별 절차서(`ROUTINE_PROMPT.md`, `ROUTINE_PROMPT_WEEKEND.md`)
> - 어떻게 검증하고 발행할지 → `ROUTINE_COMMON.md`
>
> **왜 따로 뺐나**: 예전에는 이 내용이 평일 절차서 안에만 있었다. 주말 브리핑은 **같은 렌더러·같은 경로**를 쓰면서도 절차서가 달라, 2026-08-03 에 추가된 데이터 카드(stats·bars·rank)와 `summary` 훅을 주말 축은 전혀 알지 못했다. 구조·양식을 한 곳에 두면 이 어긋남이 구조적으로 사라진다.
>
> **스토리·차트노트·릴스는 렌더러가 달라 이 문서를 쓰지 않는다.**

---

## 1. 카드 구성 (am · pm)

**평일은 카드 10장 고정 편성이다.** 2026-08-23 개편. 장마다 모양이 다르므로
`scripts/render-cards.mjs` 가 `scripts/render-cards-day.mjs` 로 위임한다 (주말과 같은 방식).

| 장 | 카드 | 무엇이 그려지나 | 근거 필드 |
|---|---|---|---|
| 1 | 표지 | 위 절반 사진 + 헤드라인 + 부제 + 아이콘 붙은 핵심 3줄 | `headline_ko/en`, `headline_sub_ko/en`, `cover_kicker`, `cover_facts` |
| 2 | 시장 한눈에 | **지표 10칸** — 큰 칸 `tile_main`(값 · 등락 · 9거래일 꺾은선 `chart_series_values`) + 옆 `tile_side` 2칸 + 아래 `tile_rest` 4칸 · 4칸(8개 전부 — 2026-12-10 사용자 「제일 아래칸 4칸이 되게」. 여덟째는 am `SOX` 필라델피아 반도체지수 · pm `KOSDAQ`, ROUTINE_PROMPT A절). 2026-12-09 부터 1안 이전 10칸 판으로 되돌림(12-08 사용자가 움직이는 카드 2장을 이 판으로 정함) | `markets`, `tile_main`, `tile_side`, `tile_rest` |
| 3 | 지수 기록 | **선 차트** + 지수 2개 큰 숫자 + **등락 종목수 띠** + **투자자별 순매수 막대** | `chart_*`, 섹션 `stats`·`breadth`·`flows` |
| 4 | 섹터별 등락 | 0 기준 **발산 막대** (업종 10~15개) | 섹션 `bars` |
| 5 | 거래대금 상위 | **순위 가로 막대** + 등락률 열 + 비중 띠(공매도 열은 2026-12-10 뺌) | 섹션 `rows`·`share` |
| 6 | 실적 · 지표 발표 | 2열 큰 숫자 타일 (**최대 10칸**, 5행 — 2026-12-08 사용자 「실적.지표발표 10칸으로」 · 값 글자 38px). 칸은 발표 · 마감 시각 순서(이른 것이 위)로 렌더러가 다시 놓는다 | 섹션 `stats` |
| 7 | AI · 반도체 | 아이콘 + 헤드라인 + 본문 (**5건** — 2026-12-07 사용자 「7,8페이지 5칸」) | 섹션 `items` |
| 8 | 주요 소식 | 01~05 번호 + 헤드라인 + 본문 (**5건** — 2026-12-07 사용자 「7,8페이지 5칸」) | 섹션 `items` |
| 9 | 주요 일정 | 타임라인 **6건** + 운영시간 한 줄 상자(2026-12-08 사용자 「상한을 6개로」 · 「바탕 있는 한 줄」) | `schedule`, `market_hours` |
| 10 | 아웃트로 | 로고 · 태그라인 · 다음 회차 · 핸들 | `outro_tagline_ko/en`, `next_brief_ko/en` |

- **글자 크기 — 2026-12-07 「1안」(사용자 선택).** 휴대폰에서 읽히게 키웠다: 가장 작은 글자 24px(머리 날짜·쪽수·영어 꼭지 이름·※ 각주),
  본문 32px, 장 제목 46~54px(전에는 12~18px). 7·8장 기사는 제목 34px · 본문 26px(같은 날 사용자가 시안 B 를 고름 — 40/32 에서는 5건일 때 뒤 기사 본문이 자주 빠졌다). 위치를 박지 않고 위에서 아래로 흐르게 놓아 제목이 두 줄이 돼도 부제가 밀려 내려간다.
  **넘치면 글자를 줄이지 않고 내용을 덜어 낸다** — 렌더러가 장마다 후보 판을 차례로 그려 보고 넘치지 않는 첫 판을 찍는다.
  렌더 로그의 `· 카드N: …` 줄이 덜어 낸 것이다(예: `· 카드8: 본문 첫 문장까지`, `· 카드2: 지표 6칸으로 줄임`).
  기사(7·8장)는 5건을 지키고 ① 본문 전문 → ② 본문 첫 문장 → ③ 뒤 항목부터 본문 뺌 순서로 덜어 내며, 4건으로 줄이는 것은 맨 끝이다.
  4·5·6장은 줄·타일 간격이 본문 칸에 남는 자리만큼 벌어져 아래가 비지 않는다(같은 날 사용자 「아래쪽 공간이 너무 많아」).
  로그 끝에 `배치 점검 — 문제 n건` 이 나오면 그 카드 이미지를 열어 글자 겹침·잘림을 눈으로 확인한다.
- **본문 카드(3~8)는 `sections` 를 제목으로 찾아 쓴다.** `sections[].type` 을 보지 않는다 —
  어느 장에 무엇이 오는지가 편성으로 정해져 있기 때문이다. 제목이 없으면 그 카드는 비고,
  브리핑은 멈추지 않는다. 찾는 제목은 §5 스키마의 `sections` 항목에 적었다.
- **배경 사진은 그날 내용으로 만든다.** `node scripts/gen-card-photos.mjs <DATE> <SESSION>` 을
  렌더 전에 돌린다. 만들지 못한 장은 저장소에 든 사진으로 내려가고 발행은 그대로 진행된다.
- 캐러셀 상한이 10장이므로 **장수를 늘릴 수 없다.** 재료가 남으면 카드 안에서 항목을 늘린다.
- 주말(sat·sun)은 편성이 다르다 — §2-A·§2-B.

## 2. 섹션 카드 유형 (`sections[].type`)

`type` 을 지정하면 아래 세 가지 데이터 카드 중 하나로 그리고, **`type` 을 안 쓰면 글 카드**(`items` 배열)로 그린다.

| `type` | 쓰임 | 필드 |
|---|---|---|
| (없음) | 서술형 — 공시·정책 발표·인물 동정처럼 문장 설명이 필요한 항목 | `items:[{headline_ko/en, body_ko/en, src(선택), time(선택)}]` |
| `stats` | 큰 숫자 몇 개 + (선택) 등락 종목 수 + (선택) 투자자별 순매수 | `stats:[{label_ko/en, value, delta, dir, sub_ko/en}]`, `cols`(선택), `breadth:[{label_ko/en, up, flat, down}]`(선택), `flows:{label_ko/en, unit_ko/en, rows:[{label_ko/en, value, dir(아침판만)}]}`(선택) |
| `bars` | 업종·섹터별 등락처럼 부호가 핵심인 데이터 | `bars:[{label_ko/en, value}]` — value 는 %, 0 기준 발산 막대, 상승 빨강·하락 파랑 자동 |
| `rank` | 순위 + 상위 항목이 차지하는 비중 | `rows:[{name_ko/en, value, pct, short(선택)}]`, `col_name_ko/en`·`col_value_ko/en`(선택, 열 제목), `share:{label_ko/en, mode, segments:[{label_ko/en, pct, color}], baseline(선택), baseline_label_ko/en(선택)}`(선택) |
| `econ` | 실적·지표 발표 — 실측치를 예상치와 나란히 놓아 "예상보다 좋았나"를 보여준다 | `rows:[{region:"KR"|"US", name_ko/en, sub_ko/en(선택), actual, estimate(없으면 null), surprise(없으면 null)}]`, `col_delta_ko/en`(선택) |

공통 필드는 `title_ko/en`, `color` (모든 유형 동일).

**브랜드 표기는 글자로 그리지 않고 `assets/brand/` 의 로고 파일을 쓴다.** 로고의 `o` 자리는
**앰버 원판 안의 흰 네잎클로버**라 글자로는 재현할 수 없다. 배경 밝기에 따라 파일이 다르다.

| 렌더러 | 종이색 | 쓰는 파일 | 비고 |
|---|---|---|---|
| 평일 `render-cards.mjs` | 어두움 `#0d0d0d` | `wordmark-briefing.png` | luckyon+브리핑 통짜. 이 축은 영문 카드에서도 `브리핑` 을 한글로 둔다 |
| 주말 `render-cards-sat/sun.mjs` | 크림 `#f2efe6` | `wordmark-luckyon-ink.png` | **먹색 글자판.** luckyon 까지만이고 `브리핑`/`Briefing` 은 글자로 남긴다 |

주말이 통짜 로고를 못 쓰는 이유는 두 가지다. 첫째, 그 축은 영문 카드에서 `Briefing` 으로
**번역**하고 색도 `P.accent`(sat 초록·sun 보라)를 따르는데, 통짜 로고를 넣으면 둘 다 사라진다.
둘째, 어두운 배경용 로고(흰 글자)를 크림 종이에 얹으면 `luckyon` 이 묻혀 **앰버 클로버만**
뜬다 (2026-08-23 에 실제로 그렇게 나왔다).

- **`flows.unit_ko/en` 은 부호+숫자 바로 뒤에 공백 없이 그대로 이어 붙는다** (`${sign}${value}${unit}`). `unit_en` 을 `"KRW tn"` 처럼 두면 `+1.7KRW tn` 로 붙어버린다 — 앞에 공백을 넣어 `" tn"` 처럼 쓰면 `+1.7 tn` 로 자연스럽게 나온다 (2026-08-20 pm 세션에서 실제로 이 사고가 있었다). `unit_ko` 는 `"조원"` 처럼 공백 없이 붙어도 한국어라 자연스러우므로 그대로 둔다.
- **카드3 에서 `breadth`·`flows` 를 둘 다 생략하면 "등락 종목수" 소제목 자체가 안 그려진다** (2026-09-24 수정). 한국 시장이 휴장이라 record 카드를 미국 선물/아시아 지수 등으로 대체하는 회차처럼 등락 종목수 데이터가 아예 없을 때, 예전에는 소제목만 찍히고 그 아래가 빈 채로 남았다(2026-09-24 pm 세션에서 실측) — 지금은 둘 다 없으면 그 블록 전체가 생략된다. `breadth`·`flows` 중 하나라도 있으면 예전처럼 그려진다.
- **카드3 의 `flows.rows` 는 최대 3행이다.** `breadth`(2행) 아래 `flows` 가 이어 그려지는데, 그 아래 `note` 블록은 카드 안에서 고정된 위치(`top:834px`, `bottom:132px`)에 있다 — `flows.rows` 가 4행(예: 개인·외국인·기관·기타법인)이 되면 마지막 행이 note 와 겹친다(2026-08-25 pm 세션에서 실측). `data/krx-flows.json` 은 기타법인(otherCorp)까지 네 주체를 다 주지만, 카드에는 개인·외국인·기관 3행만 넣고 기타법인은 `note_ko/en` 문장으로 풀어 쓴다.
  - **3행이어도 겹칠 수 있다 — `flows.unit_ko/en` 을 채우면 특히 그렇다.** `note` 는 `top`이 아니라 카드 바닥에서 `bottom:132px` 고정이라, 그 위 `breadth`+`flows`(라벨 줄+3행+`unit` 줄)가 총 몇 줄인지와 무관하게 자리를 침범할 수 있다. `flows.unit_*` 을 채우면 행 하나만큼의 높이가 더 필요해 국문·영문 모두에서 겹침이 생길 수 있다(2026-09-01 pm 세션에서 ko·en 카드 모두 "기관" 행과 note 가 겹치는 것을 렌더 확인 단계에서 잡았다). **`unit`은 별도 필드에 채우지 말고 `flows.label_ko/en` 안에 괄호로 접어 넣는다** (예: `"코스피 투자자별 순매수 (억원)"` / `"KOSPI net buy/sell by investor (₩100M)"`) — 그러면 `unit` 줄 자체가 안 그려져 한 줄만큼 여유가 생긴다. 그래도 영문에서 헤드라인·차트 부제·`note` 가 길어 줄바꿈이 늘면 다시 겹칠 수 있으니, 이 카드의 `note_en`은 1줄(약 140자 이내)로 짧게 쓴다.
  - **아침판 3장 `flows`(오른 종목 · 내린 종목 거래대금, $B)는 행마다 `dir` 을 붙인다 — 오른 종목 `"up"` · 내린 종목 `"down"`** (2026-12-17 아침부터 · 12-16 사용자 「고쳐서 올려」). 두 값이 모두 0보다 큰 금액이라 `dir` 이 없으면 「내린 종목」도 빨간 막대 · 「+238.5」로 나온다(12-10~12-16 아침판 결함). `dir` 이 있으면 색은 `dir` 로 정하고 막대는 왼쪽부터 · 「+」 없음. **저녁판 투자자별 순매수(부호 있는 값)에는 `dir` 을 붙이지 않는다** — 색은 부호로 정해진다. `check-ko-en.mjs` 가 둘 다 잡는다.
  - **`flows.rows[].value` 는 순수 숫자(number)여야 한다 — 문자열 금지.** `"−30,332"`처럼 콤마·부호가 든 문자열을 넣으면 렌더러(`cardkit.mjs`의 `flowRows`)가 `TypeError: flows.rows[].value 는 숫자여야 한다`로 렌더를 멈춘다(2026-09-08 pm 세션에서 문자열 때문에 렌더가 죽은 뒤, 2026-12-06 에 이 검사를 명시적으로 넣었다). `-30332`처럼 부호 있는 순수 숫자로 넣는다 — 렌더러가 부호·막대 폭·천 단위 쉼표를 알아서 붙인다(`-30332` → 카드에 `-30,332`, `-6.8` → `-6.8`). **소수 둘째 자리를 억지로 붙이지 않는다** — 2026-12-05 까지는 렌더러가 `toFixed(2)` 로 찍어 억원 단위 정수가 `-17206.00` 처럼 쉼표 없이 나갔다(8/7 pm~12/2 pm 36회차 · 94칸). 단위(억원 등)는 위 항목대로 `flows.label_ko/en` 괄호에 적는다.
- **`rank` 의 `rows[].pct` 는 "그 종목 자체의 등락률"이지, 상위 종목이 전체에서 차지하는 비중이 아니다.** 비중(거래대금 집중도 등)은 별도 필드인 `share.segments[].pct` 로 표현한다. 둘을 헷갈려 `rows[].pct` 에 비중을 넣으면 순위표 옆 등락 표시가 그 종목의 실제 등락과 달라진다.
  - **`rows[].pct` 도 순수 숫자(number)다 — `"+0.56%"` 같은 문자열을 넣으면 등락률 칸이 `-NaN%`으로 깨진다.** 렌더러가 `pctColor(r.pct)`·`fmtPct(r.pct)`로 직접 연산한다(2026-09-08 pm 세션 실측). `0.56`·`-0.19`처럼 부호 있는 숫자만 넣는다 — 기호(`▲`/`▼`)와 `%`는 렌더러가 붙인다.
- **`rows[].value` 는 언어 무관(invariant) 필드다** (`FORMAT_BRIEFING.md` §4). 원화 단위를 넣을 때 `"9.11조"` 처럼 한글을 넣으면 영어 카드에도 그대로 새어 나간다 — `"₩9.11T"` 처럼 중립 표기를 쓴다.
  - **막대 폭은 `value` 문자열에서 숫자만 추출해 정하므로, 같은 카드 안의 모든 행은 단위를 통일해야 한다.** 렌더러가 `String(r.value).replace(/[^0-9.]/g, '')`로 접두 기호·단위 문자를 전부 지우고 남은 숫자만 비교한다 — `"₩4.03T"`(=4.03)와 `"₩361.9B"`(=361.9)를 한 카드에 같이 쓰면 실제로는 4.03조가 3619억보다 훨씬 큰데도 361.9가 더 큰 숫자로 읽혀 거래대금이 가장 작은 행의 막대가 가장 길게 그려진다(2026-09-08 pm 세션에서 실제로 발생 — 4.03T·3.25T·361.9B를 섞어 361.9B 행만 막대가 꽉 찼다). **한 카드의 `rows[].value`는 전부 같은 단위(전부 T, 또는 전부 B)로 맞춘다** — 예: `"₩0.36T"`처럼 소수로 내려서라도 단위를 통일한다.
- **`rank` 의 `share.mode` 를 반드시 고른다.** 기본값은 `nested` 다.
  - `nested` — 하나의 전체를 조각으로 나눈 값(합이 100). 예: "상위 2종목 52.4% / 나머지 47.6%". 한 줄에 이어 붙인다.
  - `compare` — 서로 독립인 비율. 예: 종목별 공매도 비중. 각자 0~100 축 위의 제 막대로 그린다.
    독립인 값을 `nested` 로 그리면 조각 사이에 구분선이 생겨 "합쳐서 100%" 로 읽힌다 —
    47.5% 와 60.1% 를 이어 붙이면 합이 107% 인 그림이 나온다 (2026-08-22 실제 사고).
    `baseline` 에 표본 평균을 주면 견줄 기준선이 함께 선다.
- **`share.segments[].color` 는 반드시 헥스 코드로 쓴다 (`"#3987e5"` 처럼) — `"amber"`·`"gray"` 같은 색상 이름을 쓰지 않는다.** 렌더러(`render-cards-day.mjs`)가 이 값을 검증 없이 그대로 CSS `background:`에 꽂는다. `gray`처럼 우연히 유효한 CSS 키워드도 있지만 `amber`는 CSS 표준 색상 이름이 아니라서 조용히 무시되고, 그 구간만 색이 안 칠해진 채(배경이 그대로 비쳐) 렌더된다 — 오류 로그도 없이 카드만 밋밋하게 나온다(2026-08-27 am 세션에서 실제로 발생, `share.mode:"nested"` 막대의 작은 구간이 색 없이 나갔다). 이 결함은 **렌더링 이후 카드 이미지를 직접 열어봐야만** 보이고 검증 에이전트의 JSON 검토로는 잡을 수 없으므로(§3 순서상 검증은 렌더링 전에 끝난다), 카드 분량 확인(§6) 때 텍스트 겹침뿐 아니라 **막대·조각마다 실제로 서로 다른 색이 칠해졌는지도 함께 눈으로 확인한다.**
- **`rank` 의 `rows[].short`(공매도 비중)는 넣지 않는다 — 2026-12-10 사용자 「5장 공매도 빼」.** 렌더러는 아직 읽지만(한 행이라도 있으면 열이 생긴다) 카드에 싣지 않는다. 아래 두 줄은 예전 설명이다.
  FINRA 일별 공매도 거래량 기준이라 시장조성자 헤지가 섞여 있다 — 절대값이 아니라 **표본 평균과의 거리**로 읽는다.
- **`econ` 의 마지막 열은 기본이 "예상 대비"(서프라이즈)다.** 예상치가 없는 지표에 전년동월
  대비 증감률을 넣을 때는 `col_delta_ko` 로 열 제목을 바꾸고, 각 행의 `sub` 에 무엇과 견준
  값인지 적는다. 열 제목이 "예상 대비" 인 채로 전년 대비 숫자를 넣으면 독자가 오해한다.
- **`econ` 은 `region:"KR"` 을 위로 올려 그린다.** JSON 순서와 무관하게 렌더러가 정렬한다 —
  한국 독자가 보는 카드이므로 한국 지표를 먼저 읽게 한다.

- **`note_ko/en` 은 데이터 카드(`stats`·`bars`·`rank`)에만 그려진다.** 글 카드(`type` 없음)는 렌더러가 `newsCard()` 로 그리는데 여기엔 note 자리가 없어, 넣어도 **오류 없이 조용히 사라진다** (2026-08-08 sat 세션에서 ⑥ AI 카드의 note 한 줄이 그대로 증발했다). 글 카드에 붙이고 싶은 관찰은 **항목(`items`) 하나로 만들거나, 바로 옆 데이터 카드의 `note` 로 옮긴다.**

- **`type` 을 비워 두지 않는다.** 없으면 문장만 나열한 글 카드가 되어 "수치를 형태로 보여준다"는 개편 목적이 사라진다. 2026-08-04 am 세션이 실제로 네 장 모두 글 카드로 발행한 사고가 있었다.
- **수치 카드가 최소 두 장은 되어야 한다.** 그날 재료가 축별 표의 성격과 안 맞으면 유형을 바꿔도 되지만, 전부 글 카드가 되면 안 된다.
- **`type` 을 넣었다고 검증(`ROUTINE_COMMON.md` §3)이 면제되지 않는다.** 카드 형태만 바뀔 뿐 내용 기준은 같다.

- **`stats[].ref_ko`/`ref_en` — 그 지표가 «무엇을 뜻하는 숫자인지» 한 줄** (2026-08-26 신설, 카드6).
  타일 바닥에 구분선과 함께 작게 붙는다.
  - **보통은 안 써도 된다 — 렌더러가 `data/stat-refs.json` 에서 찾아 자동으로 채운다.** 라벨에서
    지표를 알아보고(`소비자신뢰지수` → `1985년 = 100 기준 …`) 넣어 주므로, 자주 나오는 지표는
    손댈 일이 없다. 렌더 로그에 `카드6 기준문구 자동 채움 N건` 으로 무엇이 채워졌는지 찍힌다.
  - **직접 쓰면 그쪽이 이긴다.** 사전에 없는 지표이거나 그 회차에만 맞는 설명이 필요할 때만 쓴다.
  - **사전에 없으면 그 줄만 비고 카드는 정상이다.** 자주 나올 지표라면 `data/stat-refs.json` 에
    항목을 추가한다(그래야 다음 회차부터 공짜로 붙는다). 점검: `node scripts/stat-ref.mjs --check <DATE> <SESSION>`
  - **`sub` 와 역할이 다르다.** `sub` 는 «이번 회차의 사실»(이전치·발표 시각·배경)이고, `ref` 는
    **회차와 무관한 읽는 법**이다 — `100 = 장기평균 · 넘으면 낙관이 우세하다는 뜻`,
    `0 위 = 확장 · 아래 = 위축`, `마이너스로 뒤집히면 대표적인 경기침체 경고`. 둘을 섞지 않는다.
  - **번역 필드다.** `ref_ko`/`ref_en` 을 둘 다 채운다. 한쪽만 채우면 다른 언어에서 그 줄이 빈다.
  - **영문을 짧게 쓴다.** 같은 내용도 영문이 길어 2줄이 되기 쉽고, 타일이 꽉 차면 아래가 잘린다
    (라벨 30자·부연 45자·ref 55자 안쪽이 실측 기준). 렌더러가 flex 라 **겹치지는 않고 잘린다** —
    2026-08-26 에 절대위치로 뒀다가 영문 타일에서 부연과 ref 가 겹치는 것을 렌더 확인 단계에서 잡았다.

### `stats` 의 `cols`

`1` 이면 가로로 긴 행(라벨·부연 왼쪽, 큰 숫자 오른쪽)을 위에서 아래로 쌓고, `2`(기본값)면 2열 격자로 놓는다. 타일이 하나뿐이면 자동으로 1열이다.

- **같은 종류를 순서대로 비교시키는 데이터는 `cols: 1`** — 지수 3개처럼. 표처럼 세로로 훑힌다.
- **성격이 다른 지표를 4~6개 늘어놓을 때는 `cols: 2`.**

---

## 2-A. 토요일(sat) 카드 — 별도 편성

렌더러: `scripts/render-cards-sat.mjs` · 견본: `content/example-sat.json`
확인: `node scripts/render-cards.mjs example ko sat` (·`en`) → `cards/example/sat/<lang>/card1..10.png`

**평일과 다른 점 셋.** ① `sections` 배열이 없다 — 카드 10장이 각자 전용 필드를 읽는 고정 편성이다.
② 바탕이 밝다(따뜻한 종이색). ③ `summary`·`hook_bull`·`markets`·`schedule` 을 쓰지 않는다.
장수는 **고정 10장**이고 늘릴 수 없다(인스타 캐러셀 한도).

### 카드 편성과 근거 필드

| 카드 | 내용 | 서식 | 근거 필드 |
|---|---|---|---|
| ① | 표지 | 30 | `weekLabel_*`, `cover{headline_*, hero{}, points[], tiles_title_*, tiles[]}` |
| ② | 지수 주간 등락 | 27 | `indexes[]`, `indexNote_*`, `valuation` |
| ③ | 주간 차트 (봉차트 5개) | 27 | `indexes[]` (같은 배열을 다시 읽는다) |
| ④ | 지수 외 지표 (2열 10칸) | 27 | `metrics[]`, `metricsNote_*` |
| ⑤ | 발표 결과 (예상 → 실제) | 28 | `calendar[]` |
| ⑥ | 한 주를 움직인 것 | 30 | `news{title_*, sub_*, items[], note_*}` |
| ⑦ | 주간 섹터 등락 | 27 | `sectors[]`, `sectorsSub_*`, `sectorsNote_*` |
| ⑧ | 대형주 (좌우 2단) | 27 | `movers{kr{}, us{}, note_*}` |
| ⑨ | AI · 반도체 | 30 | `ai{}` — ⑥과 같은 구조 |
| ⑩ | 아웃트로 | 30 | `outro{tagline_*, next_*}` |

**서식**은 노션 «노트북LM 슬라이드 스타일 가이드북(50종)» 번호다.
27 = SaaS 대시보드(칼럼 헤더 + 타일 + 등락 알약칩 + 카드 안 차트), 28 = Before/After(예상 → 실제 분할),
30 = 카드뉴스형(번호 배지 + 굵은 산세리프 제목 + 블록 분리).
**27번 원문의 `white and blue corporate palette` 는 따르지 않는다** — 파랑은 이 브리핑에서 이미 '하락'이라
UI 색으로 겸용하면 등락 신호가 흐려진다. 색은 브랜드 팔레트를 유지하고 서식의 **구조**만 가져왔다.

### 스키마

```
{
  "dateLabel_ko","dateLabel_en",
  "weekLabel_ko","weekLabel_en",              // 표지 라벨칩. 예: "주간 결산 · 8월 첫째 주"
  "cover": {
    "headline_ko","headline_en",              // <br> 로 두 줄. 48px 라 한 줄 20자 안쪽
    "reel_ko","reel_en",                      // 영상 표지 제목(숫자 없이 두 줄) ← 아래 «주간 영상에 쓰는 칸». dayNotes[] · next{} · calendar 의 star · kind 도 거기에
    "hero": {"label_ko","label_en","value","dir","sub_ko","sub_en"},   // value 는 문자열 그대로 출력
    "points":[{"title_ko","title_en","body_ko","body_en"} x3],
    "tiles_title_ko","tiles_title_en",
    "tiles":[{"label_ko","label_en","value"} x3]                       // value 는 숫자(%), 부호로 색이 갈린다
  },
  "indexes":[{                                // ②③이 같이 읽는다. 5개 고정. ← fetch-sat-indexes.mjs 출력을 그대로 복사
    "key","name_ko","name_en",
    "close", "wk",                            // 숫자. wk = 주간 등락률(%)
    "hi","hiLabel_ko","hiLabel_en",           // 기간 고점과 그 라벨("52주 고점"/"60일 고점")
    "ma50","ma100","ma200",                   // 선택. 있는 것만 후보에 든다
    "note_ko","note_en",
    "ohlc":[[o,h,l,c], ...]                   // 일봉. MA20·RSI 를 여기서 직접 계산한다
  } x5],
  "indexNote_ko","indexNote_en",
  "valuation": {                              // ← data/index-valuation.json 에서 복사
    "rows":[{"key","name_ko","name_en","per","perYearAgo","perEstimate"}],
    "note_ko","note_en"                       // 출처·기준 필수. 빈 rows 면 '비어 있음' 안내로 대체
  },
  "metrics":[{"emoji","name_ko","name_en","value","delta","dir"} x10],
  "metricsNote_ko","metricsNote_en",
  "calendar":[{                               // 요일 칼럼. 보통 5개(월~금)
    "day_ko","day_en",
    "rows":[{"name_ko","name_en","est","act","dir"} x4~7]        // est/act 는 §4 참고
  }],
  "news": {"title_ko","title_en","sub_ko","sub_en","note_ko","note_en",
           "items":[{"emoji" | "icon":"chip", "headline_ko","headline_en","body_ko","body_en","src"} x3~4]},
  "sectors":[{"label_ko","label_en","value"} x12],
  "sectorsSub_ko","sectorsSub_en","sectorsNote_ko","sectorsNote_en",
  "movers": {
    "kr": {"flag","head_ko","head_en","items":[{
        "name_ko","name_en","mono_ko","mono_en","color",
        "logo",                                // 선택. 티커. data/logos.json 에 있으면 로고 배지
        "px_ko","px_en","pct","seq":[...]      // seq[0]=전주 금요일 종가, 이후 5개가 이번 주 종가
    } x3]},
    "us": { ...같은 구조... },
    "note_ko","note_en"
  },
  "ai": { ...news 와 같은 구조... },
  "outro": {"tagline_ko","tagline_en","next_ko","next_en"},
  "caption_ko","caption_en","sources":[...]
}
```

### 주간 영상(릴스)에 쓰는 칸 — 2026-12-26 토요일부터

> **2026-12-20 사용자 결정: 이 회차도 캐러셀이 아니라 60초 세로 릴스 한 편으로 올린다(한국어 · 영어 각각 · 실패하면 캐러셀로 넘기지 않고 릴스로 다시).**
> 영상은 `node scripts/weekly/build-reel.mjs <DATE> <ko|en> sat` 이 **이 JSON 과 스크립트가 받는 시세**로 만든다(§6). 카드 PNG 10장은 지금처럼 만들어 눈으로 확인하지만 인스타에는 올리지 않는다.

영상은 10장면 × 6초다: ① 표지(나스닥 주간 · 한 주의 길) ② 나스닥 요일별 등락 ③ 지수 성적표(주간 · 연초 대비) ④ 지금 어디쯤 — 지수 5 · ETF 4(52주 범위 · 20일선 · 200일선) ⑤ 업종 12칸(이 장면만 핀비즈 1주 지도 색 — 상승 초록 · 0% 회색 · 하락 빨강, ±6% 에서 가장 밝음. 2026-12-26 사용자 지시) ⑥ 지금 어디쯤 — 주요 기업 6 ⑦ 지수 밖 지표 10개 ⑧⑨ 이번 주 발표 결과(예상 → 실제 · 요일을 두 장으로 나눔) ⑩ 맺음(다음 주 요일 띠).
**①~④ · ⑥ 의 시세**(지수 5개 · QQQ · SPY · SMH · IWM · 엔비디아 · 구글 · 애플 · 테슬라 · 삼성전자 · SK하이닉스의 금요일 종가 · 요일별 등락 · 52주 고저 · 20일선 · 200일선 · 연초 대비)는 **스크립트가 Yahoo 에서 직접 받는다** — JSON 에 넣지 않는다. ⑤ 는 `sectors`(12개), ⑦ 은 `metrics`(10개 — «미 10년물» · «Fear & Greed» 줄이 있어야 한다), ⑧⑨ 는 `calendar` 를 읽는다. 장면 제목은 스크립트가 숫자에서 뽑는다.
**노란 줄**은 세 가지이고 무게가 같다(12-19 사용자 결정): **금리 결정 · 중요도 별 3개 지표 · 주요 기업 실적.**

| 칸 | 값 | 적는 법 |
|---|---|---|
| `cover.reel_ko` · `reel_en` | 글 두 줄(`<br>`) | **영상 표지 제목 — 한 주의 흐름을 한 문장으로.** 줄당 한국어 9자 · 영어 16자 안쪽, **숫자 없이**(바로 아래에 나스닥 주간 등락률이 크게 나온다 — 되풀이하지 않는다). 예: `이틀 밀리고,<br>사흘 올랐다` / `Two days down,<br>three days up`. 뒤 장면의 요일별 등락과 맞아야 한다 |
| `dayNotes[]` | `{"date":"12/14","note_ko","note_en"}` × 거래일 | ② 요일별 장면에서 **그날 지수를 움직인 일 한 줄.** 한국어 22자 · 영어 40자 안쪽, 이 회차 뒤 카드(⑤⑥⑧⑨)에 있는 사실만. `date` 는 `월/일`(앞 0 없이), 휴장일은 넣지 않는다. 예: `엔비디아 +11.75% · ECB 금리 인상` |
| `calendar[].rows[].star` | `true` · `false` | **`data/econ-calendar.json` 에서 그 발표의 `impact` 가 `"HIGH"` 면 `true`, 아니면 `false`.** 판단으로 정하지 않고 달력 값 그대로, **모든 줄에** 적는다(실적 줄은 `false`) |
| `calendar[].rows[].kind` | `"rate"` · `"earnings"` | 중앙은행 **금리 결정 결과** 줄은 `"rate"`. **주요 기업 실적** 줄은 `"earnings"` — 이 회차 본문(⑥ `news` · ⑧ `movers` · ⑨ `ai`)에서 다룬 기업의 EPS · 매출 줄만. 그 밖의 줄에는 적지 않는다. `"earnings"` 줄에는 «예상 대비 ○%»가 붙는다 |
| `next` | `{"note_ko","note_en","days":[…]}` | ⑩ 맺음. `note_*` = **다음 주 미리 한 줄**(두 줄까지 `<br>` · 줄당 한국어 24자 안쪽 — 가장 큰 일정과 휴장). `days` = 다음 주의 **휴장 · 조기 폐장일만**: `{"date":"12/25","closed":"both"}`(한국 · 미국 모두 휴장 · 미국만 `"us"` · 한국만 `"kr"`) · `{"date":"12/24","early":"us"}`(미국 조기 폐장). 없으면 `days: []` |

- `star` · `kind` 를 한 줄도 안 적으면 스크립트가 `⚠` 로 알리고 이름으로 어림한다 — 중요도 ★★★ 줄이 빠진다. 적은 줄이 하나라도 있으면 **적힌 대로만** 칠한다.
- `calendar` 줄 수는 지금처럼(§2-A 표 ⑤ 28줄 안팎). 영상은 요일을 두 장면으로 알아서 나눈다(줄 수가 고르게).
- 영상의 고정 글(「지금 어디쯤」 · 「이번 주 발표 결과」 · 맺음 「월요일 아침 8시 · 다음 주 일정을 요일별로」)은 스크립트에 있다. JSON 에 넣을 것은 위 표가 전부다.

### 토요일에서 특히 조심할 것

- **`indexes[]` 는 손으로 만들지 않는다.** `node scripts/fetch-sat-indexes.mjs <금요일 날짜>` 출력의
  `indexes` 배열이 이 스키마와 필드 이름이 같다. **그대로 복사하고 `note_ko`/`note_en` 만 채운다.**
  `_check` 는 대조용이라 옮기지 않는다. (`data/sat-indexes.json` 은 예비용 — 러너에서는 미국 지수가
  비므로 미국의 근거로 쓰지 않는다. ROUTINE_PROMPT_WEEKEND.md §B2 기법 1)
- **`ohlc` 는 70봉(약 3.3개월)이 기본이다.** RSI(14)는 Wilder 방식이라 워밍업이 짧으면 값이 흔들린다 —
  23봉으로도 그림은 나오지만 RSI 숫자를 신뢰할 수 없다. 70봉이면 캔들도 아직 또렷하게 읽힌다.
- **`hi` 가 캔들 범위에서 25% 넘게 벗어나면 렌더러가 고점선을 알아서 생략한다.** 오류가 아니다 —
  억지로 범위에 넣으면 캔들이 납작해져 차트가 아무것도 못 보여준다(코스피 60일 고점 9,115 vs 종가 6,259).
  이때 숫자는 그대로 남으니, 카드 하단 범례의 "고점이 화면 밖이면 선은 생략" 문구를 지우지 말 것.
- **이동평균선은 20/50/100/200 중 이격이 가장 작은 2개만 적힌다.** 넷을 다 넣어도 두 개만 나온다.
- **`valuation` 은 `data/index-valuation.json` 에서 복사하고 `note` 에 출처를 반드시 적는다.**
  같은 날 S&P 500 PER 이 WSJ 26.02 / multpl 29.88 / iShares 30.65 로 벌어진다 — 이익 계열이 기관마다
  다르다. 세 지수를 한 소스에서 받아 같은 방법론으로 비교하는 것이 이 칸의 규칙이다.
  **EPS 는 쓰지 않는다**(소스에 없고 역산하면 오차가 값처럼 보인다). 현재 PER 옆에 1년 전 대비가
  자동으로 붙는다(오르면 빨강·내리면 파랑).
  - **`valuation.note_ko`/`note_en` 만은 `※` 로 시작하지 않는다.** 렌더러가 이 한 필드에만 `※` 를
    직접 앞에 붙여 그린다(`render-cards-sat.mjs` 의 valuation 블록). 문구에도 `※` 를 넣으면
    카드에 **`※ ※` 로 두 번** 나온다 (2026-08-29 sat 에서 실제로 그렇게 렌더돼 재렌더했다).
    반대로 `metricsNote_*`·`sectorsNote_*`·`movers.note_*`·`indexNote_*` 는 공용 `note()` 가
    그대로 출력하므로 **문구에 `※` 를 직접 넣어야** 한다 — 필드마다 규칙이 반대다.
  - **`data/index-valuation.json` 이 낡았으면 그 기준일을 `note` 에 박아 싣는다.** 세션은 WSJ 에
    403 이라 직접 받을 수 없고(설계대로다), `index-valuation` 워크플로가 그 주에 실패하면 지난주
    값이 남아 있다(2026-08-29 sat 실측 — asOf 8/21). 일주일 전 PER 은 «틀린 숫자»가 아니라
    «기준일이 다른 숫자»이므로, 기준일을 밝히면 빈칸보다 낫다. 밝히지 않고 실으면 그때는
    빈칸이 낫다.
- **한국 지수는 `valuation` 에 넣지 않는다.** 코스피·코스닥 지수 PER/PBR 은 확보 경로가 없다.
  무엇을 시도해 왜 실패했는지는 `DATA_SOURCES.md` §4 에 전부 있다 — **그 표를 다시 훑지 않는다.**
- **`calendar[].rows` 는 요일마다 개수가 달라도 된다.** 타일이 남는 세로를 나눠 채우므로 발표가 적은
  날은 타일이 커진다. 의도된 동작이다(빈칸을 남기지 말라는 요구를 따른 결과).
- **배지는 `logo` → 로고, 없으면 `mono_*` → 모노그램 순으로 그려진다.** `logo` 에 티커를 적으면
  `data/logos.json`(logos-cache 워크플로가 커밋해 둔 base64 사전)에서 찾는다. **캐시에 없으면 조용히
  모노그램으로 내려앉는다** — 배지가 빈칸으로 나가는 일은 없다. 한국 종목은 CDN 이 미국 티커만
  주므로 항상 모노그램이다. `mono_*` 는 로고를 쓸 때도 **반드시 채워 둔다**(대체 경로가 그것이다).
- **로고를 원격 URL 로 걸지 않는다.** 렌더러는 Playwright 로 로컬 HTML 을 그리므로 렌더 시점에
  네트워크를 타야 하고, 그때 막히면 배지가 빈칸으로 나간 걸 아무도 모른다. base64 만 쓴다.
- **`sectors` 막대 최대폭은 막대칸의 29%로 고정돼 있다.** 이 상한은 수치 라벨까지 칸 안에 들어가게
  계산된 값이다. 늘리면 반도체(최댓값) 수치가 박스를 넘는다 — 실제로 46%·36%에서 넘쳤다.

---

## 2-B. 월요일 아침 「이번 주 일정」(sun) 카드 — 별도 편성

> **2026-12-19 사용자: 일요일 저녁판을 월요일 07:00 으로 옮겼다(세션 이름은 그대로 `sun`).** 카드 글은 «이번 주»가 아니라 «이번 주»로 쓴다. ② 주말 사이 소식은 «토요일 아침판 뒤 ~ 월요일 아침». 아래 «일요일»은 «월요일 아침판»으로 읽는다.

렌더러: `scripts/render-cards-sun.mjs` · 견본: `content/example-sun.json`
확인: `node scripts/render-cards.mjs example ko sun` (·`en`) → `cards/example/sun/<lang>/card1..10.png`

**토요일과 같은 «주말 가족»이다.** 바탕은 같은 종이색이고 부품(알약칩·로고 배지·번호 배지)도 같다.
**강조색만 다르다** — 토요일 딥그린 `#2f5d50` ↔ 일요일 딥인디고 `#4b4180`.
`sections`·`summary`·`hook_*`·`markets`·`schedule`·`market_hours` 를 **쓰지 않는다.** 장수는 고정 10장이다.

### 시각 언어: 화살표(→)

일요일은 «무엇에서 무엇으로 갈 것인가»를 반복해 보여준다. 토요일 ⑤가 «예상 → 실제»로 결과를
보여준 것의 정확한 앞면이다.

| 카드 | 왼쪽 (이미 확정된 과거) | 오른쪽 (시장 컨센서스) |
|---|---|---|
| ④ 경제 지표 | 직전치 | 컨센서스 |
| ⑤ 실적 | 전년 동기 EPS 실적 | 이번 분기 컨센서스 |

**색은 방향만 뜻한다** — `dir:1` = 오른쪽이 왼쪽보다 **높음**(빨강), `-1` = 낮음(파랑), `0` = 같음.
좋고 나쁨으로 정하지 않는다. 실업수당처럼 '낮으면 좋은' 지표도 낮으면 `-1` 이다 (토요일 ⑤와 같은 규칙).

### 카드 편성과 근거 필드

**순서는 «먼저 주말 사이 있었던 일부터, 그럼 이번 주는»** 이라는 시간 흐름을 따른다.
⑨ 출발선만 예외로 뒤에 둔다 — 뉴스가 아니라 «금요일 종가»라는 기준값이라 시간 순서의 일부로
읽히지 않고, 마지막에 참조로 붙는 편이 자연스럽다.

| 카드 | 내용 | 시점 | 근거 필드 |
|---|---|---|---|
| ① | 표지 | | `weekLabel_*`, `cover{headline_*, hero{}, points[], tiles_title_*, tiles[]}` |
| ② | 주말 사이 소식 | **지난 주말** | `weekend{}` — 글 카드 구조 |
| ③ | **이번 주 캘린더 (월~금 그리드)** | 이번 주 | `week{note_*, days[]}` |
| ④ | 미국 · 글로벌 경제 지표 | 이번 주 | `econ{title_*, sub_*, note_*, rows[]}` |
| ⑤ | 미국 대형주 실적 | 이번 주 | `earnings{title_*, sub_*, note_*, items[]}` |
| ⑥ | 한국 이번 주 | 이번 주 | `korea{}` — 글 카드 구조 |
| ⑦ | AI · 반도체 | 이번 주 | `ai{}` — 글 카드 구조 |
| ⑧ | 놓치면 안 될 것 | 이번 주 | `watch{}` — 글 카드 구조 |
| ⑨ | 이번 주 출발선 | 금요일 마감 | `start{note_*, indexes[], metrics[]}` |
| ⑩ | 아웃트로 | | `outro{tagline_*, next_*}` |

**②⑥⑦⑧ 은 같은 «글 카드» 구조를 쓴다**: `{title_ko/en, sub_ko/en, note_ko/en, items:[{emoji | icon:"chip", headline_ko/en, body_ko/en, src} x3]}`.
토요일 ⑥⑨와 같은 모양이라 렌더러도 같은 함수를 쓴다.

**같은 항목이 두 카드에 실리지 않게 시점으로 자른다.**

| | ② 주말 소식 | ⑦ AI · 반도체 |
|---|---|---|
| 담는 것 | 토요일 아침판 뒤 ~ 월요일 아침에 **이미 일어난** 일 | 이번 주에 **예정된** AI·반도체 일정 |
| AI 소식이면 | 주말에 나온 모델·칩 소식은 **여기** | 이번 주 발표 예정인 것만 |

- **한 항목은 한 카드에만 싣는다.** 주말에 나온 AI 소식을 ⑦로 올리기로 했으면 ②에서 뺀다.
- **⑤ 실적과 ⑦ AI 도 각을 나눈다** — ⑤는 «숫자»(컨센서스 EPS·발표 시각), ⑦은 «무엇을 볼 것인가»
  (가이던스·기술 쟁점). 같은 기업이 양쪽에 나와도 되지만 같은 말을 반복하면 안 된다.

### 스키마

```
{
  "session": "sun",
  "dateLabel_ko","dateLabel_en",
  "weekLabel_ko","weekLabel_en",              // 표지 라벨칩. 예: "이번 주 미리 보기 · 8월 둘째 주"
  "cover": {
    "headline_ko","headline_en",              // <br> 로 두 줄. 48px 라 한 줄 20자 안쪽
    "hero": {"label_ko","label_en","value","sub_ko","sub_en"},  // value 는 문자열 그대로 출력
                                              // value_ko/value_en 이 있으면 그쪽이 이긴다 (2026-10-04 신설 — "110조원"처럼 단위가 한글인 값)
    "points":[{"title_ko","title_en","body_ko","body_en"} x3],
    "tiles_title_ko","tiles_title_en",
    "tiles":[{"label_ko","label_en","value"} x3]                // value 는 숫자(%), 부호로 색이 갈린다
  },
  "week": {                                   // ③ 요일 그리드. 보통 5개(월~금)
    "note_ko","note_en",
    "days":[{"day_ko","day_en",
             "rows":[{"time","name_ko","name_en","tag_ko","tag_en","importance":"high|mid",
                      "star":true|false,"kind":"rate|earnings"(해당 줄만)} x3~4],
             "more":[...rows 와 같은 모양 · 영상에만 · 없어도 됨],   // rows + more 요일당 6건까지
             "closed":"both|us|kr"(휴장일만), "early":"us"(미국 조기 폐장일만)}]          // ← 아래 «주간 영상에 쓰는 칸»
  },
  "econ": {                                   // ④ 직전치 → 컨센서스
    "title_ko","title_en","sub_ko","sub_en","note_ko","note_en",
    "rows":[{"name_ko","name_en","when","prev","est","dir"} x4~5]
  },
  "earnings": {                               // ⑤ 전년 동기 → 컨센서스
    "title_ko","title_en","sub_ko","sub_en","note_ko","note_en",
    "items":[{"name_ko","name_en","logo","mono_ko","mono_en","color",
              "when","slot_ko","slot_en","epsPrev","eps","dir"} x6]
  },
  "korea": { ...글 카드... }, "weekend": { ...글 카드... + items[].brief_ko/en(영상 한 줄 요약) + more[](영상에만 싣는 4번째 소식) },
  "ai":    { ...글 카드... }, "watch":   { ...글 카드... },
  "start": {                                  // ⑨ 금요일 마감 스냅샷
    "note_ko","note_en",
    "indexes":[{"name_ko","name_en","close","wk"} x3],          // 숫자. wk = 주간 등락률(%)
    "metrics":[{"emoji","name_ko","name_en","value","delta","dir"} x6]
  },
  "outro": {"tagline_ko","tagline_en","next_ko","next_en"},
  "caption_ko","caption_en","sources":[...]
}
```

### 주간 영상(릴스)에 쓰는 칸 — 2026-12-21 월요일 아침부터

> **2026-12-20 사용자 결정: 이 회차는 캐러셀이 아니라 60초 세로 릴스 한 편으로 올린다(한국어 · 영어 각각 · 실패하면 캐러셀로 넘기지 않고 릴스로 다시).**
> 영상은 `node scripts/weekly/build-reel.mjs <DATE> <ko|en> sun` 이 **이 JSON 에서** 만든다(§6). 카드 PNG 10장은 지금처럼 만들어 눈으로 확인하지만(검증 · 대체텍스트) 인스타에는 올리지 않는다.

영상은 10장면 × 6초다: ① 표지(이번 주 노란 줄 건수) ② 주말 사이 소식 ③~⑦ 월 · 화 · 수 · 목 · 금 하루씩 ⑧ 실적 ⑨ 이번 주 시작 가격(지수 5개 · 스크립트가 받는다) ⑩ 맺음.
**노란 줄**은 세 가지이고 무게가 같다(12-19 사용자 결정): **금리 결정 · 중요도 별 3개 지표 · 주요 기업 실적.** 영상은 아래 칸으로 그 셋을 가른다 — 칸을 안 적으면 표지 건수와 요일 장면의 노란 줄이 틀린다.

| 칸 | 값 | 적는 법 |
|---|---|---|
| `week.days[].rows[].kind` | `"rate"` · `"earnings"` | 중앙은행 **금리 결정** 줄은 `"rate"`, **기업 실적 발표** 줄은 `"earnings"`. 그 밖의 줄에는 적지 않는다. 실적 줄 이름은 `○○ 실적` / `○○ earnings`(회사 하나에 한 줄 — 「마벨·몽고DB 실적」처럼 묶지 않는다). 그 회사가 ⑦ `ai.items[].headline_ko` 에 나오면 «주요 기업 실적»으로 잡혀 노란 줄이 되고, ⑤ `earnings.items[].name_ko` 와 같은 이름이면 1년 전 → 예상 EPS 가 붙는다 |
| `week.days[].rows[].star` | `true` · `false` | **`data/econ-calendar.json` 에서 그 발표의 `impact` 가 `"HIGH"` 면 `true`, 아니면 `false`.** 판단으로 정하지 않고 달력 값 그대로, **모든 줄에** 적는다. 요일당 여러 개여도 된다. `importance`(캐러셀 ③ 강조 · 요일당 1건)와는 별개다 |
| `week.days[].more[]` | `rows` 와 같은 모양 | **영상의 그날 장면에만 더 싣는 줄**(없어도 된다). ⑥ 한국 · ⑧ 놓치면 안 될 것 · ⑦ AI 에만 있던 **날짜가 확정된 일정**을 넣는다 — 한국 지표 · 금통위 · 공모주 청약 · 선물 · 옵션 동시만기일 · 지수 편입 · 같은 날 다른 금리 결정. `rows` 와 합쳐 **요일당 6건까지.** `time` 은 `HH:MM`, 시각이 없으면 짧은 말(`오전` · `이틀간` · `마감`)을 쓰고 영어를 `time_en`(`AM` · `2 days` · `Close`)에 적는다. 캐러셀 ③도 영어판에서 `time_en` 을 쓴다(2026-12-28~). `kind` · `star` 도 같은 규칙 |
| `week.days[].closed` | `"both"` · `"us"` · `"kr"` | 그날 **휴장**이면 적는다 — 한국 · 미국 모두 `"both"`, 미국만 `"us"`, 한국만 `"kr"`. 요일 띠에 「휴장」 · 「미국 휴장」 · 「한국 휴장」이 뜬다(둘 다 쉬는 날만 흐리게). 휴장이 아닌 날에는 칸을 넣지 않는다 |
| `week.days[].early` | `"us"` | 미국 **조기 폐장**일(성탄절 전날 · 추수감사절 다음 날 등)에 적는다 — 요일 띠에 「미국 조기 폐장」 |
| `weekend.items[].brief_ko` · `brief_en` | 글 한 줄 | **영상에 싣는 한 줄 요약**(본문 `body_*` 는 영상에 안 나온다). 한국어 28자 · 영어 55자 안쪽, 숫자 하나를 넣는다. 예: `상원 82대 14 통과 · 내년 3월 19일까지 예산 확보` |
| `weekend.more[]` | `items` 와 같은 모양 1건 | **영상에만 싣는 네 번째 소식**(영상은 4건까지 · 캐러셀 ②는 3건 그대로). `headline_*` · `brief_*` · `src` 를 채운다(`body_*` 는 `"-"`). 주말에 실을 만한 소식이 3건뿐이면 넣지 않는다 |

- **이번 주에 주요 기업 실적이 하나도 없으면**(연말 등 · 2026-12-28 신설) `earnings.upcoming: true` 와 `reel_title_ko/en` · `reel_eyebrow_ko/en` 을 적고 `items` 에 다음 실적 시즌 종목을 넣는다. 영상 ⑧이 「이번 주 실적」 대신 그 제목을 쓰고 요일 대신 `when` 날짜를 그대로 적는다. `title_*` · `note_*` 에도 이번 주 실적이 아님을 밝힌다.
- `econ.rows` 의 직전치 → 컨센서스는 **`when` 의 날짜 · 시각이 같고 이름이 겹치는 일정 줄**에 영상이 알아서 붙인다 — `when`(`12/17 22:15`)과 그 줄의 요일 · `time` 을 똑같이 맞춘다.
- 휴장 · 조기 폐장은 ⑧ `watch` 에 글로도 적는다(지금처럼). 글에만 적고 `closed` · `early` 를 빠뜨리면 영상 스크립트가 `⚠` 줄로 알린다.
- 영상의 글(요일 · 「노란 줄 N건」 · 「직전 → 예상」 · 맺음 「오늘 저녁 8시 · 미국장 개장 전」)은 스크립트에 있다. JSON 에 넣을 것은 위 표가 전부다.

### 일요일에서 특히 조심할 것

- **`hero` 는 «컨센서스»다. 예측이 아니다.** 라벨에 반드시 «컨센서스»임을 밝히고(`美 7월 CPI 컨센서스`),
  `sub` 에 직전치와 발표 시각을 붙여 무엇과 비교하는 숫자인지 드러낸다. 라벨을 «美 7월 CPI» 로만 적으면
  독자는 이미 나온 값으로 읽는다.
- **`week.days[].rows`(③) 는 요일당 3~4건이 기본이다.** 2건 이하로 떨어지면 카드가 눈에 띄게 빈다
  (렌더러가 블록을 세로 중앙에 두어 완화하지만 한계가 있다). 지표만으로 모자라면 실적·개장/만기·
  해외 지표를 함께 넣어 채운다. **정말 비는 요일은 «예정 없음» 타일이 자동으로 들어간다.**
- **`importance:"high"` 는 요일당 최대 1건.** 전부 high 면 아무것도 강조되지 않는다.
- **`tiles` 는 지난주 «주간 등락률»이다** (금요일 종가가 아니라 %). 숫자로 넣으면 부호에 따라 색이 갈린다.
- **`⑨ start` 는 회고를 여기서 끝낸다.** 지수 3개 + 지표 6개까지다. 지난주 지수 상세·섹터·대형주는
  토요일 회차가 통째로 다루므로, 일요일이 되풀이하면 하루 만에 같은 내용이 다시 나간다.
- **배지는 `logo` → 로고, 없으면 `mono_*` → 모노그램 순으로 그려진다.** `logo` 에 티커를 적으면
  `data/logos.json`(logos-cache 워크플로가 커밋해 둔 base64 사전)에서 찾는다. **캐시에 없으면 조용히
  모노그램으로 내려앉는다.** 한국 종목은 CDN 이 미국 티커만 주므로 항상 모노그램이다.
  `mono_*` 는 로고를 쓸 때도 **반드시 채워 둔다**(대체 경로가 그것이다). 원격 URL 은 쓰지 않는다.
- **`slot_ko`/`slot_en` 은 번역 필드다** (`장 마감 후` / `After close`). 여기에 한쪽 언어만 넣지 않는다.

---

## 3. 훅 카드 (①) — am · pm 전용

### 3.1 `summary` — 평일 훅 카드

**am · pm 세션은 `summary` 를 쓴다.**

- 스키마: `"summary": {"lines_ko":[...], "lines_en":[...]}` — 그날의 핵심을 불릿 3~4개로, 각 1문장.
- 쓰는 순서: 결과 → 무엇이 그렇게 만들었나 → 수급·거래대금 → 반대로 움직인 것. 이렇게 쓰면 자연스럽다.
- **왜 호재/악재로 안 가르나**: 호재·악재는 **앞으로 벌어질 일의 '재료'** 를 가리키는 말이다. am·pm 은 **이미 끝난 장의 결과**를 다루므로 확정된 결과를 그렇게 가르면 어색하다. (2026-08-03 사용자 결정)

### 3.2 주말은 훅 카드를 쓰지 않는다 — 표지 카드로 대체됐다

`sat`·`sun` 은 **첫 카드가 표지(`cover`)** 다. §2-A·§2-B 를 본다.

- **`hook_bull` / `hook_bear` 는 폐기됐다.** 2026-08-09 개편 전까지 `sun` 이 쓰던 필드로,
  라벨을 '기대 요인 / 경계 요인'으로 바꿔 출력했다. **지금은 어느 세션도 쓰지 않는다** —
  일요일 표지의 `cover.points` 가 그 자리를 대신한다.
- `summary` 도 주말에는 쓰지 않는다. 넣어도 주말 렌더러가 읽지 않아 조용히 사라진다.

### 3.3 세션별 첫 카드 (중요)

| 세션 | 첫 카드 | 필드 |
|---|---|---|
| `am` · `pm` | 훅 | `summary` (§3.1) |
| `sat` | 표지 | `cover` (§2-A) |
| `sun` | 표지 | `cover` (§2-B) |

**평일에서 `summary` 가 있으면 렌더러가 무조건 이것을 쓴다** — `hook_bull`/`hook_bear` 를 함께 넣어도 무시된다.

---

## 4. 언어 무관(invariant) 필드 — 사고가 가장 잦은 지점

아래 필드는 렌더 스크립트가 `${LANG}` 분기 없이 **base 필드 이름 그대로** 출력한다. 즉 **한국어 카드와 영어 카드에 똑같이 박힌다.**

```
# am · pm (§1)
markets[].label   markets[].value   markets[].value_sub   markets[].delta
sections[].items[].src            sections[].items[].time
sections[].stats[].value          sections[].stats[].delta
sections[].rows[].value
schedule[].time
cover_kicker       cover_facts[][1]  cover_facts[][2]   (아이콘 뒤 두 문자열 — icon 이름만 제외)
tile_lead          main_tile_note
sector_sub         rank_sub          econ_sub           schedule_sub
chart_title        chart_sub         chart_note
sector_title       rank_title        econ_title         rank_unit
record_kicker      rank_kicker       econ_kicker        schedule_kicker

# sat (§2-A)
cover.hero.value                  metrics[].value      metrics[].delta
calendar[].rows[].est / .act      news.items[].src     ai.items[].src
movers.*.items[].color            movers.*.items[].seq

# sun (§2-B)
cover.hero.value (value_ko/value_en 쌍을 받는다)   cover.tiles[].value  (숫자)
week.days[].rows[].time
econ.rows[].when   econ.rows[].prev   econ.rows[].est
earnings.items[].when   earnings.items[].eps   earnings.items[].epsPrev
earnings.items[].logo / .color
start.indexes[].close / .wk (숫자)   start.metrics[].value   start.metrics[].delta
korea/weekend/ai/watch .items[].src
```

- **평일 `tile_lead`·`main_tile_note`·`sector_sub`·`rank_sub`·`econ_sub`·`schedule_sub` 는 `_ko`/`_en` 쌍을 받지 않는다.** `render-cards-day.mjs` 가 이 필드들을 `t()` 언어분기 없이 그대로 찍는다 — 즉 한 필드값이 두 언어 카드에 똑같이 나간다. 2026-08-24 am 세션에서 `cover_facts` 상세문구에 한국어 문장을 그대로 넣었다가 영어 카드에 그 문장이 그대로 노출되는 사고가 있었다(검증 단계에서 발견해 발행 전 고쳤다). 이 필드들을 쓸 때는 처음부터 숫자·티커·영문 약어 등 두 언어 모두에서 자연스러운 중립 표기로 쓰거나, 아예 비워 둔다(전부 선택 필드라 비워도 카드는 정상 렌더된다).
- **`cover_kicker`·`cover_facts`·`sections[].stats[].delta`·`markets[].delta` 는 2026-08-25 부터 `{ko,en}` 객체를 받을 수 있다.** 문자열을 넣으면 예전처럼 invariant(양쪽 카드에 그대로)로 나가고, `{"ko":"...","en":"..."}` 객체를 넣으면 그 자리만 `t()`(렌더러 안에서는 `tf()`)로 번역된다 — 숫자·티커처럼 중립적인 조각은 문자열로 두고 서술형 문장은 객체로 감싼다. 같은 세션에서 **두 자리가 동시에 이 사고를 냈다**: ① 표지 `cover_facts` 상세문구를 통째로 영어 문자열(invariant)로 써서 한국어 카드 하단 3줄이 전부 영어로 나갔고(2026-08-24 pm 의 관행을 그대로 따라간 것 — 그 세션도 같은 문제가 있었으나 지적되지 않았을 뿐이었다), ② 카드6 `stats[].delta`에 `"예상 -0.09 상회"`(한국어 문장)를 그대로 넣어 영어 카드에도 한글이 그대로 노출됐다 — `delta`가 invariant 목록에 있다는 걸 알면서도 예전 예시(`content/example-am.json`)의 `"delta":"예상 54.0 상회"` 패턴을 그대로 베낀 게 원인이었다. `cover_kicker` 예: `{"ko":"간밤 미국장 · 8/24 마감","en":"US Overnight · 8/24 Close"}`. `cover_facts` 한 항목 예: `["chip", {"ko":"나스닥 -0.76% · S&P 500 -0.28%","en":"Nasdaq -0.76% · S&P 500 -0.28%"}, {"ko":"25,980.19 / 7,652.86 · 반도체가 끌어내렸다","en":"25,980.19 / 7,652.86 pts · chips led the drop"}]`. `stats[].delta` 예: `{"ko":"예상 -0.09 상회","en":"Beat est. -0.09"}`. **`sections[].stats[].value`·`sections[].rows[].value`는 여전히 순수 invariant다** — 애초에 숫자만 들어가야 하는 자리라 이 탈출구가 필요 없다.
- **2026-08-26 부터 평일 표시용 invariant 필드는 «전부» `{ko,en}` 을 받는다.** 위 §4 목록의 평일 항목 중
  `markets[].value`·`stats[].value`·`rows[].value`(순수 숫자 자리)를 뺀 나머지 — `chart_title`·`chart_sub`·
  `chart_note`·`sector_title`·`rank_title`·`econ_title`·`rank_unit`·각 `*_kicker`·`tile_lead`·
  `main_tile_note`·`*_sub` — 가 `tf()` 를 거친다. **한국어를 쓰고 싶으면 반드시 `{ko,en}` 객체로 감싼다.**
  - **이 항목이 생긴 이유**: `rank_title`("거래대금 상위")·`econ_title`("실적 · 지표 발표")·`rank_unit`
    ("단위 · 십억달러")·`sector_title` **네 개가 이 §4 목록에서 통째로 빠져 있었다.** 검증 에이전트는 이
    목록을 정본으로 대조하라고 지시받으므로, 목록에 없는 필드는 검사 범위 밖이 된다 — 실제로 2026-08-26 am
    검증에서 에이전트가 `chart_*`(렌더러를 직접 읽어 스스로 찾은 것)와 `schedule[].time` 은 잡았지만 이 네
    개는 놓쳤고, **8/24 pm·8/25 am·8/25 pm 회차도 같은 한글이 영어 카드에 그대로 나가고 있었다**(사용자가
    발견). 필드를 새로 만들면 **렌더러·이 목록·검증 지시를 같은 커밋에서 함께 고친다** — 목록에 없는 필드는
    검증이 존재 자체를 모른다.
- **토요일의 `calendar[].rows[].est` / `.act` 는 `_ko`/`_en` 쌍도 받는다.** `18.1억`·`7.0만` 처럼
  단위가 한글인 값이 실제로 영어 카드에 그대로 새어 나간 적이 있다. 숫자만 있는 값(`0.34`, `4.1%`)은
  단일 필드로 두고, **한글 단위가 붙는 값에만 `est_ko`/`est_en` 쌍을 쓴다.** 쌍이 있으면 그쪽이 이긴다.
  영어 환산은 억 → `$1.81B`, 만 → `+70K`·`202K`, 백만 → `1.790M` 처럼 중립 표기로.
- **`movers[].px_ko`/`px_en`(sat), `slot_ko`/`slot_en`(sun) 은 invariant 가 아니다.** 각각
  `33,900원` / `KRW 33,900`, `장 마감 후` / `After close` 로 갈린다. 한쪽만 채우면 다른 언어가 빈다.
- **일요일 `week.days[].rows[].time` 은 시각만 넣는다** (`21:30`). 날짜는 요일 헤더(`day_ko`/`day_en`)가
  이미 갖고 있고, 요일 헤더는 번역 필드라 `월 8/10` / `Mon 8/10` 으로 갈라 쓴다.

- 여기에 **한국어 조사·서술형 어미나 영어 문장을 넣지 않는다.** 처음 쓸 때부터 두 언어 모두에서 자연스러운 중립 표기로 쓴다.
  - 라벨은 `S&P 500 Fut` 처럼 영문 약어로
  - delta 는 `▼6.37%` 처럼 기호+숫자로
  - time 은 `7/16 15:30 KST`, `8/4` 처럼 숫자로
  - src 는 `KRX`, `DART`, `FMP`, `White House` 처럼 출처 표기로
- **실제 사고**: `stats[].delta` 에 "예상 상회"라는 한국어를 넣어 영문 카드에도 그대로 노출됨 (2026-08-04 am). `items[].src` 에 "대통령실 서면브리핑"을 넣어 같은 일이 반복됨.
- **반대로 아래는 번역되는 필드다.** 여기에 한국어가 있는 것은 정상이니 '오염'으로 오해해 base 필드로 합치지 않는다 — 합치면 렌더러가 못 읽어 **빈칸**이 된다.
  ```
  stats[].label_ko / label_en / sub_ko / sub_en
  bars[].label_ko / label_en
  rows[].name_ko / name_en
  breadth[].label_ko / label_en      flows.rows[].label_ko / label_en
  ```
- `_ko`/`_en` 접미사가 붙은 필드는 렌더러가 **invariant 자리에서는 아예 읽지 않는다.** 거기에 값을 넣어도 카드에 안 나온다.

---

## 5. 콘텐츠 JSON 스키마 (am · pm)

```jsonc
{
  "date":"YYYY-MM-DD", "session":"am"|"pm",
  "dateLabel_ko","dateLabel_en",

  // ── 1 표지 ────────────────────────────────────────────────
  "headline_ko","headline_en",                 // 한 줄. 40자 넘으면 두 줄로 접힌다
  "headline_sub_ko","headline_sub_en",
  "cover_kicker":{"ko":"간밤 미국장 · 8/21 마감","en":"US Close · Aug 21"},  // 사진 위 작은 글씨. 문자열이면 invariant, {ko,en} 이면 번역(§4)
  "cover_facts":[                              // 3줄 고정. 아이콘 이름은 아래 목록에서
    ["shield", {"ko":"다우 +0.98% · S&P 500 +0.43%","en":"Dow +0.98% · S&P 500 +0.43%"},
               {"ko":"53,277.01 / 7,674.37 · 3대 지수 모두 상승","en":"53,277.01 / 7,674.37 · all three indexes rose"}]
  ],                                           // 각 문자열 자리도 순수 숫자·티커뿐이면 문자열(invariant)로 둬도 된다
  // 아이콘: shield · bond · chip · rate · ai · globe · clock · target

  // ── 2 시장 한눈에 ─────────────────────────────────────────
  "markets":[{"label","label_ko"(선택),"label_en"(선택),"value","value_sub"(선택·문자열 또는 {ko,en}),"delta","dir":"up|down|flat","note_ko","note_en"}],  // 11개 · label_ko/en 이 있으면 칸 위 이름으로 쓴다(SOX → 「필라델피아 반도체지수」/「PHLX Semiconductor」) · Fear&Greed 는 value_sub 에 구간 표기 필수(ROUTINE_PROMPT.md A절)
  "tile_main":"NASDAQ",                        // 첫 칸. pm 은 "KOSPI"
  "tile_side":["S&P 500","KOSPI"],             // 둘째·셋째 칸
  "tile_rest":["VIX","Fear&Greed","US 10Y","USD/KRW","SOX","Gold","WTI","Bitcoin"],  // 8개 모두 카드에 보인다(아래 4칸 · 4칸) — pm 은 SOX 자리에 KOSDAQ
  // 2장 큰 칸에 9거래일 꺾은선이 있다(chart_series_values · 2026-12-09 10칸 판). market_note 는 10칸 이야기
  "tile_lead":"...", "main_tile_note":"...",
  "market_note_ko","market_note_en",           // ※ 각주

  // ── 3 지수 기록 ───────────────────────────────────────────
  "chart_series_values":[26460.2, 26588.4, ...],   // 최근 9거래일 종가. 이게 없으면 차트가 안 그려진다
  "chart_series_labels":["8.11","8.12", ...],      // 같은 길이
  "chart_title":"지수는 올랐고 주간으로는 내렸다",
  "chart_sub":"나스닥종합 종가 · 최근 9거래일",
  "chart_note":"8.13 고점 26,803.03 → 8.20 저점 26,067.17 → 8.21 26,180.46",
  "record_section":"미국장 기록",               // pm 이면 "코스피 · 코스닥 기록"
  "record_kicker":"TODAY",

  // ── 4·5·6 카드 제목·부제 ──────────────────────────────────
  "sector_section":"섹터별 등락",  "sector_title","sector_sub",
  "rank_kicker","rank_title","rank_sub","rank_unit",
  "econ_kicker","econ_title","econ_sub",
  "tech_section":"AI · 반도체 기술",  "stories_section":"주요 소식",

  // ── 본문 6개 (제목으로 찾는다 — 순서는 무관) ───────────────
  "sections":[
    {"title_ko":"미국장 기록","title_en":"...",           // 또는 "코스피 · 코스닥 기록"
     "stats":[{"label_ko","label_en","value","delta","dir","sub_ko","sub_en"}],   // 2개
     "breadth":[{"label_ko","label_en","up","flat","down"}],                      // 1~2개
     "flows":{"label_ko","label_en","unit_ko","unit_en",
              "rows":[{"label_ko","label_en","value","dir"}]},   // dir: 아침판만 "up" · "down"(2026-12-17~), 저녁판은 빼기
     "note_ko","note_en"},
    {"title_ko":"섹터별 등락","bars":[{"label_ko","label_en","value"}],"note_ko","note_en"},
    {"title_ko":"거래대금 상위",
     "rows":[{"name_ko","name_en","value","pct"}],     // 공매도 short 는 넣지 않는다(2026-12-10)
     "share":{"label_ko","label_en","mode":"nested"|"compare",   // 필수(2026-12-10 — 12-10 아침에 빠져 카드 아래 비중 줄이 안 나왔다): 아침 = 상승 종목 거래대금 비중(fetch-us-flows breadth), 저녁 = 상위 2종목이 코스피 거래대금에서 차지하는 비중
              "segments":[{"label_ko","label_en","pct","color"}]},
     "note_ko","note_en"},
    {"title_ko":"실적 · 지표 발표",
     "stats":[{"label_ko","label_en","value","delta","dir","sub_ko","sub_en",
               "ref_ko","ref_en"}],   // 최대 10개 · ref = 그 지표의 기준값·의미 한 줄(넘치면 렌더러가 ref 줄을 뺀다)
                                     // value = 「이전 → 실제」, sub_ko = 「예상 X · M/D HH:MM 발표」 — 아래 「6장 칸 형식」
     "note_ko","note_en"},
    {"title_ko":"AI · 반도체 기술","items":[{"headline_ko","headline_en","body_ko","body_en"}]},  // 5건 (중요한 순서)
    {"title_ko":"주요 소식","items":[{"headline_ko","headline_en","body_ko","body_en"}]}          // 5건 (중요한 순서)
  ],

  // ── 9 일정 ────────────────────────────────────────────────
  "schedule_kicker","schedule_sub","schedule_title_ko","schedule_title_en",
  "market_hours":{"title_ko","title_en","lines_ko":[...],"lines_en":[...]},
  "schedule":[{"time","title_ko","title_en","detail_ko","detail_en","importance":"high|mid"}],  // 6건 (넘치면 high 를 먼저 남긴다)

  // ── 10 아웃트로 ───────────────────────────────────────────
  "outro_tagline_ko","outro_tagline_en","next_brief_ko","next_brief_en",

  // ── 배경 사진 (선택이지만 권장) ───────────────────────────
  "card_photos":{                              // 카드 번호 → 장면 설명(영문이 잘 나온다)
    "1":"The NYSE trading floor moments after the closing bell, traders in silhouette…",
    "3":"A dark trading floor, index numbers streaming across a wall of screens…"
  },

  "caption_ko","caption_en","sources":[...]
}
```

**분량 상한** — 넘기면 푸터에 닿는다.

| 필드 | 상한 |
|---|---|
| `cover_facts` | 3줄. 첫 줄 한글 22자·영문 40자. 표지는 지난 12시간 동안 있었던 일 — 다가올 일정(선물·옵션 동시만기일 예고 등)은 넣지 않고 9장 일정에만 싣는다(2026-12-18 사용자 「1페이지에는 넣지 마」) |
| `markets` | 정확히 11개. `tile_main` 1 + `tile_side` 2 + `tile_rest` 8 — **11칸 모두 카드에 나온다**(2026-12-10). 칸 설명(`note`)은 한 줄(한글 16자·영문 30자) 안쪽 |
| `chart_series_values` | 8~10점. 그보다 촘촘하면 x축 라벨이 겹친다 |
| `bars` | 10~15개 |
| `rows` (거래대금) | 5개 |
| `stats` (실적·지표) | **최대 10개**(2026-12-08 사용자 「10칸으로」 — 11번째부터는 카드에 안 나온다). 10칸에 기준줄(`ref`)까지 넘치면 렌더러가 기준줄을 뺀다. **6장 칸 형식(2026-12-10 사용자 「이전 -> 예상 으로 우선 넣고 불이 들어오면서 예상이 실제로 바뀌는거」 — 칸마다 형식이 달라 숫자가 안 바뀌고 한꺼번에 켜졌다):** ① `value` 는 늘 「이전 → 실제」 — 지표는 직전 발표치(수정됐으면 수정치), 실적은 전년 같은 분기, 금리 결정은 직전 금리. 아시아 지수처럼 이전 값이 전일 종가인 칸만 `value` 에 실제 값 하나를 쓰고 `sub_ko` 에 「전일 X」를 쓴다. ② `sub_ko` 에 예상치가 있으면 「예상 X」(값과 같은 단위)를 쓴다 — 움직이는 카드가 이 값을 읽어 「이전 → 예상」으로 판을 깔았다가 켜지며 실제 값으로 바꾼다. ③ `sub_ko` 에 발표 시각을 한국시간 「M/D HH:MM 발표」로 꼭 쓴다(장 마감 후 실적도 시각으로 — 「장 마감 후」만 쓰면 안 된다). 아시아 지수는 「○○ 마감」. 영어 `sub_en` 은 「Dec 10 06:15 KST」 · 「Tokyo close」(영어판 움직이는 카드가 이 꼴을 읽는다). 시각이 없으면 칸이 한꺼번에 켜진다(12-10 아침 8칸). ④ 꼬리표(`delta` ▲▼)와 `dir` 는 실제를 **예상과** 견준 방향이다(6장 각주 「지표는 예상 대비, 지수는 전일 종가 대비」) — 실제가 예상과 같으면 `dir:"flat"` · `delta:"—"`(12-10 아침 FOMC 4.25% 는 예상 4.25% 와 같은데 ▲ 로 나갔다. 움직이는 카드는 예상이 실제로 바뀐 직후 이 꼬리표를 띄우므로 「예상보다 높았다」로 읽힌다). `scripts/check-ko-en.mjs` 가 ①③을 검사해 빠지면 멈춘다. **6장 채우는 규칙(2026-12-21 사용자 — 「실적과 지표잖아. 근데 지수를 넣는다고?」 → 「발표가 적은 날에는 다른 주요 지수를 넣는걸로」 → 「적용해」):** ⑤ 먼저 그 회차 사이(`am` 전날 20:00 ~ 08:00 · `pm` 08:00 ~ 20:00, 한국시간)에 **실제로 발표된 실적 · 지표를 전부** 넣는다 — `data/econ-calendar.json` 에서 실제치(`actual`)가 나온 것은 중요도와 관계없이 후보, 한국 정기 지표(관세청 1~10일 · 1~20일 수출입 등 — 숫자는 보도가 아니라 원문 · 데이터에서), 기업 실적. 한국 1~20일 수출입은 8장 «주요 소식» 으로 빼지 않고 6장에 넣는다(12-21 저녁판은 8장으로 빼고 6장을 지수로 채웠다). ⑥ 발표가 6개가 안 되면 **남는 칸만** 주요 지수로 채우고 그 칸에 `"group":"index"` 를 붙인다. 2장(`markets`)에 있는 지수는 쓰지 않는다. 순서는 고정 — `pm`: 日 닛케이225 → 中 상하이종합 → 港 항셍지수 → 臺 대만 가권 → 澳 호주 ASX200 → 印 인도 니프티50 / `am`: 美 다우 → 美 러셀2000 → 유로스톡스50 → 獨 DAX → 英 FTSE100. 그날 장이 쉰 지수는 건너뛰고 다음 것. 지수 칸 `sub_ko` 는 「전일 X · ○○ 마감」(도쿄 · 상하이 · 홍콩 · 타이베이 · 시드니 · 뭄바이 · 뉴욕 · 프랑크푸르트 · 런던), `sub_en` 은 「Prior X · Tokyo close」. 렌더러가 발표 칸을 앞에(시각 순), 지수 칸을 뒤에(내용 파일 순) 두고 「주요 지수」 표시를 붙인다. ⑦ 발표가 하나도 없으면 `econ_sub` 를 {"ko":"오늘은 실적 · 지표 발표가 없어 주요 지수로 대신합니다","en":"No earnings or data today — key indexes instead"} 로 쓴다. 지수만으로 칸을 늘리지 않는다 — 6칸을 넘는 지수는 넣지 않는다. ⑧ 글자 크기는 렌더러가 칸에 맞춰 고른다(값 76 → 38px, 넘치지 않는 가장 큰 단계). `scripts/check-ko-en.mjs` 가 지수인데 `group` 이 없거나 · 2장과 겹치거나 · 정한 목록 밖이거나 · 발표가 6개 이상인데 지수가 들어 있으면 멈춘다. |
| `items` (AI·반도체, 카드7 / 주요 소식, 카드8) | **5건씩**(2026-12-07 사용자 「기사 4개」 → 같은 날 「7,8페이지 5칸」). 제목 한글 21자·영문 40자(한 줄), 본문은 **첫 문장에 핵심**을 — 넘치면 첫 문장만 실린다. 본문 전문이 다 들어가는 길이는 한글 55자·영문 100자(두 줄) 안쪽 |
| `schedule` | **6건**(넘치면 `importance:"high"` 를 먼저 남긴다). **선물·옵션 동시만기일**(美 3 · 6 · 9 · 12월 셋째 금요일 → 그날 pm · 한국 둘째 목요일 → 그날 am)은 늘 `"high"` — `ROUTINE_PROMPT.md` C절 표(2026-12-18 사용자 「비중 있게」) |
| **채우는 순서**| 리서치 단계에서 이 상한보다 **여유 있게** 후보를 모아 두고(예: 실적·지표는 10~12개, 일정은 7~9개 조사), 검증을 통과한 것부터 상한까지 채운다. 상한에 못 미치게 조사해 놓고 빈 줄로 발행하지 않는다 — 아래 여백보다 촘촘한 카드가 낫다는 것이 2026-08-23 결정이다. |

### 영어판은 뉴욕 시각으로 쓴다 (2026-12-22 사용자 결정 · 2026-12-23 회차부터)

영어판은 2027-01-01 부터 새 계정 `@luckyon_invest_en` 에 올라간다. 읽는 사람이 뉴욕에 있다고 보고 쓴다. **한국어판은 지금 그대로다.**

- **회차 이름이 뒤집힌다.** 한국 아침판(`am`)은 뉴욕에서 **전날 저녁**, 한국 저녁판(`pm`)은 **그날 아침**이다. `dateLabel_en` 과 영어 캡션 첫 줄은 `node scripts/skip-session.mjs <DATE> <SESSION>` 이 찍는 `dateLabel_en` 줄을 그대로 쓴다(예: 12/23 `am` → "Tue, Dec 22, 2026 · Evening").
- **코드가 바꾸는 칸 — 지금처럼 한국 시각으로 쓴다(손으로 ET 로 바꾸면 두 번 바뀐다):** `schedule[].time` · 6장 발표 시각(`sub_ko` 「M/D HH:MM 발표」 · `sub_en` 「Dec 10 06:15 KST」) · `market_hours.lines_en`(아래 고정 문구 그대로) · 월요일판 `week.days[].rows[].time` · `econ.rows[].when`. 화면을 그릴 때 `scripts/lib/ny-time.mjs` 가 ET 로 바꾸고, 월요일판은 줄을 뉴욕 날짜의 요일 칸으로 옮긴다(뉴욕 일요일 저녁 줄은 월요일 칸에 「Sunday evening」).
- **사람이 쓰는 영어 글 — 처음부터 ET 로 쓴다:** 제목 · 부제 · 본문 · 요약 · 각주(`note_en` · `market_note_en`) · 표지 사실 줄 · 일정 설명(`detail_en` · `tag_en`) · 캡션.
  - 12시간제로 "8:30 AM ET" · "2 PM ET Wednesday" · "~5 AM ET". 「KST」 · 24시간 표기(13:00)를 남기지 않는다. 날짜가 하루 당겨지는 것을 꼭 센다(한국 12/24 04:00 = 12/23 2 PM ET). 겨울 14시간 · 여름 13시간 차.
  - 한국 장중에 일어난 일은 그곳 시각으로: "at 2:13 PM Seoul time".
  - **tonight · overnight · today · tomorrow · yesterday 를 쓰지 않고 요일 · 날짜로 쓴다** — 한국어의 「간밤 · 오늘 밤 · 내일 새벽」을 그대로 옮기면 뉴욕에서는 틀린 때가 된다. "US stocks rose overnight" → "US stocks rose Tuesday". (금융 용어 "overnight index swap · repo · rate" 는 쓴다)
  - 아침판 표지 작은 글씨: "US Close · Dec 22"(예전 "US Overnight · Dec 22 Close"). 저녁판은 그대로 "Seoul Close · Dec 23".
  - 캡션 유도 문구의 시각도 다음 회차 ET 로: "catch the 6 AM ET brief" · "at 6 PM ET for the US close wrap-up". 월요일판은 뉴욕 일요일 저녁에 나가므로 "Every Sunday evening", 토요일판은 금요일 밤에 나간다.
- `check-ko-en.mjs` 가 영어 글에 남은 KST · tonight · 24시간 표기, 틀린 날짜 줄, 손으로 ET 로 바꾼 운영시간 상자를 잡아 멈춘다. 로고도 영어판은 「luckyon briefing」이 자동으로 들어간다.

### 고정 문구

**`schedule_title`** — `"주요 일정"` / `"Key Schedule"`. **세션별로 바꾸지 않는다** (예전 "오늘 낮 주요 일정"은 am 에만 맞아 재사용이 안 됐다).

**`market_hours`** — **평일 전용이다.**
- `am`: 제목 "한국 증시 운영시간", 내용 "정규장 09:00 ~ 15:30 · 동시호가 08:30~09:00 / 15:20~15:30"
- `pm`: 제목 "미국 증시 운영시간", 내용 "정규장 22:30 ~ 익일 05:00 (서머타임 기준)" — 11월 초~3월 초에는 "23:30 ~ 익일 06:00". 프리마켓/애프터마켓 시간을 한 줄 더 넣어도 좋다.
- **영어(`title_en` · `lines_en`)는 아래 문구를 그대로 쓴다 — 번역해 늘이지 않는다(2026-12-09).** 상자는 한 줄이어야 한다. 영어가 길어 두 줄 · 세 줄이 되면 일정 목록 아래 빈 자리가 130px 아래로 줄어 9장 움직이는 카드의 시간 띠가 빠진다(12-09 아침 영어판: 상자 두 줄 99px · 빈 자리 100px → 띠 없음. 아래 문구면 한 줄 66px · 빈 자리 134px — 한국어판과 같음). 시각은 9장 일정처럼 24시간으로 쓴다.
  - `am`: "Korea Market Hours" / "Regular 09:00-15:30 · Auction 08:30-09:00, 15:20-15:30"
  - `pm`: "US Market Hours" / "Regular 22:30-05:00 · Pre-market 17:00-22:30 (summer)" — 11월 초~3월 초에는 "Regular 23:30-06:00 · Pre-market 18:00-23:30 (winter)"
  - 휴장 안내처럼 줄을 더해야 하는 날만 예외다(아래 「휴장일 처리」).
- **토요일 아침판(`am`, 2026-12-26~)**: 정규장 시각 대신 «주말» 문구를 쓴다(2026-12-19 사용자 「주말로 하고 그 외 휴일 등으로 휴장을 하면 그 때 휴장으로」) — 제목은 평일 am 과 같고 `lines_ko` ["주말 · 다음 정규장 월요일 09:00"] / `lines_en` ["Weekend · Next regular session Mon 09:00"]. 월요일이 한국 공휴일이면 실제로 장이 열리는 요일을 쓴다 — ["주말 · 월요일 휴장(○○) · 다음 정규장 화요일 09:00"] / ["Weekend · Closed Mon · Next regular session Tue 09:00"]. «정규장 HH:MM ~ HH:MM» 꼴은 쓰지 않는다. 9장 움직이는 카드가 이 상자의 «다음 정규장 ○요일 HH:MM» 을 읽어 지금(08:00)부터 그 개장까지 막대를 그리고, 토 · 일은 «주말», 평일 공휴일은 «휴장» 으로 적는다. 렌더 전 `check-ko-en.mjs` 가 이 꼴이 아니면 멈춘다.
- **주말판(`sat` · `sun`)은 `market_hours` 를 쓰지 않는다.** 개장 시각을 따로 실을 자리가 없어졌고, 그럴 필요도 없다 —
  월요일 아침판(`sun`)은 ② 캘린더의 요일 헤더와 각 항목 시각이 그 정보를 이미 담는다. **이번 주 휴장일은
  `sun` ⑧ «놓치면 안 될 것» 에 한 건으로 넣는다** (예: "한국 광복절 대체휴일 — 월요일 휴장").
- **휴장일 처리(평일)**: 해당 세션의 시장이 공휴일로 휴장이어도 브리핑을 건너뛰지 않는다. **아침판(`am`, 한국 증시 휴장)은 상자를 한 줄로 바꾼다**(2026-12-19 사용자 「주말로 하고 그 외 휴일 등으로 휴장을 하면 그 때 휴장으로」): `lines_ko` ["○○ 휴장 · 다음 정규장 ○요일 09:00"] / `lines_en` ["Closed (○○) · Next regular session Thu 09:00"]. 정규장 시각을 그대로 두면 9장 막대가 장이 열리는 것처럼 그려진다 — 이 꼴이면 9장이 지금부터 다음 개장까지 막대를 그리고 쉬는 평일은 «휴장», 사이에 낀 토 · 일은 «주말» 로 적는다. 다음 정규장 요일은 연휴 · 주말을 건너뛴 실제 개장일. **저녁판(`pm`, 미국 증시 휴장)도 한 줄로 바꾼다**(2026-12-19 사용자 「네, 고쳐」): `lines_ko` ["○○ 휴장 · 다음 정규장 ○요일 23:30"] / `lines_en` ["Closed (○○) · Next regular session Mon 23:30"] — 시각은 한국 시각 개장(서머타임이면 22:30). 9장이 지금(20:00)부터 그 개장까지 막대를 그린다. 미국 휴장일은 `ROUTINE_PROMPT.md` 「휴장일 확인」의 NYSE 조회로 안다. 두 판 모두 `schedule` 첫 항목에 휴장 안내를 `importance: "high"` 로 넣고, 헤드라인·`market_note` 에도 반영한다.

**`next_brief`** — 평일은 최상위 `next_brief_*`, **주말은 `outro.next_*`** 에 넣는다. **평일(`am` · `pm`)은 `node scripts/skip-session.mjs <DATE> <SESSION>` 이 찍는 두 줄을 그대로 쓴다**(2026-12-20 — 휴장으로 다음 회차를 건너뛰는 날은 그다음 회차를 가리킨다. 평소엔 아래 표와 같다). **앞 회차 파일에서 복사하지 않고 아래 문구를 쓴다**(캡션의 「다음 브리핑」 줄도 같다) — 2026-12-09 부터 시각이 바뀌어 앞 회차 문구는 틀리다. 렌더 전 `check-ko-en.mjs` 가 평일 회차에서 다르면 걸어 멈춘다.
- **영어 문구는 뉴욕 시각이다(2026-12-23~ · 아래는 겨울 — 여름은 한 시간 늦은 7 AM · 7 PM). 손으로 고르지 말고 `skip-session.mjs` 가 찍는 줄을 그대로 쓴다**
- `am`: "🌙 다음 브리핑 — 오늘 저녁 8시, 미국장 개장 전" / "☀️ Next brief — 6 AM ET, before the US open" (2026-12-09 — 저녁 루틴 19:00 · 아침 · 저녁 12시간 간격. 10장 움직이는 카드가 이 문구의 시각을 읽어 시계를 그린다)
- `pm`: "☀️ 다음 브리핑 — 내일 아침 8시, 미국장 마감 정리" / "🌙 Next brief — 6 PM ET, US close wrap-up"
- **금요일 `pm`**: 다른 평일 `pm` 과 같다(2026-12-19 사용자 — 금요일 미국장 마감은 토요일 아침판이 다룬다. 예전 「📊 … 한 주 결산」은 쓰지 않는다)
- **토요일 `am`**: "📊 다음 브리핑 — 오늘 오후 1시, 한 주 결산" / "📊 Next brief — 11 PM ET, the week in review" (10장 시계가 08:00 → 13:00, 5시간으로 그린다)
- `sat`: "🗓 다음 브리핑 — 월요일 아침 8시, 이번 주 일정" / "🗓 Next brief — 6 PM ET Sunday, the week ahead"
- `sun`(월요일 아침): "🌙 다음 브리핑 — 오늘 저녁 8시, 미국장 개장 전" / "☀️ Next brief — 6 AM ET, before the US open" (평일 `am` 과 같다)

**아웃트로 큰 문구** — 평일은 `outro_tagline_*` 를 비워 두면 렌더러 기본 문구가 나온다.
**주말은 `outro.tagline_*`** 에 아래를 넣는다:
- `"평일엔 매일 아침·저녁,<br>주말엔 한 주를 한눈에"`
- `"Twice a day on weekdays,<br>the whole week on weekends"`

### 수치 표기 — 비교 대상을 독자가 추측하게 두지 않는다

숫자에는 **«무엇과 비교한 것인가»** 가 반드시 붙는다. 아래는 특정 항목의 규칙이 아니라
**수치가 들어가는 모든 자리**(`markets` · `stats` · `schedule.detail` · 본문 `items.body`)에 적용된다.

**A. 변화를 무엇으로 말하는지에 따라 표기가 갈린다.**

| 대상 | 변화의 단위 | 표기 |
|---|---|---|
| 가격·지수 — 주가지수·환율·원자재·코인·VIX | **%** | `현재값` + `▲/▼x.xx%` |
| **그 자체가 이미 %이거나 점수인 것** — 금리·물가상승률·실업률·각종 확률·심리지수·Fear&Greed·스프레드 | **%p·포인트** | `이전값 → 현재값` + 화살표만 |

아래 칸이 이 규칙의 핵심이다. `4.63% ▼0.05%` 는 «4.63%가 0.05% 내렸다»로 읽혀 %와 %p 가 뒤엉킨다.
`4.68% → 4.63% ▼` 는 그 혼동이 원천적으로 없고 기준값을 따로 설명할 필요도 없다.
**10년물 국채만의 규칙이 아니다** — 위 성격이면 전부 같이 적용한다.
(2026-08-03 에 10년물을 직전 카드 값에서 임의로 가감해 틀리게 발행한 사고가 이 혼동에서 나왔다.)

- **양 끝값을 쓸 때 `delta` 에 숫자를 넣지 않는다.** 두 값이 이미 보이므로 중복인 데다,
  `markets` 타일에서 줄바꿈이 일어나 카드가 분량 초과된다(2026-08-14 실측). 화살표(`▲`·`▼`·`-`)만
  넣어 방향과 색만 남긴다.
- 양 끝값의 **기준 시점**이 자명하지 않으면 `note` 에 한 줄 밝힌다 (예: "전일 같은 시각 대비").

**B. 예상·이전은 문장이 아니라 고정 순서로 나열한다.**

서술어(하회·상회·기록했다)를 빼고 `시각 · 예상 X · 이전 Y` 순서로 고정한다. 판단은 독자 몫이다.

```
✗  전월비는 0.0%로 예상(+0.2%) 하회 · 전월 5.5%
✓  21:30 · 예상 +0.2% · 이전 -0.3%
```

- **한 타일 = 한 지표.** 전년비와 전월비는 서로 다른 지표다. 한 타일에 둘을 넣으면 제목·큰숫자와
  부연의 주어가 어긋난다 — 2026-08-14 am 에서 제목은 «PPI 전년비 4.7%» 인데 부연은 «전월비 0.0%» 로
  시작해 실제로 이 사고가 났다. 둘 다 중요하면 **타일을 나눈다.**
- `delta` 기준을 통일한다 — **예상치가 있으면 실제−예상, 없으면 실제−이전.** 어느 쪽인지 `note` 에 한 줄 밝힌다.
- **«예상치가 없다»는 조회로 확인한 뒤에만 말한다.** 정본은 `data/econ-calendar.json` 이고 **필드명은
  `consensus` 다 — `forecast` 가 아니다.** 이름을 잘못 짚으면 전 항목이 `None` 으로 나와 "예상치가
  없는 캘린더"로 오판하게 된다(2026-08-14 에 실제로 이 착오가 있었다). 같은 지표라도 전월비·전년비가
  각각 별도 이벤트로 들어 있으니 **쓰려는 그 이벤트**를 찾아 본다
  (예: 7월 PPI 는 전월비 예상 0.2%, **전년비 예상 4.9%** 가 둘 다 있었다).
- 그렇게 확인해도 정말 없으면 칸을 비우지 말고 **대체 기준**을 적는다 (국채 입찰이면 `WI`, 실적이면 전년 동기).

**C. 방향 기호는 방향만 뜻한다.** 좋고 나쁨을 담지 않는다 — 실업수당청구가 늘면 `▲` 이고,
그것이 나쁜 소식인지는 독자가 판단한다 (주말 축 §2-B 와 같은 규칙).

### 그 밖의 표기 규칙

- `time` 은 모두 **한국시간(KST)** 기준. 영어판 화면은 코드가 뉴욕 시각으로 바꾼다(위 「영어판은 뉴욕 시각으로 쓴다」).
- **`schedule` 에 통상적인 "정규장 개장" 항목을 넣지 않는다.** 개장 시각은 이미 `market_hours` 박스에 있어 중복이다. **평소와 다른 경우(휴장·조기폐장·임시 개장시간)에만** 알리고, 그때는 위 `휴장일 처리`대로 `market_hours.lines` 에 줄을 추가한다. ("오늘 코스피가 반등할지" 같은 시황 코멘트는 개장 사실이 아니라 **관전 포인트**이므로 헤드라인·`summary` 에 담는다.)
  - 렌더러의 `ROUTINE_OPEN` 필터는 **정확히 일치할 때만** 걸러내며, 목록의 정본은 `render-cards.mjs` 의 `ROUTINE_OPEN` 정규식이다 (현재: "미국 증시 정규장 개장"·"미국 증시 개장"·"한국 증시 개장"·"코스피 개장"·"US Regular Session Opens"·"US Market Opens"·"Korea Market Opens"·"Kospi Opens"). 한 글자만 달라도 그대로 나가니 애초에 넣지 않는 것이 안전하다.
- **수치는 정확하게 (근사치 금지)**: `markets` 의 value 는 일의 자리까지. 비트코인 "$62K대"(X) → "$64,940"(O), WTI "$79대"(X) → "$79.75"(O). delta 도 "▲ 7%대" 대신 확인된 정확한 %("▲ 1.1%")를 쓰고, 정확한 값을 못 구했을 때만 방향+정성 표현을 쓴다.
- **caption** 에는 요약 + 팔로우/저장 유도 문구 + 해시태그 15개 내외를 넣고, 끝에 `next_brief` 내용을 한 줄 넣는다. pm 캡션에는 "저녁 브리핑"임을 밝힌다.

---

## 6. 카드 렌더링·분량 확인

```
node scripts/render-cards.mjs <DATE> ko <SESSION>
node scripts/render-cards.mjs <DATE> en <SESSION>
```

**평일(am · pm)은 이어서 움직이는 카드(모션그래픽)와 릴스를 만든다** (2026-12-09 — 사용자가 12-08 장마다 확정한 판 · 릴스는 2026-12-14 아침부터):

```
node scripts/motion/animate-day.mjs <DATE> ko <SESSION>
node scripts/motion/animate-day.mjs <DATE> en <SESSION>
```

- 장마다 `card<N>.mp4`(1080×1350 · 6초)가 PNG 옆에 생긴다. 한 언어에 4분쯤 걸린다. 끝에서 둘째 줄 「움직이는 카드 N/10」.
- 이어서 같은 폴더에 **`reel.mp4`(1080×1920 · 60초 — 10장을 순서대로 이은 세로 릴스)** 가 생긴다. 마지막 줄 「릴스 reel.mp4 — 1800화면 · 60초 · 배경음악 평균 ○dB · ○MB」. 모양은 12-13 시안과 같다(카드 위 끝 y=134 · 위아래 바깥 #08090c · 1장 바닥 줄은 넘김 안내 대신 로고). **소리는 배경음악이다(2026-12-15 아침부터 · 12-14 사용자 결정)** — 저장소의 `assets/audio/brief-reel-bgm.m4a`(60초로 다 섞어 둔 파일: 1분 120박 · 6초까지 도입 · 장이 바뀌는 9곳에 종이 넘김 소리 · -14 LUFS · 56~60초 줄임)를 그대로 붙인다. 이 파일을 바꾸거나 지우지 않는다. 파일이 없거나 소리가 비면(평균 -30dB 아래) 「릴스 못 만듦」으로 멈춘다 — 소리 없는 릴스로 대신하지 않는다. mp4 가 없는 장은 그 장 PNG 를 6초 멈춘 화면으로 넣는다. 「릴스 못 만듦」이 찍히면 이 명령을 다시 돌린다 — 평일판은 릴스가 없으면 발행하지 않는다(캐러셀로 넘기지 않음).
- **모든 장의 움직임은 4.5초에 끝나고 나머지 1.5초는 멈춘다** (2026-12-13 사용자 결정). 장마다 시간표 전체를 같은 비율로 늘이거나 줄여 맞추므로, 장 안에서 무엇이 먼저 · 나중에 나오는 순서와 간격의 비율은 그대로다. 줄마다 「움직임 끝 4.50초(원래 ○초 → ×○ 늘림/줄임)」가 찍힌다 — 4.50 이 아니면 결함이다.
- **글이 떨리면 그 장은 멈춘 그림으로 대신 들어간다** (2026-12-31 아침부터 · 12-30 사용자 「다른 페이지에서도 이런 류의 일이 발생하지 않게 해줘」). 숫자가 올라가는 동안 폭이 달라져 제목이 위아래로 튀거나 옆 글이 좌우로 밀리는 것을 10장 모두 화면마다 잰다(`scripts/motion/layout-watch.js`). 걸리면 「○장: 실패 → PNG (글 떨림 ○곳 — …)」이 찍힌다. **발행은 그대로 하고**, 끝 보고에 그 줄을 옮겨 적는다. 문구를 고쳐 피하려 하지 않는다.
- **언어마다 따로, 셸 제한 시간을 600000ms(10분)로 주고 돌린다.** 기본 120초면 중간에 «백그라운드로 이동»한다. 그렇게 됐으면 완료 알림(마지막 줄 「릴스 …」)을 받기 전에 §4 커밋으로 넘어가지 않는다 — 덜 만든 채 커밋하면 릴스가 없어 발행이 멈춘다.
- **평일판은 무조건 릴스 한 편만 올린다 — 캐러셀은 올리지 않는다** (2026-12-14 아침부터 · 12-13 사용자 결정 「릴스만」 · 「무조건 릴스로만 하는 걸로 해. 차라리 다시 시도하는걸로 해.」, 한국어판 · 영어판 각각). 발행 명령은 그대로(`publish-instagram.mjs <DATE> ko|en <SESSION>`)이고, 스크립트가 `reel.mp4` 를 보고 릴스로 올린다. 캡션은 `caption_ko` · `caption_en` 그대로. 성공 줄은 「✅ 발행 완료! media id = … · 릴스」.
- **릴스가 실패하면 캐러셀로 넘기지 않고 릴스로 다시 시도한다.** 스크립트가 1분 쉬고 릴스로 다시 — 3번까지(「릴스 ○번째 시도 실패 → 1분 뒤 릴스로 다시」). 다시 하기 전에 이미 올라간 게시물이 있으면 멈춰 두 번 올리지 않는다. 3번 다 실패하면 「❌ 발행 실패 … 릴스 3번 모두 실패」로 끝나고, 그 뒤는 `ROUTINE_COMMON.md` §6 의 재시도(최대 3회) · 알림 규칙대로 같은 발행 명령을 다시 돌린다. `reel.mp4` 가 없으면 발행이 멈추니 위 `animate-day.mjs` 를 다시 돌려 릴스를 만들고 커밋 · 푸시한 뒤 발행한다.
- 콘텐츠 JSON 을 고쳐 PNG 를 다시 렌더했으면 이 명령도 다시 돌린다 — mp4 는 PNG 와 같은 내용이어야 한다.
- §4 커밋의 `cards/<DATE>/<SESSION>` 에 mp4 · `reel.mp4` 도 함께 들어간다 — `reel.mp4` 가 Pages 에 올라가 있어야 릴스를 올릴 수 있다.

**주말(sat · sun)은 이어서 주간 영상(릴스)을 만든다** (월요일 아침 「이번 주 일정」 `sun` 은 2026-12-21 부터 · 토요일 「한 주 결산」 `sat` 은 2026-12-26 부터 · 사용자가 12-19~20 확정한 새 디자인 · §2-A · §2-B «주간 영상에 쓰는 칸»):

```
node scripts/weekly/build-reel.mjs <DATE> ko <sat|sun>
node scripts/weekly/build-reel.mjs <DATE> en <sat|sun>
```

- `cards/<DATE>/<SESSION>/<lang>/reel.mp4`(1080×1920 · 60초 · 10장면 × 6초 · 배경음악 포함)가 생긴다. 마지막 줄 「주간 릴스 reel.mp4 — 1800화면 · 60초 · 배경음악 평균 ○dB · ○MB」. 한 언어에 2~5분. **언어마다 따로, 셸 제한 시간을 600000ms(10분)로 주고 돌린다** — 완료 줄을 보기 전에 커밋으로 넘어가지 않는다.
- 처음 돌릴 때 지수 5개(나스닥 · S&P 500 · 다우 · 코스피 · 코스닥)의 금요일 종가 · 52주 고저 · 20일선 · 200일선을 Yahoo 에서 받아 `cards/<DATE>/<SESSION>/positions.json` 에 남긴다(영어판은 그 파일을 그대로 쓴다). `sat` 은 ETF 4개 · 기업 6개까지 15개를 받아 1분쯤 더 걸린다. `❌ … 일봉을 받지 못했다` 면 30초 뒤 같은 명령을 다시 돌린다(Yahoo 는 첫 요청에 429 가 흔하다).
- **`❌ … 글이 칸을 넘친다` 면 그 줄에 찍힌 글을 JSON 에서 줄이고 다시 돌린다**(스크립트가 0.7배까지는 알아서 줄여 넣는다 — 그래도 넘칠 때만 나온다). 요일당 줄 수가 6건을 넘었는지, `brief_*` 가 길지 않은지부터 본다.
- `⚠` 줄은 멈추지 않는 알림이다 — `brief_*` 가 없어 한 줄 요약이 빠짐 · 휴장을 글로만 적고 `closed` · `early` 가 없음. 그 칸을 채우고 다시 돌린다.
- **확인**: `--stills <폴더>` 를 붙이면 장면 10장이 PNG 로 남는다(`--no-video` 를 같이 주면 영상은 안 만들고 15초에 끝난다). 두 언어 모두 눈으로 본다 — `sun` 은 ① 표지의 건수 · ③~⑦ 의 노란 줄이 이번 주 일정과 맞는지, `sat` 은 ① 표지 제목이 ② 요일별 등락과 맞는지 · ③ 의 주간 등락률이 카드 ②(`indexes[].wk`)와 같은지 · ⑧⑨ 의 노란 줄.
- **주말 회차는 릴스 한 편만 올린다 — 캐러셀은 올리지 않는다.** 발행 명령은 그대로(`publish-instagram.mjs <DATE> <lang> <SESSION>`)이고 스크립트가 `reel.mp4` 를 릴스로 올린다. 실패하면 평일판과 같이 릴스로 1분 간격 3번까지 다시 한다. `reel.mp4` 가 없으면 발행이 멈춘다 — 위 명령을 다시 돌려 만든다.
- JSON 을 고쳤으면 이 명령도 다시 돌린다. §4 커밋의 `cards/<DATE>/<SESSION>` 에 `reel.mp4` · `positions.json` 이 함께 들어간다.
- `sat` 에서 스크립트가 받은 지수 주간 등락률이 카드 ②(`fetch-sat-indexes.mjs`)와 다르면 **발행하지 않고** 어느 쪽이 맞는지부터 가린다(같은 Yahoo 일봉이라 같아야 한다 — 다르면 한쪽이 금요일 종가를 못 받은 것이다).

`cards/<DATE>/<SESSION>/ko/`, `.../en/` 각각에 카드가 다 생겼는지 확인한다 —
**평일 9장 · 토요일 10장 · 일요일 10장.** 장수가 다르면 스키마를 빠뜨린 것이다.

- **첫 카드 확인**: 평일은 `summary` 불릿, 주말은 라벨칩 + 굵은 두 줄 제목 + 큰 수치 카드가 보이는 것이 정상이다. 주말에서 호재·악재 블록이 보인다면 폐기된 `hook_*` 를 넣은 것이니 §3.2 를 다시 본다.
- **카드 분량 초과 확인 (매번 필수 · 전 장, 두 언어 모두 눈으로 본다)**: 영어는 같은 내용도 줄바꿈이 많아져 카드 높이(1350px)를 넘기기 쉽다. **렌더 성공 로그만 보고 넘어가지 말고 이미지를 실제로 연다** — 스크립트는 넘쳐도 오류 없이 성공한다. 하단 텍스트가 푸터("luckyon 브리핑"·페이지 번호)와 겹치면 **그 언어 텍스트만** 줄여 재렌더링한다 (사실관계나 다른 언어 필드는 건드리지 않는다). 겹침이 없어질 때까지 반복한다.
- **대체텍스트 개수 = 카드 수**를 확인한다. 어긋나면 대체텍스트가 엉뚱한 슬라이드에 붙는다.
  ```
  node -e "import('./scripts/lib/alt-text.mjs').then(async m=>{const fs=await import('node:fs');
    const c=JSON.parse(fs.readFileSync('content/<DATE>-<SESSION>.json','utf8'));
    for(const l of ['ko','en']) console.log(l, m.buildAltTexts(c,l).length)})"
  ```

자주 넘치는 곳과 대처:

| 카드 | 증상 | 대처 |
|---|---|---|
| 글 카드(`items`) | **2026-12-07 부터 5건 · 제목 34px · 본문 26px.** 넘치면 렌더러가 본문을 첫 문장 → 뒤 항목 본문 순서로 덜어 낸다(§1). 아래는 6건 시절 기록이다 — 6건 꽉 채우면(카드7·8) 마지막 항목이 통째로 잘려 아예 안 보이거나(푸터도 사라짐) 마지막 항목 본문이 중간에 끊긴다 — 4~5건일 때는 출처 줄만 푸터에 닿는 정도지만 6건이면 훨씬 치명적이다(2026-09-01 pm 세션에서 en 카드가 실제로 6번째 항목째 통째로 안 보였다). `body_en` 이 160자를 넘거나 `headline_en` 이 길어 2줄로 접히는 항목이 하나라도 있으면 6건일 때 넘치기 쉽다 | 항목 6건일 땐 특히 **`headline_en` 을 1줄에 들어가게(대략 55자 안쪽) 줄이고 `body_en` 을 140~150자 안쪽으로** 빡빡하게 쓴다(문서 상한 160자는 여유가 아니라 상한이다). 렌더 후 반드시 마지막 카드까지 이미지를 열어 푸터·페이지번호가 보이는지 확인한다 |
| `stats` | `cols:2` 에서 타일 3개는 2행이 되고 라벨·부연이 길면 높이가 제각각 | `cols:1` 은 부연(`sub`)이 2줄로 넘어가지 않게 짧게 |
| `bars` | 라벨이 잘림(ellipsis) | 한글 8자·영문 15자 안쪽 (예: "커뮤니케이션 (XLC)"→"통신 (XLC)", "Industrials (XLI)"→"Indu. (XLI)") |
| `rank` | 이름 칸이 좁아 잘림(ellipsis). 고정 열(순위·값·등락률·공매도)이 554px 를 먹는다 | 종목명은 한글 10자·영문 18자 안쪽 |
| `econ` | 열 제목이 두 줄로 접힘 | `col_delta_ko` 는 8자 안쪽. 행은 6건까지 |
| 시장 카드(②) | 10칸 판은 칸 크기가 고정이라 칸 설명(`note`)이 길면 칸 밖으로 넘친다(줄여 주는 판이 없다) | note 는 한 줄(한글 16자·영문 30자) 안쪽 |
| 일요일 ③ 캘린더 | 요일당 5건 이상이면 타일이 눌리고, 2건 이하면 카드가 빈다 | 요일당 **3~4건** (§2-B) |
| 일요일 ④ 지표 | 지표명이 2줄로 넘어감 | 한글 20자·영문 34자 안쪽 (`美 7월 소비자물가 (전년비)`) |
| 일요일 ⑤ 실적 | 기업명이 2줄로 넘어가 타일이 밀림 | 한글 12자 안쪽 (`어플라이드 머티어리얼즈` 가 상한) |
| 토요일 ② 지수 | 하단 `indexNote` 가 푸터와 겹침. 지수 note 5개가 각 3줄이고 `valuation.note` 까지 3줄이면 note 자리가 **아예 없다** (2026-08-15 실측 — 한 줄로 줄여도 겹쳤다) | 먼저 `valuation.note` 를 줄인다(출처·기준은 §2-A 필수라 남기고 벤더 편차 설명 같은 부연부터 뺀다). 그래도 겹치면 **`indexNote_ko` 를 빈 문자열로 둔다** — `t()` 는 언어 간 폴백이 없어 한쪽 언어만 비울 수 있고, 기준일은 `valuation.note` 와 카드 ④ `metricsNote` 가 이미 밝힌다. 영어는 지수 note 가 짧아 대개 그대로 들어간다 |

---

## 7. 이 문서를 고칠 때

**`scripts/render-cards.mjs` 에 카드 유형·필드를 추가하면, 같은 커밋에서 이 문서도 고친다.** 세션이 아는 것은 문서뿐이라, 문서에 없는 필드는 쓰이지 않는다.

- 예시 콘텐츠(`content/*.json`)만 바꿔 두는 것으로는 부족하다 — 세션은 예시를 참고하되 스키마를 따른다.
- **실제로 그렇게 사고가 났다**: 2026-08-03 에 데이터 카드 3종과 `summary` 를 렌더러에 넣고 pm 콘텐츠에 적용했지만 문서를 고치지 않아, 다음 날 아침 세션이 글 카드 네 장만 만들어 발행했다.
- 사용자와 합의해 **기본값을 바꿨다면 그 결정을 문서에 반영한다.** 같은 사고에서 `summary` 를 기본으로 정했는데 문서에는 `hook_bull` 이 기본값으로 남아 있어 결정이 되돌려진 채 발행됐다.
- 변경 이유를 한 줄로 남긴다. 나중에 왜 그렇게 정했는지 모르면 다시 되돌려진다.
