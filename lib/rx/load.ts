import "server-only";
import { GenRankError, genrank, hasApiKey } from "@/lib/genrank/client";
import { SAMPLE_ID, sampleGraph, sampleMatrix, sampleOverview } from "@/fixtures/sample";
import { pickCategory } from "./gaps";
import { buildPrescription, type Prescription } from "./prescription";

export type Loaded =
  | { ok: true; rx: Prescription; sample: boolean; stale: string | null }
  | { ok: false; error: GenRankError };

/** 처방전 데이터 읽기. overview 1건 + (기준 카테고리의) matrix·graph 2건 = 3건. 같은 주에는 캐시 */
export async function loadPrescription(id: string): Promise<Loaded> {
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
    if (e instanceof GenRankError) return { ok: false, error: e };
    return { ok: false, error: new GenRankError(0, "NETWORK", e instanceof Error ? e.message : String(e)) };
  }
}
