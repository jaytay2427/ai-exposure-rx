import { describe, expect, it } from "vitest";
import { sampleOverview, sampleQuestionResults } from "@/fixtures/sample";
import { buildQuestionView, highlight, plainText } from "./question";

const res = sampleQuestionResults["sample-q1"];

describe("buildQuestionView", () => {
  it("AI별 답변, 우리 순번, 4주 횟수를 모은다", () => {
    const v = buildQuestionView(res, sampleOverview.entity);
    expect(v.answers.map((a) => [a.mentioned, a.rank, a.status])).toEqual([
      [true, 2, "ok"],
      [false, null, "ok"],
      [true, 3, "ok"],
      [false, null, "empty"],
    ]);
    expect(v.answers[0].last4w).toEqual({ mentions: 2, trials: 4 });
    expect(v.answers[0].others).toEqual(["가나치과", "다라치과"]);
    expect([v.mentionedCount, v.answeredCount]).toEqual([2, 3]);
  });
  it("언급 여부는 글자가 아니라 API의 entities로 정한다", () => {
    const r = { ...res, responses: [{ ...res.responses[0], entities: [] }] };
    expect(buildQuestionView(r, sampleOverview.entity).answers[0].mentioned).toBe(false);
  });
  it("http(s)가 아닌 출처와 겹치는 출처는 뺀다", () => {
    const c = { domain: "a.com", title: null, type: null };
    const r = { ...res, responses: [{ ...res.responses[0], citations: ["javascript:alert(1)", "https://a.com/1", "https://a.com/1"].map((url) => ({ ...c, url })) }] };
    expect(buildQuestionView(r, sampleOverview.entity).answers[0].sites).toEqual([{ url: "https://a.com/1", domain: "a.com", title: "a.com" }]);
  });
});

describe("highlight·plainText", () => {
  it("긴 이름부터, 대소문자 없이 찾고 특수 문자도 그대로 찾는다", () => {
    expect(highlight("ybm 어학원과 YBM", ["YBM", "YBM 어학원"]).filter((p) => p.hit).map((p) => p.text)).toEqual(["ybm 어학원", "YBM"]);
    expect(highlight("A+B(주) 추천", ["A+B(주)"])[0]).toEqual({ text: "A+B(주)", hit: true });
    expect(highlight("가나다", ["가"])).toEqual([{ text: "가나다", hit: false }]);
  });
  it("서식 기호만 뺀다", () => {
    expect(plainText("## 제목\n1. **가나** 5*3")).toBe("제목\n1. 가나 5*3");
  });
});
