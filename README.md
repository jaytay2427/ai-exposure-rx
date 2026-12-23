# AI 노출 처방전

치과·학원·프랜차이즈 가맹 본사에서 마케팅을 혼자 맡은 사람이, 월요일 아침에 "AI 검색에서 우리가 왜 경쟁사보다 덜 추천되는지, 이번 주에 무엇부터 고칠지"를 5분 안에 정하려고 여는 화면입니다. 지금은 ChatGPT·Gemini·네이버에 직접 질문을 몇 개 넣어 보고 감으로 판단합니다. AI 노출 처방전은 [GenRank.com](https://www.genrank.com)이 매주 여러 AI 서비스에서 측정한 결과로 순위 변화, AI별 빈칸, 경쟁사만 인용된 출처 사이트를 한 장에 모아 줍니다.

출처: GenRank.com

## 화면

- **첫 화면**: 브랜드 이름이나 홈페이지 주소로 찾기. 예시 브랜드 칩과, API 없이 보는 예시 데이터(`/b/sample`)
- **처방전** (`/b/{브랜드 slug}`)
  - 순위 카드: 기준 카테고리(가장 세부인 업종 가운데 가장 많이 언급된 곳)의 순위/전체, 지난주 대비 변화, 4주 추이(방법론 major 버전이 바뀌면 선을 끊음)
  - 이번 주 할 일(최대 3개): 우리만 0이거나 가장 뒤진 AI 서비스 → 출처 갭 → 순위가 낮은 지역 순으로, 아래 데이터에서 규칙으로 만들고, 문장마다 근거 숫자와 API 경로를 펼쳐 볼 수 있음
  - AI 서비스별 언급: 우리 + 경쟁 상위 3곳 × AI 서비스. 경쟁사는 언급됐는데 우리만 0인 칸을 빨간색으로
  - 출처 갭: 경쟁사와 함께 인용됐는데 우리는 없거나 뚜렷이 적은 사이트(경쟁사 자신의 홈페이지는 뺌)
  - 지역 순위, 우리가 언급된 상위 질문
- **질문 보기** (`/b/{브랜드 slug}/q/{질문 slug}`): 상위 질문 하나에 AI 서비스마다 실제로 어떻게 답했는지. 우리 이름 표시, 함께 나온 브랜드, 근거로 단 사이트
- **주간 변화 받기**: 브랜드별 RSS(`/b/{브랜드 slug}/rss.xml`)와 공유 카드 이미지(`/b/{브랜드 slug}/card.png`, 메신저 링크 미리보기로도 쓰임)
- 모든 화면 바닥: `출처: GenRank.com · 측정 주 · 방법론 버전`

앱이 계산한 값(할 일, 빈칸, 출처 갭, 비율)에는 "AI 노출 처방전 계산" 표시를 붙여 GenRank.com의 값과 나눕니다. 화면의 숫자는 AI 답변에 언급된 횟수이며 서비스 품질의 순위가 아닙니다.

## 쓰는 GenRank.com API (v2)

| 화면 | 경로 |
|---|---|
| 찾기 | `GET /entities/search?q=` 또는 `?domain=` |
| 순위·추이·지역·질문·우리 출처 | `GET /entities/{id}/overview` |
| AI별 언급 | `GET /categories/{key}/matrix?pin={id}` |
| 출처 갭 | `GET /categories/{key}/graph` (`sources.links`: 도메인 → 브랜드) |
| 경쟁사 홈페이지 가려내기 | `GET /entities/search?domain=` |
| 지역 이름 | `GET /regions` |
| 질문별 AI 답변 원문 | `GET /questions/{slug}/results` |
| 측정 주 확인 | `GET /runs` (1시간에 한 번) |

처방전 한 장 = overview 1 + matrix 1 + graph 1 + regions 1 = 4건, 출처 갭에 종류를 모르는 사이트가 있으면 주인 확인 최대 3건. 질문 보기는 여기에 results 1건을 더합니다. RSS와 공유 카드는 처방전과 같은 캐시를 씁니다. 완성된 화면·RSS·카드는 CDN과 서버에 한 시간 저장해 두고 다시 쓰므로, 같은 브랜드를 여러 번 열어도 API를 부르지 않습니다. 일부를 못 읽은 화면은 1분만 저장합니다. 한 번 받은 값은 1시간 동안 다시 묻지 않고, 그 뒤 같은 측정 주 안에서는 서버 캐시와 ETag(`If-None-Match` → 304)로 다시 쓰고, `/runs`에서 새 주가 `completed`가 되면 캐시를 비웁니다.

## 구조

```
app/page.tsx            첫 화면
app/search/page.tsx     찾기 결과
app/b/[id]/page.tsx     처방전 (서버에서 API 호출)
lib/genrank/client.ts   API 호출은 이 파일 한 곳. 키는 서버 환경 변수 GENRANK_API_KEY
lib/genrank/cache.ts    주 단위 캐시(ETag 저장, 측정 주가 바뀌면 비움)
lib/genrank/types.ts    API 문서의 응답 형태
lib/rx/gaps.ts          AI 빈칸·출처 갭·순위 변화·할 일 규칙 (순수 함수)
lib/rx/prescription.ts  처방전 한 장 조립
lib/rx/question.ts      질문별 AI 답변 정리 (순수 함수)
lib/rx/rss.ts           주간 변화 RSS (순수 함수)
fixtures/sample.ts      가상의 예시 데이터(실제 측정값 아님)
```

오류 처리: 지수에 없는 브랜드(404), 병합된 브랜드(301 → 새 주소로 이동), 제외된 브랜드(410), 요청 한도(429), 일시 장애(503), 늦은 응답(`X-GenRank-Stale`이면 계산 시각 표시), overview의 `partial`(못 읽은 부분 표시).

## 실행

```bash
npm ci
cp .env.example .env.local   # GENRANK_API_KEY=grk_... (서버에만 둔다)
npm run dev                  # http://localhost:3000 , 키 없이도 /b/sample 은 열림
npm test                     # 규칙 함수·캐시 단위 테스트
```

배포: AWS Amplify(`amplify.yml`). 키는 콘솔 환경 변수에만 넣습니다. `SITE_URL`에 배포 주소를 넣으면 RSS와 공유 카드의 절대 주소에 씁니다(비우면 요청이 들어온 주소).

## 개인정보

로그인과 이메일 수집이 없습니다. 사용자가 넣는 값은 브랜드 이름뿐입니다.

## AI 도구 사용

코드 작성에 Claude Code(Anthropic)를 사용했습니다.

## 라이선스

MIT. 공유 카드의 글꼴은 [Pretendard](https://github.com/orioncactus/pretendard) 1.3.9이며 SIL Open Font License 1.1을 따릅니다(`assets/fonts/LICENSE.txt`). 화면에 보이는 데이터의 출처는 GenRank.com이며, GenRank.com 데이터 이용 조건(https://www.genrank.com/terms#data-license)을 따릅니다.
