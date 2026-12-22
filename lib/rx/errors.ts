import type { GenRankError } from "@/lib/genrank/client";

/** API 오류를 사람이 읽을 안내로 바꾼다 */
export function errorMessage(e: Pick<GenRankError, "status" | "code" | "retryAfter">, name?: string): { title: string; body: string } {
  if (e.code === "NO_KEY") return { title: "지금은 예시 데이터만 볼 수 있어요", body: "서버에 GenRank.com API 키가 아직 설정되지 않았어요." };
  if (e.code === "QUESTION_NOT_LISTED") return { title: "이 브랜드의 상위 질문이 아니에요", body: "이번 주 상위 질문이 바뀌었을 수 있어요. 처방전에서 질문을 다시 골라 주세요." };
  if (e.status === 404) return { title: "이 브랜드는 아직 GenRank.com 지수에 없어요", body: `${name ? `'${name}'` : "이 브랜드"}는 이번 주 측정 대상에 들어 있지 않아요. 비슷한 이름으로 다시 찾아보세요.` };
  if (e.status === 410) return { title: "지수에서 빠진 브랜드예요", body: "GenRank.com 지수에서 제외된 브랜드라 더는 측정값이 없어요." };
  if (e.code === "QUOTA_EXCEEDED") return { title: "오늘 조회 한도를 다 썼어요", body: "API 조회 한도가 찼어요. 내일(한국 시간 자정 이후) 다시 열어 주세요." };
  if (e.status === 429) return { title: "요청이 몰렸어요", body: `${e.retryAfter ? `${e.retryAfter}초 ` : "잠시 "}뒤에 다시 열어 주세요.` };
  if (e.status === 503) return { title: "GenRank.com이 잠시 답하지 않아요", body: `${e.retryAfter ? `${e.retryAfter}초 ` : "잠시 "}뒤에 다시 열어 주세요.` };
  if (e.status === 400) return { title: "검색어를 다시 확인해 주세요", body: "브랜드 이름은 2자 이상 100자 이하로 넣어 주세요." };
  return { title: "데이터를 읽지 못했어요", body: "잠시 뒤에 다시 열어 주세요." };
}

