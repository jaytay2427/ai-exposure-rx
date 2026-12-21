import type {
  CategoryGraphResponse,
  CategoryMatrixResponse,
  EntityOverviewResponse,
  Surface,
  TrendPoint,
} from "@/lib/genrank/types";

/**
 * 처방 규칙. 모두 순수 함수라 고정 응답(fixtures)으로 단위 테스트한다.
 * 여기서 나온 값(비율, 빈칸, 할 일)은 GenRank.com의 결론이 아니라 이 앱이 계산한 것이다.
 * 화면에는 "AI 노출 처방전 계산"으로 따로 표시한다.
 */

export type RankedCategory = EntityOverviewResponse["categories"][number];

/** 처방전의 기준 카테고리: 실제로 언급된 곳 가운데 순위 비율(rank/total)이 가장 좋은 곳. 같으면 언급이 많은 곳 */
export function pickCategory(categories: RankedCategory[]): RankedCategory | null {
  const named = categories.filter((c) => c.total > 0 && c.mentions_4w > 0);
  const pool = named.length ? named : categories.filter((c) => c.total > 0);
  if (!pool.length) return null;
  return [...pool].sort((a, b) => a.rank / a.total - b.rank / b.total || b.mentions_4w - a.mentions_4w)[0];
}

export type Rival = { id: string; name: string; rank: number | null };

/** 매트릭스에서 우리를 뺀 상위 n곳 */
export function rivalsFromMatrix(matrix: CategoryMatrixResponse, ourId: string, n = 3): Rival[] {
  return matrix.rows
    .filter((r) => !isUs(r, ourId))
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity))
    .slice(0, n)
    .map((r) => ({ id: r.id, name: r.name, rank: r.rank }));
}

function isUs(row: { id: string; slug: string }, ourId: string): boolean {
  return row.id === ourId || row.slug === ourId;
}

export type GridCell = { model_id: string; mentions: number; trials: number; onlyUsZero: boolean };
export type GridRow = { id: string; name: string; rank: number | null; us: boolean; cells: GridCell[] };

/**
 * AI별 빈칸 표: 행은 우리 + 경쟁 상위 3곳, 열은 surface.
 * onlyUsZero: 우리 칸이 0인데 경쟁 3곳 가운데 한 곳이라도 그 AI에서 언급된 칸(빨간색)
 */
export function surfaceGrid(matrix: CategoryMatrixResponse, ourId: string): { surfaces: Surface[]; rows: GridRow[] } {
  const ours = matrix.rows.find((r) => isUs(r, ourId));
  const rivals = rivalsFromMatrix(matrix, ourId).map((r) => matrix.rows.find((x) => x.id === r.id)!);
  const rivalHit = (modelId: string) => rivals.some((r) => (r.cells.find((c) => c.model_id === modelId)?.mentions ?? 0) > 0);
  const toRow = (row: CategoryMatrixResponse["rows"][number], us: boolean): GridRow => ({
    id: row.id,
    name: row.name,
    rank: row.rank,
    us,
    cells: matrix.surfaces.map((s) => {
      const c = row.cells.find((x) => x.model_id === s.model_id);
      const mentions = c?.mentions ?? 0;
      return { model_id: s.model_id, mentions, trials: c?.trials ?? 0, onlyUsZero: us && mentions === 0 && rivalHit(s.model_id) };
    }),
  });
  return {
    surfaces: matrix.surfaces,
    rows: [...(ours ? [toRow(ours, true)] : []), ...rivals.map((r) => toRow(r, false))],
  };
}

export type SurfaceGap = { model_id: string; name: string; trials: number; rivalMentions: number; rivals: string[] };

/** 우리만 0인 AI 서비스. 경쟁사 언급이 많은 순 */
export function surfaceGaps(matrix: CategoryMatrixResponse, ourId: string): SurfaceGap[] {
  const grid = surfaceGrid(matrix, ourId);
  const us = grid.rows.find((r) => r.us);
  if (!us) return [];
  const rivals = grid.rows.filter((r) => !r.us);
  return matrix.surfaces
    .map((s, i) => {
      if (!us.cells[i].onlyUsZero) return null;
      const hits = rivals.filter((r) => r.cells[i].mentions > 0);
      return {
        model_id: s.model_id,
        name: s.name,
        trials: us.cells[i].trials,
        rivalMentions: hits.reduce((n, r) => n + r.cells[i].mentions, 0),
        rivals: hits.map((r) => r.name),
      };
    })
    .filter((g): g is SurfaceGap => g !== null)
    .sort((a, b) => b.rivalMentions - a.rivalMentions);
}

