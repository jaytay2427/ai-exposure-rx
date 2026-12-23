import Link from "next/link";
import ErrorView from "@/components/ErrorView";
import SourceFooter from "@/components/SourceFooter";
import { GenRankError, genrank, hasApiKey } from "@/lib/genrank/client";
import type { SearchEntity } from "@/lib/genrank/types";

export const dynamic = "force-dynamic";

export default async function SearchPage({ searchParams }: { searchParams: { q?: string } }) {
  const q = (searchParams.q ?? "").trim().slice(0, 100);
  let entities: SearchEntity[] = [];
  let error: GenRankError | null = null;
  if (q.length < 2) error = new GenRankError(400, "VALIDATION_ERROR", "q");
  else if (!hasApiKey()) error = new GenRankError(0, "NO_KEY", "no key");
  else {
    try {
      entities = (await genrank.searchEntities(q)).data.entities;
    } catch (e) {
      error = e instanceof GenRankError ? e : new GenRankError(0, "NETWORK", String(e));
    }
  }
  return (
    <main>
      <p className="small">
        <Link href="/">← 처음으로</Link>
      </p>
      <h1>&lsquo;{q}&rsquo; 찾기</h1>
      {error ? (
        <ErrorView error={error} name={q} />
      ) : entities.length === 0 ? (
        <ErrorView error={new GenRankError(404, "NOT_FOUND", "none")} name={q} />
      ) : (
        <div className="card">
          <ul className="plain">
            {entities.map((e) => (
              <li key={e.id}>
                <Link prefetch={false} href={`/b/${encodeURIComponent(e.slug)}`}>
                  <b>{e.name}</b>
                </Link>
                <span className="muted">
                  {" "}
                  · {e.categories.map((c) => c.name_ko).slice(0, 3).join(", ")}
                  {e.website ? ` · ${e.website.replace(/^https?:\/\//, "")}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <SourceFooter />
    </main>
  );
}
