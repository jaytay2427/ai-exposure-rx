import { describe, expect, it } from "vitest";
import { errorMessage } from "./errors";

describe("errorMessage", () => {
  it("상태별 안내", () => {
    expect(errorMessage({ status: 404, code: "NOT_FOUND", retryAfter: null }, "가나").title).toContain("지수에 없어요");
    expect(errorMessage({ status: 429, code: "RATE_LIMITED", retryAfter: 20 }).body).toContain("20초");
    expect(errorMessage({ status: 429, code: "QUOTA_EXCEEDED", retryAfter: 3600 }).title).toContain("한도");
    expect(errorMessage({ status: 503, code: "UNAVAILABLE", retryAfter: null }).title).toContain("잠시");
    expect(errorMessage({ status: 0, code: "NO_KEY", retryAfter: null }).title).toContain("예시");
    expect(errorMessage({ status: 410, code: "GONE", retryAfter: null }).title).toContain("빠진");
  });
});