export type SourceGap = { domain: string; type: string; rivalAnswers: number; rivals: string[] };

/**
 * 출처 갭: 카테고리 답변에서 경쟁사와 함께 인용된 도메인 가운데, 우리와 이어진 흐름도 없고
 * 우리 overview의 sources에도 없는 곳. 경쟁사 쪽 답변 수가 많은 순.
 */
export function sourceGaps(
  graph: CategoryGraphResponse,
  ourSources: { domain: string }[],
  ourId: string,
  rivals: Rival[],
  limit = 5,
): SourceGap[] {
  const ourEntityIds = new Set([ourId, ...graph.sources.entities.filter((e) => e.slug === ourId).map((e) => e.id)]);
  const ourDomains = new Set(ourSources.map((s) => normDomain(s.domain)));
  for (const l of graph.sources.links) if (ourEntityIds.has(l.entity_id)) ourDomains.add(normDomain(l.domain));
  const rivalIds = new Map(rivals.map((r) => [r.id, r.name]));
  const typeOf = new Map(graph.sources.domains.map((d) => [normDomain(d.domain), d.type]));

  const byDomain = new Map<string, SourceGap>();
  for (const l of graph.sources.links) {
    const name = rivalIds.get(l.entity_id);
    const d = normDomain(l.domain);
    if (!name || ourDomains.has(d) || l.answers <= 0) continue;
    const g = byDomain.get(d) ?? { domain: d, type: typeOf.get(d) ?? "other", rivalAnswers: 0, rivals: [] };
    g.rivalAnswers += l.answers;
    if (!g.rivals.includes(name)) g.rivals.push(name);
    byDomain.set(d, g);
  }
  return [...byDomain.values()]
    .sort((a, b) => b.rivals.length - a.rivals.length || b.rivalAnswers - a.rivalAnswers || a.domain.localeCompare(b.domain))
    .slice(0, limit);
}

export function normDomain(d: string): string {
  return d.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
}

export type RankChange = { rank: number; total: number; previous: number | null; delta: number | null; week: string; methodology: string };

/**
 * 마지막 주와 그 전 주의 순위 변화. 방법론 major 버전이 다르면 비교하지 않는다(delta null).
 * delta > 0 이면 순위가 올랐다(숫자가 작아짐).
 */
export function rankChange(points: TrendPoint[]): RankChange | null {
  const sorted = [...points].sort((a, b) => a.week_start.localeCompare(b.week_start));
  const last = sorted.at(-1);
  if (!last) return null;
  const prev = sorted.at(-2);
  const comparable = prev && major(prev.methodology_version) === major(last.methodology_version);
  return {
    rank: last.rank,
    total: last.total,
    previous: comparable ? prev.rank : null,
    delta: comparable ? prev.rank - last.rank : null,
    week: last.week_start,
    methodology: last.methodology_version,
  };
}

/** 꺾은선을 방법론 major 버전이 바뀌는 곳에서 끊는다 */
export function trendSegments(points: TrendPoint[]): TrendPoint[][] {
  const sorted = [...points].sort((a, b) => a.week_start.localeCompare(b.week_start));
  const segs: TrendPoint[][] = [];
  for (const p of sorted) {
    const cur = segs.at(-1);
    if (cur && major(cur[cur.length - 1].methodology_version) === major(p.methodology_version)) cur.push(p);
    else segs.push([p]);
  }
  return segs;
}

export function major(v: string): string {
  return (v ?? "").replace(/^v/i, "").split(".")[0];
}

export type Evidence = { label: string; path: string };
export type Action = { kind: "surface" | "source" | "keep"; title: string; why: string; evidence: Evidence[] };

