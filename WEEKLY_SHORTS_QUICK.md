# 주간 쇼츠 — 한 장짜리 절차 (2026-09-26부터 이것만 보고 만든다)

대표 지시(2026-09-26): «쓸데없는 거 다 빼고 간결하게», «검증에 필요한 건 다 넣고 시간은 1분 이내».
자세한 규칙과 과거 사례는 `GUIDE_WEEKLY_SHORTS.md` 에 있다. 여기에는 순서와 명령만 둔다.

## 사람이 정하는 것 — 이것 말고는 묻지 않는다

1. **사건** 6개 안팎 — 지침서 4장 규칙 그대로(★★★ 우선, 하루 최소 1개, 연준 연설은 올해 FOMC 투표권자만)
2. **질문과 보기** — 질문 은행(`scripts/weekly-shorts/questions.mjs`)에서
3. **화면·자막 문구** — 매니페스트 `copy`

한 번 정한 것은 다시 묻지 않는다. **대표가 쓴 말은 그 말의 표준 정의대로** 쓴다(예: «프리장» = 미 동부 04:00~09:30).

## 순서

**창**: 월요일 프리장 시작(04:00 ET · 한국 월 오후 5시) ~ 금요일 16:00 ET. 심볼은 그 주 실제 월물(예: `NQZ26.CME`).

**1. 자료와 사건 후보**

```bash
node scripts/weekly-shorts/render/fetch-week.mjs --symbol=NQZ26.CME --from=2026-09-28 --to=2026-10-02
```

```bash
curl -sSL -A "Mozilla/5.0" -H "Cookie: calendar-range=-2" https://tradingeconomics.com/united-states/calendar -o content/weekly-shorts/2026-09-28.calendar.html
```

```bash
node scripts/weekly-shorts/render/parse-calendar.mjs --html=content/weekly-shorts/2026-09-28.calendar.html --from=2026-09-28 --to=2026-10-02 --minstars=2
```

- **트레이딩이코노믹스가 일정을 안 주면**(받은 HTML 에 일정 0행 · 보안 확인 페이지 — 10회차) FXStreet 로 받는다: 공개 API `https://calendar-api.fxstreet.com/en/api/v1/eventDates/<시작>T00:00:00Z/<끝>T06:00:00Z`(Origin·Referer 를 fxstreet.com 으로) 에서 미국만 `content/weekly-shorts/<월요일>.calendar.fxstreet.json` 에 저장하고, 매니페스트에 `calendar_source: "fxstreet"` · `calendar_snapshot` · 사건마다 `cal_event`(같은 이름이 여럿이면 `이름@YYYY-MM-DD HH:MM`)를 적는다. 등급 HIGH=★★★ · MEDIUM=★★ · LOW=★. 검사 [5] 가 다시 받아 대조한다. 설명란의 «중요도(★)» 문구도 FXStreet 로 바꾼다.
- 지표 값은 **값마다** 통신사 2곳 이상과 맞추고, 몇 곳을 봤는지 매니페스트 why 에 적는다. 헤드라인·근원처럼 이름이 비슷한 지표는 둘 다 확인한다(10회차 «PPI 예상 6%» 질문).

**2. 매니페스트와 발행문구** — 앞 회차 것을 복사해 고친다.
`content/weekly-shorts/<월요일>.json` · `docs/samples/weekly-shorts/ep<NN>/발행문구.md`

- 질문이 바뀌어도 렌더러·자막이 질문 은행으로 답을 다시 잰다. 문구 자리표시 `{ANS}`(단위 붙은 답) · `{ANSN}`(숫자만) · `{DAYS}`(정규장 날 수)를 쓴다(5회차부터).
- 뉴스 사건은 `"kind": "news"` 와 `news.first_report_et` · `news.sources`(이름·utc·url, 두 곳 이상)를 적는다. 검사가 최초 보도 시각이 그 5분봉 안인지, 15분 안에 받쳐 주는 다른 보도가 있는지 본다. 5회차 예시 참고.
- 보도 시각은 bigdata.com 뉴스 검색(시각 필터)과 Newsquawk 속보 기록으로 잡고, 야후 1분봉으로 몇 분에 움직였는지 맞춘다.
- 기업 실적도 같은 `kind: "news"` 형식으로 넣는다(8회차). 같은 5분봉에 여럿이면 시가총액이 큰 회사를 대표로(나스닥 실적 달력 `marketCap`).
  첫 보도는 bigdata.com 빠른 검색(제목 키워드 + 시각 필터)에서 RavenPack·벤징가·더플라이 속보가 1~3분 안에 잡힌다.
