import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f }));
import { settled } from "./keep";

const err = (status: number, code = "X") => ({ ok: false as const, error: { status, code } });

describe("settled", () => {
  it("온전한 결과와 바뀌지 않을 오류만 오래 저장한다", () => {
    expect(settled({ ok: true, stale: null, rx: { missing: [] } })).toBe(true);
    expect(settled({ ok: true, stale: null })).toBe(true);
    expect([err(404), err(410), err(301), err(0, "NO_KEY")].map(settled)).toEqual([true, true, true, true]);
  });
  it("못 읽은 화면은 오래 저장하지 않는다", () => {
    expect(settled({ ok: true, stale: null, rx: { missing: ["matrix"] } })).toBe(false);
    expect(settled({ ok: true, stale: "2026-12-20T00:00:00Z", rx: { missing: [] } })).toBe(false);
    expect([err(429), err(503), err(0, "NETWORK"), err(500), err(401)].map(settled)).toEqual([false, false, false, false, false]);
  });
});
