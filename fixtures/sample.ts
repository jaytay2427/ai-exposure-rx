import type {
  CategoryCitationsResponse,
  CategoryGraphResponse,
  CategoryMatrixResponse,
  EntityOverviewResponse,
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