- 예상값이 집계처마다 갈려 «예상보다 높았다/낮았다» 가 뒤집히면 직전값(`compare_field: previous`)으로 쓴다(8회차 내구재 1.5% 대 1.9%).
- 사건이 많아 붙으면 문구가 짧게 보인다. 기본은 물채우기(가까운 사건에 멈춤을 더 준다, 합계 9.0초).
  대표가 «사건마다 같은 멈춤» 을 고르면 `video.hold_mode: "equal"` · `video.hold`(= 합계 ÷ 사건 수) · `video.holds`(같은 값 N개)를 쓰고,
  노출 2.4초 미달은 `video.min_shown_exception`(값·대표 결정)에 적어야 경고로 넘어간다(8회차: 8개 × 1.275초, 최소 1.34초).
- 회차 폴더의 `render.mjs`·`scene.js`·`srt2.mjs` 는 «없을 때만» 복사된다. 틀을 고친 뒤 다시 만들 때는 그 셋을 지우고 돌린다.

**3. 만들기 (약 70초)** — 렌더 → 영상·음악·표지 → 자막 → 기계 검사 → 장면표본 한 장 → 올릴 파일 모으기

```bash
node scripts/weekly-shorts/make-episode.mjs --stamp=2026-09-28 --ep=5 --fetch
```

- 렌더가 글꼴·겹침(원·라벨 상자·세로선·번호 원·주가 선·시가 이름표)·줄 폭·글자 자리(0.1초 간격)를 재고, 어긋나면 멈춘다.
- 16회차부터 겉모습은 «오려 붙인 종이»(지침 5-0). 바탕색은 날짜로, 주간 시가 선은 모든 회차에 저절로 들어간다 — 매니페스트에 적을 것은 없다.
- **배경음악(2026-12-25 사용자 결정):** 17회차는 1번 «킥만 작게», 18회차는 2번 «낮은 쿵», 19회차부터는 정해 주실 때까지 원래 곡. 회차 번호로 저절로 들어간다(`make-episode.mjs` 의 `BGM`). 18회차까지 나가면 앞으로 쓸 곡을 여쭙는다.
- 기계 검사 134건(약 10초): 원본 재수집, **두 번째 출처(CNBC)**, 과거 분포(1시간봉 재수집), 사건·캘린더, 자막,
  **영상 파일**(길이·소리 크기·검은 프레임·첫 프레임·표지), **발행문구**(숫자·정답 노출·금지 표현·면책·설명란).
- 사람은 `out/ep<N>/장면표본.png` **한 장만** 본다.

**4. 올리기**

```bash
node scripts/weekly-shorts/publish-episode.mjs --stamp=2026-09-28 --ep=5 --confirm
```

공개 주소용 브랜치(파일 5개) → 유튜브(영상·자막) → 인스타 → 고정 댓글. 고정은 스튜디오에서 한 번 누른다.
공개 주소 반영을 최대 15분 기다리므로 **이 단계에서 `long-running-work` 스킬을 부르고**, 백그라운드로 돌리며 단계 줄(`·`)과 오류만 감시한다
(`... --confirm 2>&1 | tee out/ep<N>/publish.log | grep --line-buffered -E "^·|✖|오류|Error|완료|https"`).
`--confirm` 없이 돌리면 무엇을 올릴지 보여 주기만 한다.
**틱톡(16회차부터, 2026-12-25 대표 지시 — 유튜브 · 인스타 · 틱톡 세 곳):** 크롬으로 틱톡 스튜디오에서 올린다. 순서는
`../backtest-reels/docs/작업 파이프라인.md` 4-3 의 3절. 글은 인스타 캡션(`out/ep<N>/live/…/caption.txt`) 그대로, 표지는 `cover_ep<N>.png`,
해시태그 5개는 「# 해시태그」 단추로 하나씩. 유튜브 댓글 고정과 댓글 허용 범위(구독자 및 회원 · 1일)도 크롬 스튜디오에서 한다.
공개 주소는 기다리지 말고 앞에 `PAGES_BASE_URL=https://raw.githubusercontent.com/dreamerstar88-ui/luckyon-briefing/claude/live` 를 붙여 돌린다.
올린 뒤에는 `node scripts/weekly-shorts/check-published.mjs --ep=<N> --stamp=<월요일>` 로 공개 상태(유튜브 공개·자막·댓글, 인스타 캡션 글자 대조)를 따로 조회한다.

