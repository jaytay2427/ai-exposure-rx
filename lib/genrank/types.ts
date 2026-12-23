/**
 * GenRank.com API v2 응답 형태 (문서 v2.11.1 기준). 화면에서 쓰는 필드만 적는다.
 * 문서에 형태가 적히지 않은 meta는 아는 필드만 선택으로 둔다.
 */

export type Meta = {
  generated_at?: string;
  methodology_version?: string;
  [key: string]: unknown;
};

export type GeoMode = "city" | "metro" | "country";

export type CategoryRef = {
  key: string;
  name_ko: string;
  name_en: string;
  level: number;
  geo_mode: GeoMode;
};

export type ScoreSummary = {
  inclusion_rate_4w: number;
  trials_4w: number;
  mentions_4w: number;
  questions: number;
};

export type SearchEntity = {
  id: string;
  slug: string;
  name: string;
  type: string;
  aliases: string[];
  website: string | null;
  region_id: string | null;
  parent_entity_id: string | null;
  categories: CategoryRef[];
  score_summary: ScoreSummary | null;
  match?: { kind: "exact" | "name" | "alias" | "sound" | "semantic" | "website" | "domain"; score: number };
};

export type EntitySearchResponse = { meta: Meta; entities: SearchEntity[] };

export type SourceType = "portal" | "social" | "community" | "directory" | "shopping" | "media" | "reference" | "public" | "other";

export type ModelCell = { model_id: string; trials: number; mentions: number; mean_rank?: number | null; cited?: number | null };

export type OverviewQuestion = {
  slug: string;
  text: string;
  status: "active" | "retired";
  from_week: string;
  to_week: string;
  inclusion_rate_4w: number;
  mean_rank: number | null;
  models: ModelCell[];
};

export type Run = {
  id: string;
  week_start: string;
  scope: "national" | "regional";
  language: "ko" | "en" | null;
  trigger_type: string;
  status: "running" | "completed" | "failed";
  questions_total: number;
  questions_completed: number;
  started_at: string | null;
  completed_at: string | null;
};

export type TrendPoint = { week_start: string; methodology_version: string; rank: number; total: number };

export type EntityOverviewResponse = {
  meta: Meta;
  entity: SearchEntity & { description: string | null };
  categories: (CategoryRef & { rank: number; total: number; score: number; mentions_4w: number; questions: number })[];
  questions: OverviewQuestion[];
  co_mentions: { id: string; slug: string; name: string; answers: number; questions: number; surfaces: number }[];
  sources: { domain: string; type: string; answers: number; questions: number; surfaces: number }[];
  regions: { region_id: string; region_slug: string; category_key: string; question_id: string; rank: number; score: number; week_start: string }[];
  trend: { category: CategoryRef; points: TrendPoint[] }[];
  runs: Run[];
  partial: string[];
};

export type Surface = { model_id: string; name: string; role: "scored" | "observed"; weight: number };

export type MatrixRow = {
  id: string;
  slug: string;
  name: string;
  rank: number | null;
  pinned: boolean;
  cells: { model_id: string; trials: number; mentions: number }[];
  total: { trials: number; mentions: number };
};

export type CategoryMatrixResponse = {
  meta: Meta;
  category: CategoryRef;
  window: { from_week: string; to_week: string };
  surfaces: Surface[];
  rows: MatrixRow[];
};

export type CategoryGraphResponse = {
  meta: Meta;
  category: CategoryRef;
  window: { from_week: string; to_week: string; weeks: number };
  nodes: { id: string; slug: string; name: string; rank: number; answers: number }[];
  edges: { a: string; b: string; answers: number; questions: number; surfaces: number }[];
  sources: {
    domains: { domain: string; type: string; answers: number }[];
    entities: { id: string; slug: string; name: string; rank: number }[];
    links: { domain: string; entity_id: string; answers: number }[];
  };
};

export type CategoryCitationsResponse = {
  meta: Meta;
  category: CategoryRef;
  week_start: string | null;
  weeks: string[];
  answers: { model_id: string; asked: number; answers: number; cited_answers: number }[];
  domains: {
    domain: string;
    type: SourceType;
    responses: number;
    questions: number;
    models: number;
    urls: { url: string; title: string; responses: number }[];
  }[];
};

/** GET /questions/{slug}/results — 질문 하나의 AI별 답변 원문. NULL일 수 있다고 적힌 칸은 null을 허용한다 */
export type QuestionResponse = {
  model_id: string;
  measured_at: string;
  week_start: string;
  response_text: string | null;
  entities: { id: string; slug: string; name: string; rank: number | null; role: string }[];
  citations: { url: string; domain: string; title: string | null; type: string | null }[];
  status: "ok" | "empty" | "failed";
};

export type QuestionResultsResponse = {
  meta: Meta;
  question: { id: string; slug: string; text: string; status: "active" | "retired" };
  week_start: string;
  methodology_version: string;
  models: { model_id: string; name: string; provider: string; weight: number; web_search: boolean }[];
  responses: QuestionResponse[];
  cells_4w: { from_week: string; to_week: string; cells: (ModelCell & { entity_id: string })[] };
  entities: { id: string; slug: string; name: string }[];
};

/** GET /regions — 지역 이름 */
export type RegionsResponse = { meta: Meta; regions: { id: string; slug: string; level: string; parent_id: string | null; name_ko: string }[] };

export type RunsResponse = { meta: Meta; runs: Run[] };

export type ApiErrorBody = { error: string; code: string; redirected_to?: { id: string; slug: string } };
