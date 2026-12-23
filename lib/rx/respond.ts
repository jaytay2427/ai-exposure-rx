import "server-only";
import type { GenRankError } from "@/lib/genrank/client";
import { brandPath, siteOrigin } from "@/lib/site";
import { errorMessage } from "./errors";
import { settled } from "./keep";

/** RSS·공유 카드는 한 시간 동안 다시 만들지 않는다(구독 프로그램이 자주 물어봐도 API 한도를 쓰지 않게) */
export const CACHE_1H = "public, max-age=3600, s-maxage=3600";

/** 일부를 못 읽었거나 늦은 응답이면 1분만 */
export const cacheFor = (res: Parameters<typeof settled>[0]) => (settled(res) ? CACHE_1H : "public, max-age=60, s-maxage=60");

/** 화면이 아닌 주소(RSS·카드)의 오류 응답. 합쳐진 브랜드는 새 주소로 보낸다 */
export function errorResponse(e: GenRankError, headers: Headers, file: string): Response {
  if (e.status === 301 && e.redirectedTo)
    return new Response(null, { status: 301, headers: { Location: `${siteOrigin(headers)}${brandPath(e.redirectedTo.slug)}/${file}` } });
  const m = errorMessage(e);
  const status = [400, 404, 410, 429].includes(e.status) ? e.status : 503;
  const h: Record<string, string> = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" };
  if (e.retryAfter) h["Retry-After"] = String(e.retryAfter);
  return new Response(`${m.title}\n${m.body}\n`, { status, headers: h });
}
