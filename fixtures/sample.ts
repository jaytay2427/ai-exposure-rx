import type {
  CategoryCitationsResponse,
  CategoryGraphResponse,
  CategoryMatrixResponse,
  EntityOverviewResponse,
  QuestionResultsResponse,
} from "@/lib/genrank/types";

/**
 * 예시 데이터. GenRank.com API 문서의 응답 형태를 따라 만든 가상의 값이다.
 * 실제 측정값이 아니고, 브랜드 이름도 지어낸 것이다. 화면에는 "예시 데이터"로 크게 표시한다.
 * 테스트와 키 없이 화면을 볼 때 쓴다.
 */

export const SAMPLE_ID = "sample";

const cat = { key: "sample-dental", name_ko: "치과(예시)", name_en: "Dental (sample)", level: 2, geo_mode: "city" as const };

const S = {
  gpt: "sample/chat-a",
  gem: "sample/chat-b",
  nav: "sample/chat-c",
  ppx: "sample/chat-d",
};

export const sampleMatrix: CategoryMatrixResponse = {
  meta: { methodology_version: "4.2" },
  category: cat,
  window: { from_week: "2026-11-29", to_week: "2026-12-20" },
  surfaces: [
    { model_id: S.gpt, name: "ChatGPT(예시)", role: "scored", weight: 0.3 },
    { model_id: S.gem, name: "Gemini(예시)", role: "scored", weight: 0.25 },
    { model_id: S.nav, name: "네이버 AI(예시)", role: "scored", weight: 0.25 },
    { model_id: S.ppx, name: "Perplexity(예시)", role: "observed", weight: 0 },
  ],
  rows: [
    row("r1", "가나치과", 1, [22, 18, 25, 9]),
    row("r2", "다라치과", 2, [19, 15, 20, 7]),
    row("r3", "마바치과", 3, [12, 9, 14, 0]),
    row("r4", "사아치과", 4, [10, 4, 11, 3]),
    { ...row(SAMPLE_ID, "예시치과", 7, [8, 0, 6, 0]), pinned: true },
  ],
};

function row(id: string, name: string, rank: number, mentions: number[]): CategoryMatrixResponse["rows"][number] {
  const trials = [40, 40, 40, 40];
  return {
    id,
    slug: id,
    name,
    rank,
    pinned: false,
    cells: [S.gpt, S.gem, S.nav, S.ppx].map((m, i) => ({ model_id: m, trials: trials[i], mentions: mentions[i] })),
    total: { trials: 160, mentions: mentions.reduce((a, b) => a + b, 0) },
  };
}

export const sampleGraph: CategoryGraphResponse = {
  meta: { methodology_version: "4.2" },
  category: cat,
  window: { from_week: "2026-11-29", to_week: "2026-12-20", weeks: 4 },
  nodes: [],
  edges: [],
  sources: {
    domains: [
      { domain: "place.example.com", type: "directory", answers: 31 },
      { domain: "cafe.example.com", type: "community", answers: 18 },
      { domain: "news.example.com", type: "media", answers: 9 },
      { domain: "blog.example.com", type: "portal", answers: 14 },
    ],
    entities: [],
    links: [
      { domain: "place.example.com", entity_id: "r1", answers: 12 },
      { domain: "place.example.com", entity_id: "r2", answers: 9 },
      { domain: "place.example.com", entity_id: "r3", answers: 5 },
      { domain: "cafe.example.com", entity_id: "r1", answers: 6 },
      { domain: "cafe.example.com", entity_id: "r2", answers: 4 },
      { domain: "news.example.com", entity_id: "r3", answers: 3 },
      { domain: "blog.example.com", entity_id: "r1", answers: 5 },
      { domain: "blog.example.com", entity_id: SAMPLE_ID, answers: 4 },
    ],
  },
};

export const sampleCitations: CategoryCitationsResponse = {
  meta: { methodology_version: "4.2" },
  category: cat,
  week_start: "2026-12-20",
  weeks: ["2026-12-20", "2026-12-13"],
  answers: [],
  domains: [],
};

