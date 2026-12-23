import { describe, expect, it } from "vitest";
import { SAMPLE_ID, sampleGraph, sampleMatrix, sampleOverview } from "@/fixtures/sample";
import {
  mentionRate,
  normDomain,
  pickCategory,
  rankChange,
  rivalsFromMatrix,
  sourceGaps,
  surfaceGaps,
  surfaceGrid,
  trendSegments,
  weakSurfaces,
  weeklyActions,
  withJosa,
} from "./gaps";

describe("pickCategory", () => {
  it("순위 비율이 가장 좋은 카테고리를 고른다", () => {
    expect(pickCategory(sampleOverview.categories)?.key).toBe("sample-dental");
  });
  it("언급이 없는 카테고리는 다른 곳이 있으면 고르지 않는다", () => {
    const cats = [
      { ...sampleOverview.categories[0], rank: 1, total: 10, mentions_4w: 0 },
      { ...sampleOverview.categories[1], rank: 5, total: 10, mentions_4w: 3 },
    ];
    expect(pickCategory(cats)?.key).toBe("sample-health");
  });
  it("넓은 카테고리보다 세부 카테고리를 고르고, 세부의 언급이 너무 적으면 되돌아간다", () => {
    const c = sampleOverview.categories[0];
    const wide = { ...c, key: "wide", level: 2, rank: 1, total: 2465, mentions_4w: 68 };
    const leaf = { ...c, key: "leaf", level: 3, rank: 2, total: 411, mentions_4w: 32 };
    const stray = { ...c, key: "stray", level: 3, rank: 1, total: 297, mentions_4w: 1 };
    expect(pickCategory([wide, stray, leaf])?.key).toBe("leaf");
    expect(pickCategory([wide, stray])?.key).toBe("wide");
  });
  it("카테고리가 없으면 null", () => {
    expect(pickCategory([])).toBeNull();
  });
});

describe("rivalsFromMatrix / surfaceGrid", () => {
  it("우리를 빼고 순위 상위 3곳", () => {
    expect(rivalsFromMatrix(sampleMatrix, SAMPLE_ID).map((r) => r.id)).toEqual(["r1", "r2", "r3"]);
  });
  it("첫 행은 우리, 우리만 0인 칸에 표시", () => {
    const g = surfaceGrid(sampleMatrix, SAMPLE_ID);
    expect(g.rows[0].us).toBe(true);
    expect(g.rows).toHaveLength(4);
    expect(g.rows[0].cells.map((c) => c.onlyUsZero)).toEqual([false, true, false, true]);
    expect(g.rows.slice(1).every((r) => r.cells.every((c) => !c.onlyUsZero))).toBe(true);
  });
  it("우리가 매트릭스에 없으면 경쟁사 행만", () => {
    const m = { ...sampleMatrix, rows: sampleMatrix.rows.filter((r) => r.id !== SAMPLE_ID) };
    expect(surfaceGrid(m, SAMPLE_ID).rows.every((r) => !r.us)).toBe(true);
    expect(surfaceGaps(m, SAMPLE_ID)).toEqual([]);
  });
});

describe("surfaceGaps", () => {
  it("우리만 0인 AI를 경쟁사 언급이 많은 순으로", () => {
    const g = surfaceGaps(sampleMatrix, SAMPLE_ID);
    expect(g.map((x) => x.name)).toEqual(["Gemini(예시)", "Perplexity(예시)"]);
    expect(g[0]).toMatchObject({ trials: 40, rivalMentions: 42, rivals: ["가나치과", "다라치과", "마바치과"] });
    // 마바치과는 Perplexity에서 0이라 빠진다
    expect(g[1].rivals).toEqual(["가나치과", "다라치과"]);
  });
  it("경쟁사도 모두 0인 AI는 빈칸이 아니다", () => {
    const m = structuredClone(sampleMatrix);
    for (const r of m.rows) r.cells[3].mentions = 0;
    expect(surfaceGaps(m, SAMPLE_ID).map((x) => x.name)).toEqual(["Gemini(예시)"]);
  });
});

describe("sourceGaps", () => {
  const rivals = rivalsFromMatrix(sampleMatrix, SAMPLE_ID);
  it("경쟁사와 함께 인용됐는데 우리와는 없는 도메인", () => {
    const g = sourceGaps(sampleGraph, sampleOverview.sources, SAMPLE_ID, rivals);
    expect(g.map((x) => x.domain)).toEqual(["place.example.com", "cafe.example.com", "news.example.com"]);
    expect(g[0]).toMatchObject({ type: "directory", ours: 0, rivals: [{ name: "가나치과", answers: 12 }, { name: "다라치과", answers: 9 }, { name: "마바치과", answers: 5 }] });
  });
  it("우리 overview 출처에 있는 도메인은 www·대소문자가 달라도 뺀다", () => {
    const g = sourceGaps(sampleGraph, [{ domain: "https://WWW.Place.example.com/x" }], SAMPLE_ID, rivals);
    expect(g.map((x) => x.domain)).not.toContain("place.example.com");
  });
  it("우리도 있지만 경쟁사보다 뚜렷이 적으면 우리 0인 곳 뒤에 넣는다", () => {
    const graph = structuredClone(sampleGraph);
    graph.sources.links.push({ domain: "weak.example.com", entity_id: "r1", answers: 40 }, { domain: "weak.example.com", entity_id: SAMPLE_ID, answers: 5 });
    const g = sourceGaps(graph, [], SAMPLE_ID, rivals);
    expect(g.at(-1)).toMatchObject({ domain: "weak.example.com", ours: 5 });
    // blog.example.com은 5 대 4라 뒤졌다고 보지 않는다
    expect(g.map((x) => x.domain)).not.toContain("blog.example.com");
  });
  it("측정하는 곳 자신과 경쟁사 홈페이지는 뺀다", () => {
    const graph = structuredClone(sampleGraph);
    graph.sources.links.push({ domain: "genrank.com", entity_id: "r1", answers: 40 });
    const g = sourceGaps(graph, [], SAMPLE_ID, rivals, 5, new Set(["place.example.com"]));
    expect(g.map((x) => x.domain)).toEqual(["cafe.example.com", "news.example.com"]);
  });
  it("상위 3곳이 아닌 경쟁사의 흐름은 세지 않는다", () => {
    const graph = structuredClone(sampleGraph);
    graph.sources.links.push({ domain: "only-r4.example.com", entity_id: "r4", answers: 50 });
    expect(sourceGaps(graph, [], SAMPLE_ID, rivals).map((x) => x.domain)).not.toContain("only-r4.example.com");
  });
  it("normDomain", () => {
    expect(normDomain(" https://www.Cafe.Example.com/path ")).toBe("cafe.example.com");
  });
});

