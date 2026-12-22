import type { CategoryGraphResponse, CategoryMatrixResponse, EntityOverviewResponse } from "@/lib/genrank/types";
import { latestCompletedWeek } from "@/lib/genrank/cache";
import {
  type Action,
  type GridRow,
  type RankChange,
  type RankedCategory,
  type SourceGap,
  pickCategory,
  rankChange,
  rivalsFromMatrix,
  sourceGaps,
  surfaceGaps,
  surfaceGrid,
  trendSegments,
  weeklyActions,
} from "./gaps";
import type { Surface, TrendPoint } from "@/lib/genrank/types";

/** 화면에 보여 주는 상위 질문 수 */
export const TOP_QUESTIONS = 10;

/** 처방전 한 장에 필요한 값을 모은다(순수 함수). 못 읽은 부분은 missing에 이름을 남긴다 */
export type Prescription = {
  entity: { id: string; slug: string; name: string; website: string | null };
  category: RankedCategory | null;
  rank: RankChange | null;
  trend: TrendPoint[][];
  points: TrendPoint[];
  grid: { surfaces: Surface[]; rows: GridRow[] } | null;
  sources: SourceGap[] | null;
  regions: { region: string; category: string; rank: number; week: string }[];
  questions: { slug: string; text: string; inclusion: number }[];
  actions: Action[];
  week: string | null;
  methodology: string | null;
  missing: string[];
};

export function buildPrescription(
  overview: EntityOverviewResponse,
  matrix: CategoryMatrixResponse | null,
  graph: CategoryGraphResponse | null,
): Prescription {
  const id = overview.entity.id;
  const category = pickCategory(overview.categories);
  const trendPoints = category ? (overview.trend.find((t) => t.category.key === category.key)?.points ?? []) : [];
  const rank = rankChange(trendPoints);
  const rivals = matrix ? rivalsFromMatrix(matrix, id) : [];
  const sGaps = matrix ? surfaceGaps(matrix, id) : [];
  const srcGaps = graph ? sourceGaps(graph, overview.sources, id, rivals) : null;
  const catName = new Map(overview.categories.map((c) => [c.key, c.name_ko]));

  const missing = [...overview.partial];
  if (category && !matrix) missing.push("matrix");
  if (category && !graph) missing.push("graph");

  return {
    entity: { id, slug: overview.entity.slug, name: overview.entity.name, website: overview.entity.website },
    category,
    rank,
    trend: trendSegments(trendPoints),
    points: trendPoints,
    grid: matrix ? surfaceGrid(matrix, id) : null,
    sources: srcGaps,
    regions: overview.regions
      .map((r) => ({ region: r.region_slug, category: catName.get(r.category_key) ?? r.category_key, rank: r.rank, week: r.week_start }))
      .sort((a, b) => a.rank - b.rank),
    questions: overview.questions.slice(0, TOP_QUESTIONS).map((q) => ({ slug: q.slug, text: q.text, inclusion: q.inclusion_rate_4w })),
    actions: category ? weeklyActions({ categoryKey: category.key, ourId: id, surfaceGaps: sGaps, sourceGaps: srcGaps ?? [], rank }) : [],
    week: latestCompletedWeek(overview.runs) ?? rank?.week ?? null,
    methodology: (overview.meta.methodology_version as string | undefined) ?? rank?.methodology ?? null,
    missing,
  };
}