const SOURCE_ADVICE: Record<string, string> = {
  directory: "이 사이트의 업체 정보·사진·리뷰 답글을 최신으로 정리하기",
  community: "이 커뮤니티에 실제 이용 후기가 올라올 수 있게 안내하기",
  media: "이 매체에 소개될 만한 소식(새 서비스·지역 활동)을 보도자료로 보내기",
  reference: "이 백과·위키 항목에 브랜드 정보가 사실대로 있는지 확인하기",
  portal: "이 포털의 블로그·카페·지식 서비스에 공식 설명 글을 올리기",
  social: "이 SNS에 공식 계정 소식을 꾸준히 올리기",
  shopping: "이 쇼핑·예약 페이지의 상품명과 설명을 정리하기",
  public: "이 공공 사이트에 등록된 업체 정보가 맞는지 확인하기",
  other: "이 사이트에 브랜드가 소개된 글이 있는지 찾아 정보를 고치기",
};

function surfaceAdvice(name: string): string {
  const n = name.toLowerCase();
  if (/gemini|google|구글/.test(n)) return "구글 비즈니스 프로필과 홈페이지 구조화 데이터(schema.org) 점검하기";
  if (/naver|네이버|clova|cue/.test(n)) return "네이버 플레이스·블로그에 서비스와 지역 정보 정리하기";
  if (/perplexity|퍼플렉시티/.test(n)) return "인용되기 쉬운 자주 묻는 질문(FAQ) 페이지 만들기";
  if (/gpt|openai|chatgpt/.test(n)) return "홈페이지에 서비스·지역·가격을 문장으로 분명히 적기";
  if (/claude|anthropic/.test(n)) return "홈페이지 소개 글을 사실 위주로 다듬기";
  return "홈페이지 주요 정보를 문장으로 정리하기";
}

/** 이번 주 할 일(최대 3개). 우리만 0인 AI 서비스를 먼저, 그다음 출처 갭 */
export function weeklyActions(input: {
  categoryKey: string;
  ourId: string;
  surfaceGaps: SurfaceGap[];
  sourceGaps: SourceGap[];
  rank: RankChange | null;
}): Action[] {
  const { categoryKey, ourId } = input;
  const actions: Action[] = [];
  for (const g of input.surfaceGaps.slice(0, 2)) {
    actions.push({
      kind: "surface",
      title: `${g.name}: ${surfaceAdvice(g.name)}`,
      why: `최근 4주 ${g.name} 답변 ${g.trials}회에서 우리는 0회 언급, 경쟁 ${g.rivals.length}곳(${g.rivals.join(", ")})은 합계 ${g.rivalMentions}회 언급`,
      evidence: [{ label: "AI별 언급 횟수", path: `/categories/${categoryKey}/matrix?pin=${ourId}` }],
    });
  }
  for (const g of input.sourceGaps) {
    if (actions.length >= 3) break;
    actions.push({
      kind: "source",
      title: `${g.domain}: ${SOURCE_ADVICE[g.type] ?? SOURCE_ADVICE.other}`,
      why: `경쟁 ${g.rivals.length}곳(${g.rivals.join(", ")})과 함께 ${g.rivalAnswers}개 답변에 인용됐지만 우리와 함께 인용된 기록은 없음`,
      evidence: [
        { label: "출처→브랜드 흐름", path: `/categories/${categoryKey}/graph` },
        { label: "우리 답변의 출처", path: `/entities/${ourId}/overview` },
      ],
    });
  }
  if (!actions.length) {
    actions.push({
      kind: "keep",
      title: "이번 주에는 우리만 빠진 AI 서비스나 출처가 보이지 않아요: 상위 질문의 실제 답변을 읽고 설명이 맞는지 확인하기",
      why: input.rank ? `이번 주 ${input.rank.rank}/${input.rank.total}위` : "순위 정보 없음",
      evidence: [{ label: "상위 질문", path: `/entities/${ourId}/overview` }],
    });
  }
  return actions.slice(0, 3);
}

/** 언급/시도 비율(%). 앱 계산값이라 화면에 표시를 붙인다. 시도가 0이면 null */
export function mentionRate(mentions: number, trials: number): number | null {
  if (!trials) return null;
  return Math.round((mentions / trials) * 1000) / 10;
}
