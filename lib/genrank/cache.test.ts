import { describe, expect, it } from "vitest";
import { WeekCache, cacheKey, isFresh, latestCompletedWeek } from "./cache";

describe("cacheKey", () => {
  it("쿼리 순서가 달라도 같고, 빈 값은 뺀다", () => {
    expect(cacheKey("/x", { b: "2", a: "1", c: undefined })).toBe(cacheKey("/x", { a: "1", b: "2" }));
    expect(cacheKey("/x", { pin: ["a", "b"] })).toBe("/x?pin=a&pin=b");
    expect(cacheKey("/x", {})).toBe("/x");
  });
  it("한글은 인코딩", () => {
    expect(cacheKey("/e", { q: "치과" })).toBe("/e?q=%EC%B9%98%EA%B3%BC");
  });
});

describe("WeekCache", () => {
  it("처음 주는 기억만 하고, 주가 바뀌면 비운다", () => {
    const c = new WeekCache();
    c.set("a", { etag: "1", body: 1, storedAt: 0, stale: null });
    expect(c.rollWeek("2026-12-13")).toBe(false);
    expect(c.size).toBe(1);
    expect(c.rollWeek("2026-12-13")).toBe(false);
    expect(c.rollWeek("2026-12-20")).toBe(true);
    expect(c.size).toBe(0);
    expect(c.currentWeek).toBe("2026-12-20");
  });
  it("null 주는 무시", () => {
    const c = new WeekCache();
    expect(c.rollWeek(null)).toBe(false);
    expect(c.currentWeek).toBeNull();
  });
  it("최대 개수를 넘으면 오래된 것부터 버린다", () => {
    const c = new WeekCache(2);
    for (const k of ["a", "b", "c"]) c.set(k, { etag: null, body: k, storedAt: 0, stale: null });
    expect(c.get("a")).toBeUndefined();
    expect(c.get("c")?.body).toBe("c");
  });
});

describe("latestCompletedWeek", () => {
  it("전국 completed 가운데 가장 최근", () => {
    expect(
      latestCompletedWeek([
        { week_start: "2026-12-20", status: "running", scope: "national" },
        { week_start: "2026-12-13", status: "completed", scope: "national" },
        { week_start: "2026-12-20", status: "completed", scope: "regional" },
        { week_start: "2026-12-06", status: "completed", scope: "national" },
      ]),
    ).toBe("2026-12-13");
    expect(latestCompletedWeek([])).toBeNull();
  });
});

describe("isFresh", () => {
  const e = { etag: null, body: {}, storedAt: 0, stale: null };
  it("1시간 안의 값만, 늦은 응답은 항상 다시 묻는다", () => {
    expect(isFresh(e, 59 * 60 * 1000)).toBe(true);
    expect(isFresh(e, 60 * 60 * 1000)).toBe(false);
    expect(isFresh({ ...e, stale: "2026-12-20T00:00:00Z" }, 1)).toBe(false);
  });
});