export const sampleOverview: EntityOverviewResponse = {
  meta: { methodology_version: "4.2", generated_at: "2026-12-21T00:00:00Z" },
  entity: {
    id: SAMPLE_ID,
    slug: SAMPLE_ID,
    name: "예시치과",
    type: "brand",
    aliases: [],
    website: "https://dental.example.com",
    region_id: null,
    parent_entity_id: null,
    categories: [cat],
    score_summary: { inclusion_rate_4w: 0.09, trials_4w: 160, mentions_4w: 14, questions: 6 },
    description: "가상의 예시 브랜드",
  },
  categories: [
    { ...cat, rank: 7, total: 120, score: 3.1, mentions_4w: 14, questions: 6 },
    { key: "sample-health", name_ko: "의료(예시)", name_en: "Health (sample)", level: 1, geo_mode: "country", rank: 60, total: 800, score: 1.2, mentions_4w: 14, questions: 6 },
  ],
  questions: [
    {
      slug: "sample-q1",
      text: "강남에서 임플란트 잘하는 치과 추천해 줘(예시 질문)",
      status: "active",
      from_week: "2026-11-29",
      to_week: "2026-12-20",
      inclusion_rate_4w: 0.2,
      mean_rank: 4.5,
      models: [],
    },
    {
      slug: "sample-q2",
      text: "주말에도 진료하는 강남 치과 알려 줘(예시 질문)",
      status: "active",
      from_week: "2026-11-29",
      to_week: "2026-12-20",
      inclusion_rate_4w: 0.15,
      mean_rank: 3,
      models: [],
    },
  ],
  co_mentions: [],
  sources: [{ domain: "blog.example.com", type: "portal", answers: 4, questions: 2, surfaces: 2 }],
  regions: [{ region_id: "sample-gangnam", region_slug: "서울-강남(예시)", category_key: "sample-dental", question_id: "q", rank: 5, score: 2, week_start: "2026-12-20" }],
  trend: [
    {
      category: cat,
      points: [
        { week_start: "2026-11-29", methodology_version: "4.1", rank: 11, total: 118 },
        { week_start: "2026-12-06", methodology_version: "4.1", rank: 10, total: 119 },
        { week_start: "2026-12-13", methodology_version: "4.2", rank: 9, total: 120 },
        { week_start: "2026-12-20", methodology_version: "4.2", rank: 7, total: 120 },
      ],
    },
  ],
  runs: [
    {
      id: "sample-run",
      week_start: "2026-12-20",
      scope: "national",
      language: "ko",
      trigger_type: "schedule",
      status: "completed",
      questions_total: 100,
      questions_completed: 100,
      started_at: null,
      completed_at: null,
    },
  ],
  partial: [],
};

const sampleModels = sampleMatrix.surfaces.map((m) => ({ model_id: m.model_id, name: m.name, provider: "sample", weight: m.weight, web_search: true }));
const R: Record<string, string> = { r1: "가나치과", r2: "다라치과", r3: "마바치과", r4: "사아치과", [SAMPLE_ID]: "예시치과" };

function answer(model_id: string, text: string | null, ids: string[], sites: string[] = []): QuestionResultsResponse["responses"][number] {
  return {
    model_id,
    measured_at: "2026-12-20T03:00:00Z",
    week_start: "2026-12-20",
    response_text: text,
    entities: ids.map((id, i) => ({ id, slug: id, name: R[id], rank: i + 1, role: "answer" })),
    citations: sites.map((d) => ({ url: `https://${d}/sample`, domain: d, title: `${d} 예시 글`, type: null })),
    status: text === null ? "empty" : "ok",
  };
}

function results(slug: string, responses: QuestionResultsResponse["responses"], ourMentions: number[]): QuestionResultsResponse {
  const q = sampleOverview.questions.find((x) => x.slug === slug)!;
  return {
    meta: { methodology_version: "4.2" },
    question: { id: slug, slug, text: q.text, status: "active" },
    week_start: "2026-12-20",
    methodology_version: "4.2",
    models: sampleModels,
    responses,
    cells_4w: {
      from_week: "2026-11-29",
      to_week: "2026-12-20",
      cells: sampleModels.map((m, i) => ({ model_id: m.model_id, entity_id: SAMPLE_ID, trials: 4, mentions: ourMentions[i] })),
    },
    entities: Object.entries(R).map(([id, name]) => ({ id, slug: id, name })),
  };
}

/** 질문별 AI 답변(가상의 글) */
export const sampleQuestionResults: Record<string, QuestionResultsResponse> = {
  "sample-q1": results(
    "sample-q1",
    [
      answer(
        S.gpt,
        "강남에서 임플란트 상담을 많이 하는 곳으로는 다음이 자주 언급됩니다.\n\n1. **가나치과** - 상담 후기가 많습니다.\n2. **예시치과** - 야간 진료를 합니다.\n3. **다라치과** - 역에서 가깝습니다.\n\n방문 전에 비용과 보증 기간을 직접 확인해 보세요.",
        ["r1", SAMPLE_ID, "r2"],
        ["place.example.com", "blog.example.com"],
      ),
      answer(S.gem, "후기가 많은 곳은 가나치과, 마바치과입니다. 두 곳 모두 지도 서비스에서 진료 시간을 볼 수 있습니다.", ["r1", "r3"], ["place.example.com", "news.example.com"]),
      answer(S.nav, "강남역 근처에서는 다라치과와 가나치과, 예시치과가 많이 검색됩니다.", ["r2", "r1", SAMPLE_ID], ["cafe.example.com"]),
      answer(S.ppx, null, []),
    ],
    [2, 0, 2, 0],
  ),
  "sample-q2": results(
    "sample-q2",
    [
      answer(S.gpt, "토요일에 진료하는 곳은 예시치과와 사아치과입니다. 공휴일 일정은 전화로 확인하세요.", [SAMPLE_ID, "r4"], ["blog.example.com"]),
      answer(S.gem, "다라치과가 토요일 오후까지 진료합니다.", ["r2"], ["place.example.com"]),
      answer(S.nav, "가나치과, 다라치과가 주말 진료로 소개되어 있습니다.", ["r1", "r2"], ["cafe.example.com", "place.example.com"]),
      answer(S.ppx, "사아치과가 일요일 격주 진료를 합니다.", ["r4"], []),
    ],
    [2, 0, 1, 0],
  ),
};