## 하지 않는 것

- 검증 에이전트 — 4회차에 두 번 56분 · 94만 토큰. 그 일은 전부 기계 검사로 옮겼다
- 그림 여러 장 열어 보기 — 장면표본 한 장
- 정한 것 다시 묻기, 대표 말을 내 해석으로 바꾸기

## 막히면

| 막힘 | 할 일 |
|---|---|
| 유튜브 인증 만료(7일마다) | `backtest-reels` 에서 `node --env-file="C:/Users/PSJ_1/.claude/SJ PARK Project/api-keys/keys.env" scripts/authorize-youtube.mjs` → 대표님이 브라우저에서 허용. 회차가 7~8일 간격이라 **거의 매주 걸린다** — `publish-episode` 가 시작할 때 발급일을 보고 7일째면 아무것도 올리기 전에 멈춘다(9회차부터). 미리보기(`--confirm` 없이)에 남은 날짜가 찍히니 **만들기 전에 미리보기부터** 돌려 대표님께 주소를 먼저 드린다 |
| 이미 올린 영상의 자막 고치기 | `node scripts/weekly-shorts/update-caption.mjs --video=<번호> --lang=en --file=<srt>` (미리보기) → `--confirm`. 새 자막을 더하지 않고 같은 자막을 바꾼다. 9회차에 8회차 영어 자막(pre-market→after hours·섞인 한국어 2줄)을 이렇게 고쳤다 |
| 유튜브 하루 한도(quotaExceeded) | 한국시간 오후 4시 뒤 `--only=captions,comment --confirm` |
| 인스타가 공개 주소를 못 받음 | `publish-episode` 가 15분까지 기다린다. 그래도 안 되면 GitHub Pages 배포를 본다 |
| 인스타 토큰 | `~/.secrets/luckyon-ig.env` (keys.env 가 아니다) |
| 야후 자료 빈칸 | 일요일 첫 10분·매일 자정 첫 5분이 없다. 검사 [1-2] 가 CNBC 로 대조해 정답이 바뀌는지 본다 |
| 휴장일이 낀 주(추수감사절 등) | **«휴장»은 주식시장 얘기다 — 나스닥100 선물은 그날도 거래한다**(추수감사절 목 00:00~13:00 · 18:00~). 대표님께는 «주식시장 휴장, 선물은 거래»로 갈라 말한다(12회차에 «휴장인데 봉이 있다는 게 무슨 말이냐» 질문을 받음). 야후가 그 선물 봉을 통째로 안 주면(12회차 342봉) 대표 결정 «채워야지 cnbc로 채워줘»(2026-11-28)대로 매니페스트 `window.gap_fill`({source:'cnbc', from_et, to_et, count, reason})로 빈 봉만 CNBC 로 채운다 — `--fetch` 로 만들면 받는 단계가 같은 봉을 자료 파일에도 넣는다(`src:'cnbc'` · 2026-12-25부터). `window.closed_days`(정규장 음영 안 칠함 · 하루 최소 1개 셈에서 뺌) · `early_close`(음영 끊는 시각)도 적는다. 단축 마감 날은 창 끝을 그 마감 봉(예: 13:00)으로 둔다 |
| 캘린더 항목 값이 비어 있음 | FXStreet 에 항목은 있는데 실제·예상·직전값이 null 이면(12회차 소비자신뢰지수) 사건에 `cal_missing`(사유 · 통신사 2곳 이상 {name, utc, url})을 적는다. 검사 [5] 가 그때만 경고로 넘긴다 |
