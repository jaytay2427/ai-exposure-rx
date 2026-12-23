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

/**
 * 처방전의 기준 카테고리: 가장 세부(level이 큰) 카테고리 가운데 가장 많이 언급된 곳.
 * GenRank는 순위 추이를 세부 카테고리에만 주고, 넓은 카테고리에서는 업종이 다른 곳이 경쟁사로 잡힌다(헬스장 ↔ 스크린골프).
 * 세부 카테고리의 언급이 너무 적으면(3회 미만이거나 최다 카테고리의 20% 미만) 순위 비율(rank/total)이 가장 좋은 곳.
 */
export function pickCategory(categories: RankedCategory[]): RankedCategory | null {
  const named = categories.filter((c) => c.total > 0 && c.mentions_4w > 0);
  const pool = named.length ? named : categories.filter((c) => c.total > 0);
  if (!pool.length) return null;
  const ratio = (c: RankedCategory) => c.rank / c.total;
  const deepest = Math.max(...pool.map((c) => c.level));
  const enough = Math.max(3, 0.2 * Math.max(...pool.map((c) => c.mentions_4w)));
  const leaves = pool.filter((c) => c.level === deepest && c.mentions_4w >= enough);
  if (leaves.length) return leaves.sort((a, b) => b.mentions_4w - a.mentions_4w || ratio(a) - ratio(b))[0];
  return [...pool].sort((a, b) => ratio(a) - ratio(b) || b.mentions_4w - a.mentions_4w)[0];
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

export type WeakSurface = { model_id: string; name: string; ours: number; best: { name: string; mentions: number }; trials: number };

/** 우리도 언급되지만 경쟁사보다 뚜렷이 적은(1.5배 이상, 2회 이상 차이) AI 서비스. 차이가 큰 순 */
export function weakSurfaces(matrix: CategoryMatrixResponse, ourId: string): WeakSurface[] {
  const grid = surfaceGrid(matrix, ourId);
  const us = grid.rows.find((r) => r.us);
  if (!us) return [];
  const rivals = grid.rows.filter((r) => !r.us);
  return matrix.surfaces
    .flatMap((s, i) => {
      const top = [...rivals].sort((a, b) => b.cells[i].mentions - a.cells[i].mentions)[0];
      const ours = us.cells[i].mentions;
      if (!top || ours === 0 || !clearlyBehind(ours, top.cells[i].mentions)) return [];
      return [{ model_id: s.model_id, name: s.name, ours, best: { name: top.name, mentions: top.cells[i].mentions }, trials: us.cells[i].trials }];
    })
    .sort((a, b) => b.best.mentions - b.ours - (a.best.mentions - a.ours));
}

const clearlyBehind = (ours: number, best: number) => best >= ours * 1.5 && best - ours >= 2;

/** rivals: 경쟁사마다 그 사이트가 함께 인용된 답변 수(많은 순). 한 답변에 두 경쟁사가 나올 수 있어 서로 더하지 않는다 */
export type SourceGap = { domain: string; type: string; ours: number; rivals: { name: string; answers: number }[] };

/** 할 일로 바꿀 수 없는 사이트: 측정하는 곳 자신, 검색 결과 화면 */
const NOT_ACTIONABLE = new Set(["genrank.com", "google.com"]);

/**
 * 출처 갭: 카테고리 답변에서 경쟁 상위 3곳과 함께 인용된 사이트 가운데
 * 우리와는 이어진 기록이 없거나(ours 0) 경쟁사보다 뚜렷이 적은 곳. 우리 0인 곳을 먼저.
 * 우리 overview의 sources에는 있는데 이 카테고리 흐름에는 없는 곳은 0이라고 말할 수 없어 뺀다.
 * exclude: 경쟁사 자신의 홈페이지처럼 뺄 도메인.
 */
export function sourceGaps(
  graph: CategoryGraphResponse,
  ourSources: { domain: string }[],
  ourId: string,
  rivals: Rival[],
  limit = 5,
  exclude: ReadonlySet<string> = new Set(),
): SourceGap[] {
  const ourEntityIds = new Set([ourId, ...graph.sources.entities.filter((e) => e.slug === ourId).map((e) => e.id)]);
  const ours = new Map<string, number>();
  for (const l of graph.sources.links) {
    if (ourEntityIds.has(l.entity_id)) ours.set(normDomain(l.domain), (ours.get(normDomain(l.domain)) ?? 0) + l.answers);
  }
  const listed = new Set(ourSources.map((s) => normDomain(s.domain)));
  const rivalIds = new Map(rivals.map((r) => [r.id, r.name]));
  const typeOf = new Map(graph.sources.domains.map((d) => [normDomain(d.domain), d.type]));

  const byDomain = new Map<string, SourceGap>();
  for (const l of graph.sources.links) {
    const name = rivalIds.get(l.entity_id);
    const d = normDomain(l.domain);
    if (!name || l.answers <= 0 || NOT_ACTIONABLE.has(d) || exclude.has(d)) continue;
    if (!ours.has(d) && listed.has(d)) continue;
    const g = byDomain.get(d) ?? { domain: d, type: typeOf.get(d) ?? "other", ours: ours.get(d) ?? 0, rivals: [] };
    g.rivals.push({ name, answers: l.answers });
    byDomain.set(d, g);
  }
  const best = (g: SourceGap) => g.rivals[0].answers;
  return [...byDomain.values()]
    .map((g) => ({ ...g, rivals: g.rivals.sort((a, b) => b.answers - a.answers) }))
    .filter((g) => clearlyBehind(g.ours, best(g)))
    .sort(
      (a, b) =>
        Number(a.ours > 0) - Number(b.ours > 0) ||
        b.rivals.length - a.rivals.length ||
        best(b) - b.ours - (best(a) - a.ours) ||
        a.domain.localeCompare(b.domain),
    )
    .slice(0, limit);
}

/** 이름 뒤에 '과/와'. 한글이 아니면 '와(과)' */
export function withJosa(name: string): string {
  const c = name.trim().charCodeAt(name.trim().length - 1);
  if (c < 0xac00 || c > 0xd7a3) return `${name}와(과)`;
  return name + ((c - 0xac00) % 28 ? "과" : "와");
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
export type Action = { kind: "surface" | "source" | "region" | "keep"; title: string; why: string; evidence: Evidence[] };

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

function sourceAdvice(g: SourceGap): string {
  if (/(^|\.)tistory\.com$/.test(g.domain)) return "이 블로그 글에 우리 브랜드 정보가 빠졌거나 틀렸는지 보고 글쓴이에게 알려 주기";
  return SOURCE_ADVICE[g.type] ?? SOURCE_ADVICE.other;
}

/** 이번 주 할 일(최대 3개). 우리만 0인 AI 서비스(없으면 가장 뒤진 AI 서비스 하나), 그다음 출처 갭, 남으면 뒤진 AI 서비스, 그래도 남으면 순위가 낮은 지역 */
export function weeklyActions(input: {
  categoryKey: string;
  ourId: string;
  surfaceGaps: SurfaceGap[];
  weakSurfaces?: WeakSurface[];
  sourceGaps: SourceGap[];
  regions?: { region: string; category: string; rank: number }[];
  rank: RankChange | null;
  /** AI별 언급이나 출처를 못 읽었으면 true: '뒤진 곳이 없다'고 말하지 않는다 */
  unread?: boolean;
}): Action[] {
  const { categoryKey, ourId } = input;
  const matrixPath = [{ label: "AI별 언급 횟수", path: `/categories/${categoryKey}/matrix?pin=${ourId}` }];
  const zero: Action[] = input.surfaceGaps.slice(0, 2).map((g) => ({
    kind: "surface",
    title: `${g.name}: ${surfaceAdvice(g.name)}`,
    why: `최근 4주 ${g.name} 답변 ${g.trials}회에서 우리는 0회 언급, 경쟁 ${g.rivals.length}곳(${g.rivals.join(", ")})은 합계 ${g.rivalMentions}회 언급`,
    evidence: matrixPath,
  }));
  const weak: Action[] = (input.weakSurfaces ?? []).map((g) => ({
    kind: "surface",
    title: `${g.name}: ${surfaceAdvice(g.name)}`,
    why: `최근 4주 ${g.name} 답변 ${g.trials}회에서 우리는 ${g.ours}회, ${g.best.name} ${g.best.mentions}회 언급`,
    evidence: matrixPath,
  }));
  const sources: Action[] = input.sourceGaps.map((g) => ({
    kind: "source",
    title: `${g.domain}: ${sourceAdvice(g)}`,
    why: `${withJosa(g.rivals[0].name)} 함께 인용된 답변 ${g.rivals[0].answers}개, 우리와 함께 인용된 답변 ${g.ours}개`,
    evidence: [
      { label: "출처→브랜드 흐름", path: `/categories/${categoryKey}/graph` },
      { label: "우리 답변의 출처", path: `/entities/${ourId}/overview` },
    ],
  }));
  const regional: Action[] = [...(input.unread ? [] : (input.regions ?? []))]
    .filter((r) => r.rank > 10 && r.rank > (input.rank?.rank ?? 0))
    .sort((a, b) => b.rank - a.rank)
    .map((r) => ({
      kind: "region",
      title: `${r.region}: 이 지역 지점의 네이버 플레이스·구글 지도 정보와 리뷰 답글 정리하기`,
      why: `${r.region} ${r.category} ${r.rank}위${input.rank ? ` (전국 ${input.rank.rank}위)` : ""}`,
      evidence: [{ label: "지역 순위", path: `/entities/${ourId}/overview` }],
    }));
  const actions = [...(zero.length ? zero : weak.slice(0, 1)), ...sources, ...(zero.length ? weak : weak.slice(1)), ...regional].slice(0, 3);
  if (!actions.length) {
    actions.push({
      kind: "keep",
      title: `${input.unread ? "이번엔 데이터를 다 읽지 못했어요. 조금 뒤 다시 열어 보고, 그동안" : "이번 주에는 경쟁사보다 뒤진 AI 서비스나 출처가 보이지 않아요."} 상위 질문의 실제 답변을 읽고 설명이 맞는지 확인하기`,
      why: input.rank ? `이번 주 ${input.rank.rank}/${input.rank.total}위` : "순위 정보 없음",
      evidence: [{ label: "상위 질문", path: `/entities/${ourId}/overview` }],
    });
  }
  return actions;
}

/** 언급/시도 비율(%). 앱 계산값이라 화면에 표시를 붙인다. 시도가 0이면 null */
export function mentionRate(mentions: number, trials: number): number | null {
  if (!trials) return null;
  return Math.round((mentions / trials) * 1000) / 10;
}
