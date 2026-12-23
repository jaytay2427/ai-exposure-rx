import "server-only";
import type {
  ApiErrorBody,
  CategoryCitationsResponse,
  CategoryGraphResponse,
  CategoryMatrixResponse,
  EntityOverviewResponse,
  EntitySearchResponse,
  QuestionResultsResponse,
  RegionsResponse,
  RunsResponse,
} from "./types";
import { FRESH_MS, WeekCache, cacheKey, isFresh, latestCompletedWeek } from "./cache";

/**
 * GenRank.com API v2 호출은 이 파일 한 곳에서만 한다.
 * - 키는 서버 환경 변수 GENRANK_API_KEY에서만 읽는다. 브라우저로 보내지 않는다(API에 CORS도 없음).
 * - 모든 요청에 language=ko.
 * - /runs를 1시간에 한 번 확인해 측정 주가 completed로 바뀌면 캐시를 비운다.
 * - 끝난 측정 주의 값은 바뀌지 않으므로 1시간 안의 같은 요청은 API를 다시 부르지 않는다. 그 뒤에는 ETag로 확인한다.
 */

const BASE = "https://www.genrank.com/api/v2";
const RUNS_CHECK_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 12_000;

export class GenRankError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly retryAfter: number | null = null,
    readonly redirectedTo: { id: string; slug: string } | null = null,
  ) {
    super(message);
    this.name = "GenRankError";
  }
}

export type Fetched<T> = { data: T; stale: string | null };

const cache = new WeekCache();
let runsCheckedAt = 0;

function apiKey(): string {
  const k = process.env.GENRANK_API_KEY;
  if (!k) throw new GenRankError(0, "NO_KEY", "GENRANK_API_KEY가 설정되지 않았습니다");
  return k;
}

export function hasApiKey(): boolean {
  return Boolean(process.env.GENRANK_API_KEY);
}

type Query = Record<string, string | string[] | undefined>;

async function raw<T>(path: string, query: Query, useCache = true): Promise<Fetched<T>> {
  const q: Query = { ...query, language: "ko" };
  const key = cacheKey(path, q);
  const hit = useCache ? cache.get(key) : undefined;

  if (hit && isFresh(hit)) return { data: hit.body as T, stale: null };

  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined) continue;
    for (const one of Array.isArray(v) ? v : [v]) url.searchParams.append(k, one);
  }

  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey()}`, Accept: "application/json" };
  if (hit?.etag) headers["If-None-Match"] = hit.etag;

  // "no-store"로 부르면 Next가 화면을 저장하지 못한다. 성공(200)한 답만 저장된다
  const res = await fetch(url, { headers, next: { revalidate: FRESH_MS / 1000 }, redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) });

  if (res.status === 304 && hit) {
    const stale = res.headers.get("x-genrank-stale");
    cache.set(key, { ...hit, storedAt: Date.now(), stale });
    return { data: hit.body as T, stale };
  }

  if (res.ok) {
    const body = (await res.json()) as T;
    const stale = res.headers.get("x-genrank-stale");
    if (useCache) cache.set(key, { etag: res.headers.get("etag"), body, storedAt: Date.now(), stale });
    return { data: body, stale };
  }

  let err: ApiErrorBody | null = null;
  try {
    err = (await res.json()) as ApiErrorBody;
  } catch {
    /* 본문 없는 오류 */
  }
  const retry = Number(res.headers.get("retry-after"));
  // 장애(503)나 한도 초과(429)인데 예전에 받아 둔 같은 요청이 있으면 그걸 오래된 값으로 쓴다
  if ((res.status === 503 || res.status === 429) && hit) return { data: hit.body as T, stale: hit.stale ?? new Date(hit.storedAt).toISOString() };
  throw new GenRankError(
    res.status,
    err?.code ?? `HTTP_${res.status}`,
    err?.error ?? res.statusText,
    Number.isFinite(retry) && retry > 0 ? retry : null,
    err?.redirected_to ?? null,
  );
}

/** 1시간에 한 번 /runs를 읽어 측정 주가 바뀌었으면 캐시를 비운다 */
async function watchRuns(): Promise<void> {
  // 저장해 둔 것이 없으면 비울 것도 없으니 부르지 않는다
  if (cache.size === 0) runsCheckedAt = Date.now();
  if (Date.now() - runsCheckedAt < RUNS_CHECK_MS) return;
  runsCheckedAt = Date.now();
  try {
    const { data } = await raw<RunsResponse>("/runs", { weeks: "2" }, false);
    cache.rollWeek(latestCompletedWeek(data.runs));
  } catch {
    /* runs 확인 실패는 화면을 막지 않는다 */
  }
}

/** 같은 요청이 동시에 오면 하나로 합친다(분당 한도 아끼기) */
const inFlight = new Map<string, Promise<Fetched<unknown>>>();

async function get<T>(path: string, query: Query = {}): Promise<Fetched<T>> {
  await watchRuns();
  const key = cacheKey(path, query);
  let p = inFlight.get(key);
  if (!p) {
    p = raw<unknown>(path, query).finally(() => inFlight.delete(key));
    inFlight.set(key, p);
  }
  return p as Promise<Fetched<T>>;
}

const enc = encodeURIComponent;

export const genrank = {
  searchEntities: (q: string) =>
    get<EntitySearchResponse>("/entities/search", /\.[a-z]{2,}$/i.test(q) && !/\s/.test(q) ? { domain: q, limit: "8" } : { q, limit: "8" }),
  /** 홈페이지 주소가 이 도메인인 브랜드 */
  siteOwner: (domain: string) => get<EntitySearchResponse>("/entities/search", { domain, limit: "3" }),
  regions: () => get<RegionsResponse>("/regions"),
  overview: (id: string) => get<EntityOverviewResponse>(`/entities/${enc(id)}/overview`),
  matrix: (category: string, pin: string) => get<CategoryMatrixResponse>(`/categories/${enc(category)}/matrix`, { pin, limit: "15" }),
  graph: (category: string) => get<CategoryGraphResponse>(`/categories/${enc(category)}/graph`, { nodes: "30", domains: "30" }),
  questionResults: (slug: string) => get<QuestionResultsResponse>(`/questions/${enc(slug)}/results`),
  citations: (category: string) => get<CategoryCitationsResponse>(`/categories/${enc(category)}/citations`, { limit: "30", urls: "2" }),
};
