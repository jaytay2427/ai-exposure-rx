import { unstable_cache } from "next/cache";

type Result = { ok: true; stale: string | null; rx?: { missing: string[] } } | { ok: false; error: { status: number; code: string } };

/** 한 시간 저장해도 되는 결과인지. 다시 읽으면 달라질 수 있는 것(한도 초과, 장애, 일부 못 읽음, 늦은 응답)은 아니다 */
export function settled(res: Result): boolean {
  if (res.ok) return res.stale === null && !res.rx?.missing.length;
  return res.error.code === "NO_KEY" || [301, 400, 404, 410].includes(res.error.status);
}

/** 이 화면은 1분만 저장한다. 화면의 저장 시간은 그 안에서 읽은 캐시 가운데 가장 짧은 시간을 따른다 */
export const keepBriefly = unstable_cache(async () => true, ["keep-briefly"], { revalidate: 60 });
