import type { CategoryGraphResponse, CategoryMatrixResponse, EntityOverviewResponse, RegionsResponse } from "@/lib/genrank/types";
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
  weakSurfaces,
  weeklyActions,
} from "./gaps";
import type { Surface, TrendPoint } from "@/lib/genrank/types";

/** 화면에 보여 주는 출처 갭 수 */
export const SOURCE_ROWS = 5;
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
  extra: { regions?: RegionsResponse | null; rivalSites?: ReadonlySet<string> } = {},
): Prescription {
  const id = overview.entity.id;
  const category = pickCategory(overview.categories);
  const trendPoints = category ? (overview.trend.find((t) => t.category.key === category.key)?.points ?? []) : [];
  const rank = rankChange(trendPoints);
  const rivals = matrix ? rivalsFromMatrix(matrix, id) : [];
  const sGaps = matrix ? surfaceGaps(matrix, id) : [];
  const srcGaps = graph ? sourceGaps(graph, overview.sources, id, rivals, SOURCE_ROWS, extra.rivalSites) : null;

  const regions = regionRanks(overview, extra.regions ?? null);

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
    regions,
    questions: overview.questions.slice(0, TOP_QUESTIONS).map((q) => ({ slug: q.slug, text: q.text, inclusion: q.inclusion_rate_4w })),
    actions: category ? weeklyActions({ categoryKey: category.key, ourId: id, surfaceGaps: sGaps, weakSurfaces: matrix ? weakSurfaces(matrix, id) : [], sourceGaps: srcGaps ?? [], regions: regions.filter((r) => r.category === category.name_ko), rank, unread: !matrix || !graph }) : [],
    week: latestCompletedWeek(overview.runs) ?? rank?.week ?? null,
    methodology: (overview.meta.methodology_version as string | undefined) ?? rank?.methodology ?? null,
    missing,
  };
}

/** 지역 순위: 한글 지역 이름, 지역·업종마다 가장 좋은 순위 하나. 브랜드의 전국 카테고리에 없는 업종은 다른 업종으로 잡힌 것이라 뺀다 */
function regionRanks(overview: EntityOverviewResponse, list: RegionsResponse | null): Prescription["regions"] {
  const catName = new Map(overview.categories.map((c) => [c.key, c.name_ko]));
  const byId = new Map((list?.regions ?? []).map((r) => [r.id, r]));
  const name = (id: string, slug: string) => {
    const r = byId.get(id);
    if (!r) return slug;
    const parent = r.parent_id ? byId.get(r.parent_id) : undefined;
    return parent ? `${parent.name_ko} ${r.name_ko}` : r.name_ko;
  };
  const best = new Map<string, Prescription["regions"][number]>();
  for (const r of [...overview.regions].sort((a, b) => a.rank - b.rank)) {
    const category = catName.get(r.category_key);
    const key = `${r.region_id}:${r.category_key}`;
    if (category && !best.has(key)) best.set(key, { region: name(r.region_id, r.region_slug), category, rank: r.rank, week: r.week_start });
  }
  return [...best.values()];
}
