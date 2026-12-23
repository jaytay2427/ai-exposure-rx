import { describe, expect, it } from "vitest";
import { sampleGraph, sampleMatrix, sampleOverview } from "@/fixtures/sample";
import { buildPrescription } from "./prescription";

describe("buildPrescription", () => {
  it("예시 데이터로 한 장을 만든다", () => {
    const p = buildPrescription(sampleOverview, sampleMatrix, sampleGraph);
    expect(p.category?.key).toBe("sample-dental");
    expect(p.rank).toMatchObject({ rank: 7, delta: 2 });
    expect(p.grid?.rows[0].name).toBe("예시치과");
    expect(p.sources?.[0].domain).toBe("place.example.com");
    expect(p.actions).toHaveLength(3);
    expect(p.week).toBe("2026-12-20");
    expect(p.methodology).toBe("4.2");
    expect(p.regions[0]).toMatchObject({ category: "치과(예시)", rank: 5 });
    expect(p.missing).toEqual([]);
  });
  it("매트릭스·그래프를 못 읽으면 missing에 남기고 할 일은 남은 데이터로", () => {
    const p = buildPrescription(sampleOverview, null, null);
    expect(p.missing).toEqual(["matrix", "graph"]);
    expect(p.grid).toBeNull();
    expect(p.sources).toBeNull();
    expect(p.actions.map((a) => a.kind)).toEqual(["keep"]);
    expect(p.actions[0].title).toContain("다 읽지 못했어요");
  });
  it("overview의 partial을 그대로 넘긴다", () => {
    const p = buildPrescription({ ...sampleOverview, partial: ["regions"], regions: [] }, sampleMatrix, sampleGraph);
    expect(p.missing).toContain("regions");
  });
  it("지역은 한글 이름으로, 업종마다 가장 좋은 순위 하나만, 브랜드 카테고리에 없는 업종은 뺀다", () => {
    const r = sampleOverview.regions[0];
    const regions = [
      { ...r, region_id: "g", region_slug: "gg-guri", rank: 31 },
      { ...r, region_id: "g", region_slug: "gg-guri", rank: 12 },
      { ...r, region_id: "u", region_slug: "ulsan", category_key: "other-kind", rank: 1 },
      { ...r, region_id: "x", region_slug: "unknown", rank: 40 },
    ];
    const names = { meta: {}, regions: [
      { id: "gg", slug: "gg", level: "sido", parent_id: null, name_ko: "경기도" },
      { id: "g", slug: "gg-guri", level: "sigungu", parent_id: "gg", name_ko: "구리시" },
    ] };
    const p = buildPrescription({ ...sampleOverview, regions }, sampleMatrix, sampleGraph, { regions: names });
    expect(p.regions.map((x) => [x.region, x.rank])).toEqual([["경기도 구리시", 12], ["unknown", 40]]);
  });
  it("순위 카테고리가 없으면 할 일도 없다", () => {
    const p = buildPrescription({ ...sampleOverview, categories: [] }, null, null);
    expect(p.category).toBeNull();
    expect(p.actions).toEqual([]);
    expect(p.missing).toEqual([]);
  });
});
