import { describe, expect, it } from "vitest";
import { safeDecode, siteOrigin } from "./site";

const h = (o: Record<string, string>) => new Headers(o);

describe("siteOrigin", () => {
  it("SITE_URL이 먼저, 없으면 요청 주소", () => {
    expect(siteOrigin(h({ host: "a.com" }), "https://b.com/")).toBe("https://b.com");
    expect(siteOrigin(h({ host: "in.local", "x-forwarded-host": "a.com" }), "")).toBe("https://a.com");
    expect(siteOrigin(h({ host: "localhost:3000" }), "")).toBe("http://localhost:3000");
    expect(siteOrigin(h({ "x-forwarded-host": `a.com/"><x` }), "")).toBe("http://localhost:3000");
  });
  it("잘못된 % 표기도 그대로 돌려준다", () => {
    expect([safeDecode("%EA%B0%80"), safeDecode("%E0%")]).toEqual(["가", "%E0%"]);
  });
});
