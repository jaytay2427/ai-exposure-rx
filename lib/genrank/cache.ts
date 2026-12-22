/**
 * 주 단위 응답 캐시. 키 = 경로 + 쿼리.
 * - ETag를 함께 두고 다음 요청에 If-None-Match로 보내 304를 받으면 저장해 둔 본문을 쓴다(한도 절약).
 * - 측정 주(/runs에서 completed인 최신 week_start)가 바뀌면 통째로 비운다.
 * 서버 인스턴스 메모리에만 둔다. 사용자 입력은 브랜드 이름(경로)뿐이고 개인정보는 담지 않는다.
 */

export type CacheEntry = { etag: string | null; body: unknown; storedAt: number; stale: string | null };

/** 다시 묻지 않고 쓰는 시간. 측정 주가 바뀌면 그 전에라도 캐시를 비운다 */
export const FRESH_MS = 60 * 60 * 1000;

/** API에 다시 묻지 않아도 되는 값인지. 늦은 응답(stale)은 항상 다시 묻는다 */
export function isFresh(e: CacheEntry, now = Date.now()): boolean {
  return e.stale === null && now - e.storedAt < FRESH_MS;
}

export class WeekCache {
  private map = new Map<string, CacheEntry>();
  private week: string | null = null;

  constructor(private readonly maxEntries = 500) {}

  get(key: string): CacheEntry | undefined {
    return this.map.get(key);
  }

  set(key: string, entry: CacheEntry): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, entry);
    // 오래된 것부터 버린다(삽입 순서 = 오래된 순)
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }

  /** 측정 주가 바뀌면 true를 돌려주고 캐시를 비운다 */
  rollWeek(completedWeek: string | null): boolean {
    if (!completedWeek || completedWeek === this.week) return false;
    const changed = this.week !== null;
    this.week = completedWeek;
    if (changed) this.map.clear();
    return changed;
  }

  get currentWeek(): string | null {
    return this.week;
  }

  get size(): number {
    return this.map.size;
  }
}

/** 경로와 쿼리로 캐시 키를 만든다. 쿼리 순서가 달라도 같은 키 */
export function cacheKey(path: string, query: Record<string, string | string[] | undefined>): string {
  const parts: string[] = [];
  for (const k of Object.keys(query).sort()) {
    const v = query[k];
    if (v === undefined) continue;
    for (const one of Array.isArray(v) ? v : [v]) parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(one)}`);
  }
  return parts.length ? `${path}?${parts.join("&")}` : path;
}

/** completed인 run 가운데 가장 최근 week_start */
export function latestCompletedWeek(runs: { week_start: string; status: string; scope?: string }[]): string | null {
  const done = runs.filter((r) => r.status === "completed" && (r.scope === undefined || r.scope === "national"));
  if (!done.length) return null;
  return done.map((r) => r.week_start).sort().at(-1) ?? null;
}
