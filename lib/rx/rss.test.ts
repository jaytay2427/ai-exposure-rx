import { describe, expect, it } from "vitest";
import { sampleGraph, sampleMatrix, sampleOverview } from "@/fixtures/sample";
import { buildPrescription } from "./prescription";
import { buildRss, esc, moveText } from "./rss";

const rx = buildPrescription(sampleOverview, sampleMatrix, sampleGraph);

describe("buildRss", () => {
  const xml = buildRss(rx, "https://x.test/b/sample", true);
  it("측정 주마다 글 하나, 최근 주가 맨 위", () => {
    expect(xml.match(/<item>/g)).toHaveLength(4);
    expect([...xml.matchAll(/<guid[^>]*>([^<]+)/g)].map((m) => m[1].split(":").at(-1))).toEqual(["2026-12-20", "2026-12-13", "2026-12-06", "2026-11-29"]);
    expect(xml).toContain("[예시 데이터] 예시치과: 치과(예시) 7위 (지난주보다 2계단 상승)");
    expect(xml).toContain("<pubDate>Sat, 19 Dec 2026 15:00:00 GMT</pubDate>");
  });
  it("할 일은 최근 주에만, 출처는 글마다", () => {
    expect(xml.match(/이번 주 할 일 \(/g)).toHaveLength(1);
    expect(xml.match(/출처: GenRank\.com · 측정 주/g)).toHaveLength(4);
  });
  it("이름의 특수 문자가 XML을 깨지 않는다", () => {
    const x = buildRss({ ...rx, entity: { ...rx.entity, name: `A&B <"c">` } }, "https://x.test/b/a");
    expect(x).toContain("A&amp;B &lt;&quot;c&quot;&gt;의 AI 노출 처방전");
    expect(esc("a\u0001b")).toBe("ab");
  });
  it("순위 카테고리가 없으면 글 없이 채널만", () => {
    expect(buildRss({ ...rx, category: null }, "https://x.test/b/a")).not.toContain("<item>");
  });
  it("비교할 수 없으면 변화를 적지 않는다", () => {
    expect([moveText(null), moveText(0), moveText(-3)]).toEqual(["", "지난주와 같음", "지난주보다 3계단 하락"]);
  });
});