describe("rankChange / trendSegments", () => {
  const pts = sampleOverview.trend[0].points;
  it("같은 major 버전이면 변화를 계산", () => {
    expect(rankChange(pts)).toMatchObject({ rank: 7, previous: 9, delta: 2, week: "2026-12-20", methodology: "4.2" });
  });
  it("major 버전이 다르면 비교하지 않는다", () => {
    const p = pts.map((x, i) => (i === 3 ? { ...x, methodology_version: "5.0" } : x));
    expect(rankChange(p)).toMatchObject({ rank: 7, previous: null, delta: null });
    expect(trendSegments(p).map((s) => s.length)).toEqual([3, 1]);
  });
  it("minor 버전 차이는 이어 그린다", () => {
    expect(trendSegments(pts)).toHaveLength(1);
  });
  it("점이 없으면 null", () => {
    expect(rankChange([])).toBeNull();
  });
});

describe("weeklyActions", () => {
  const rivals = rivalsFromMatrix(sampleMatrix, SAMPLE_ID);
  const base = {
    categoryKey: "sample-dental",
    ourId: SAMPLE_ID,
    surfaceGaps: surfaceGaps(sampleMatrix, SAMPLE_ID),
    sourceGaps: sourceGaps(sampleGraph, sampleOverview.sources, SAMPLE_ID, rivals),
    rank: rankChange(sampleOverview.trend[0].points),
  };
  it("AI 빈칸 2개 + 출처 갭 1개, 최대 3개", () => {
    const a = weeklyActions(base);
    expect(a.map((x) => x.kind)).toEqual(["surface", "surface", "source"]);
    expect(a[0].title).toContain("구글 비즈니스 프로필");
    expect(a[0].why).toContain("0회 언급");
    expect(a[2].title).toContain("place.example.com");
    expect(a[2].title).toContain("리뷰");
    for (const x of a) expect(x.evidence.length).toBeGreaterThan(0);
  });
  it("AI 빈칸이 없으면 출처 갭으로 채운다", () => {
    const a = weeklyActions({ ...base, surfaceGaps: [] });
    expect(a.map((x) => x.kind)).toEqual(["source", "source", "source"]);
    expect(a[1].title).toContain("후기");
  });
  it("우리만 0인 AI가 없으면 가장 뒤진 AI 하나를 먼저", () => {
    const m = structuredClone(sampleMatrix);
    for (const c of m.rows.find((r) => r.id === SAMPLE_ID)!.cells) c.mentions = 2;
    const w = weakSurfaces(m, SAMPLE_ID);
    expect(w.length).toBeGreaterThan(0);
    for (const x of w) expect(x.best.mentions).toBeGreaterThanOrEqual(4);
    const a = weeklyActions({ ...base, surfaceGaps: [], weakSurfaces: w });
    expect(a.map((x) => x.kind)).toEqual(["surface", "source", "source"]);
    expect(a[0].why).toContain("우리는 2회");
  });
  it("개인 블로그에는 글을 올리라고 하지 않는다", () => {
    const g = { domain: "abc.tistory.com", type: "portal", ours: 0, rivals: [{ name: "짐박스", answers: 9 }] };
    const [a] = weeklyActions({ ...base, surfaceGaps: [], sourceGaps: [g] });
    expect(a.title).toContain("글쓴이");
    expect(a.why).toContain("짐박스와 함께 인용된 답변 9개, 우리와 함께 인용된 답변 0개");
    expect([withJosa("해커스어학원"), withJosa("Lloydbomb")]).toEqual(["해커스어학원과", "Lloydbomb와(과)"]);
  });
  it("그래도 모자라면 순위가 낮은 지역(10위 밖)을 낮은 순으로", () => {
    const regions = [3, 44, 53].map((rank) => ({ region: `지역${rank}`, category: "헬스장", rank }));
    const a = weeklyActions({ ...base, surfaceGaps: [], sourceGaps: [], regions });
    expect(a.map((x) => x.why)).toEqual(["지역53 헬스장 53위 (전국 7위)", "지역44 헬스장 44위 (전국 7위)"]);
  });
  it("아무 빈칸도 없으면 유지 할 일 하나", () => {
    const a = weeklyActions({ ...base, surfaceGaps: [], sourceGaps: [] });
    expect(a).toHaveLength(1);
    expect(a[0].kind).toBe("keep");
    expect(a[0].why).toContain("7/120");
  });
});

describe("mentionRate", () => {
  it("소수 첫째 자리 %", () => {
    expect(mentionRate(8, 40)).toBe(20);
    expect(mentionRate(1, 3)).toBe(33.3);
    expect(mentionRate(0, 0)).toBeNull();
  });
});
