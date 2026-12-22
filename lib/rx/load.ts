import "server-only";
import { cache } from "react";
import { GenRankError, genrank, hasApiKey } from "@/lib/genrank/client";
import { SAMPLE_ID, sampleGraph, sampleMatrix, sampleOverview, sampleQuestionResults } from "@/fixtures/sample";
import { pickCategory } from "./gaps";
import { TOP_QUESTIONS, buildPrescription, type Prescription } from "./prescription";
import { type QuestionView, buildQuestionView } from "./question";

export type Loaded =
  | { ok: true; rx: Prescription; sample: boolean; stale: string | null }
  | { ok: false; error: GenRankError };

/** 한 요청 안에서 메타데이터와 화면이 같은 결과를 나눠 쓴다 */
export const loadPrescription = cache(readPrescription);

/** 처방전 데이터 읽기. overview 1건 + (기준 카테고리의) matrix·graph 2건 = 3건. 같은 주에는 캐시 */
async function readPrescription(id: string): Promise<Loaded> {
  if (id === SAMPLE_ID) return { ok: true, rx: buildPrescription(sampleOverview, sampleMatrix, sampleGraph), sample: true, stale: null };
  if (!hasApiKey()) return { ok: false, error: new GenRankError(0, "NO_KEY", "API 키가 설정되지 않았습니다") };
  try {
    const ov = await genrank.overview(id);
    const category = pickCategory(ov.data.categories);
    let matrix = null;
    let graph = null;
    let stale = ov.stale;
    if (category) {
      const [m, g] = await Promise.allSettled([genrank.matrix(category.key, ov.data.entity.id), genrank.graph(category.key)]);
      if (m.status === "fulfilled") {
        matrix = m.value.data;
        stale ??= m.value.stale;
      }
      if (g.status === "fulfilled") {
        graph = g.value.data;
        stale ??= g.value.stale;
      }
    }
    return { ok: true, rx: buildPrescription(ov.data, matrix, graph), sample: false, stale };
  } catch (e) {
    return { ok: false, error: toError(e) };
  }
}

function toError(e: unknown): GenRankError {
  return e instanceof GenRankError ? e : new GenRankError(0, "NETWORK", e instanceof Error ? e.message : String(e));
}

export type LoadedQuestion =
  | { ok: true; view: QuestionView; sample: boolean; stale: string | null }
  | { ok: false; error: GenRankError };

/**
 * 질문 하나의 AI별 답변 원문. overview 1건(처방전과 같은 캐시) + results 1건.
 * 그 브랜드의 상위 질문에 든 것만 읽는다: 주소를 바꿔 지수의 다른 질문을 훑는 데 쓰이지 않게.
 */
export const loadQuestion = cache(async (id: string, slug: string): Promise<LoadedQuestion> => {
  const notListed = () => new GenRankError(404, "QUESTION_NOT_LISTED", slug);
  if (id === SAMPLE_ID) {
    const res = sampleQuestionResults[slug];
    if (!res) return { ok: false, error: notListed() };
    return { ok: true, view: buildQuestionView(res, sampleOverview.entity), sample: true, stale: null };
  }
  if (!hasApiKey()) return { ok: false, error: new GenRankError(0, "NO_KEY", "API 키가 설정되지 않았습니다") };
  try {
    const ov = await genrank.overview(id);
    if (!ov.data.questions.slice(0, TOP_QUESTIONS).some((q) => q.slug === slug)) return { ok: false, error: notListed() };
    const res = await genrank.questionResults(slug);
    return { ok: true, view: buildQuestionView(res.data, ov.data.entity), sample: false, stale: ov.stale ?? res.stale };
  } catch (e) {
    return { ok: false, error: toError(e) };
  }
});
