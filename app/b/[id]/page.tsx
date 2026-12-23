import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AutoRetry from "@/components/AutoRetry";
import ErrorView from "@/components/ErrorView";
import ShareBox from "@/components/ShareBox";
import SourceFooter from "@/components/SourceFooter";
import Trend from "@/components/Trend";
import { keepBriefly, settled } from "@/lib/rx/keep";
import { loadPrescription } from "@/lib/rx/load";
import { mentionRate } from "@/lib/rx/gaps";
import { brandPath, safeDecode, siteOrigin } from "@/lib/site";

// 한 시간 저장해 두고 다시 쓴다: 화면을 열 때마다 API 한도(분당)를 쓰지 않게
export const revalidate = 3600;
export const generateStaticParams = () => [];

const PART_NAMES: Record<string, string> = {
  matrix: "AI별 언급 횟수",
  graph: "출처 흐름",
  regions: "지역 순위",
  questions: "상위 질문",
  sources: "우리 답변의 출처",
  trend: "순위 추이",
  categories: "카테고리 순위",
  co_mentions: "함께 언급된 브랜드",
};

const TYPE_NAMES: Record<string, string> = {
  portal: "포털",
  social: "SNS",
  community: "커뮤니티",
  directory: "업체 정보·리뷰",
  shopping: "쇼핑·예약",
  media: "언론",
  reference: "백과·참고",
  public: "공공",
  other: "기타",
};

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const res = await loadPrescription(safeDecode(params.id));
  if (!res.ok) return {};
  const { rx } = res;
  const url = siteOrigin() + brandPath(rx.entity.slug);
  const title = `${rx.entity.name}의 AI 노출 처방전`;
  const description = `${rx.category ? `${rx.category.name_ko} ${rx.category.rank}/${rx.category.total}위. ` : ""}AI 서비스별 언급과 이번 주 할 일. 출처: GenRank.com`;
  return {
    title,
    description,
    alternates: { types: { "application/rss+xml": `${url}/rss.xml` } },
    openGraph: { title, description, url, images: [{ url: `${url}/card.png`, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image" },
  };
}

export default async function PrescriptionPage({ params }: { params: { id: string } }) {
  const id = safeDecode(params.id);
  const res = await loadPrescription(id);
  const retry = settled(res) ? null : <AutoRetry at={Date.now()} />;
  if (retry) await keepBriefly();
  if (!res.ok) {
    if (res.error.status === 301 && res.error.redirectedTo) redirect(brandPath(res.error.redirectedTo.slug));
    return (
      <main>
        <p className="small">
          <Link href="/">← 처음으로</Link>
        </p>
        <h1>{id}</h1>
        <ErrorView error={res.error} name={id} />
        {retry}
        <SourceFooter />
      </main>
    );
  }
  const { rx, sample, stale } = res;
  const cat = rx.category;
  return (
    <main>
      <p className="small">
        <Link href="/">← 다른 브랜드</Link>
      </p>
      <h1>{rx.entity.name}의 AI 노출 처방전</h1>
      {sample && (
        <p className="banner" data-testid="sample-banner">
          <b>예시 데이터</b>예요. 가상의 브랜드와 숫자로 화면 구성을 보여 줍니다. 실제 측정값이 아니에요.
        </p>
      )}
      {stale && <p className="banner">GenRank.com이 제때 답하지 않아 {stale.replace("T", " ").slice(0, 16)}(UTC)에 계산된 값을 보여 줘요.</p>}
      {rx.missing.length > 0 && (
        <p className="banner">이번엔 못 읽었어요: {rx.missing.map((m) => PART_NAMES[m] ?? m).join(", ")}</p>
      )}

      {retry}

      {!cat ? (
        <div className="card">
          <h2>순위가 매겨진 카테고리가 없어요</h2>
          <p className="muted">지수에는 있지만 아직 카테고리 순위에 들어가지 않았어요. 다음 측정 주에 다시 확인해 보세요.</p>
        </div>
      ) : (
        <>
          <section className="card" aria-labelledby="rank">
            <h2 id="rank">순위 · {cat.name_ko}</h2>
            <p style={{ margin: 0 }}>
              <span className="big">{cat.rank}</span>
              <span className="muted"> / {cat.total}위</span>
              {rx.rank?.delta != null && rx.rank.delta !== 0 && (
                <span className={rx.rank.delta > 0 ? "up" : "down"}>
                  {" "}
                  {rx.rank.delta > 0 ? `▲${rx.rank.delta}` : `▼${-rx.rank.delta}`} (지난주 {rx.rank.previous}위)
                </span>
              )}
            </p>
            <p className="muted small" style={{ margin: "4px 0 0" }}>
              최근 4주 언급 {cat.mentions_4w}회 · 질문 {cat.questions}개
            </p>
            <Trend segments={rx.trend} />
          </section>

          <section className="card" aria-labelledby="actions">
            <h2 id="actions">
              이번 주 할 일<span className="tag">AI 노출 처방전 계산</span>
            </h2>
            <ol className="actions">
              {rx.actions.map((a, i) => (
                <li key={i}>
                  <b>{a.title}</b>
                  <div className="muted small">{a.why}</div>
                  <details>
                    <summary>근거 보기</summary>
                    <ul className="small" style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                      {a.evidence.map((e) => (
                        <li key={e.path}>
                          {e.label}: <code>GET {e.path}</code>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ol>
          </section>

          {rx.grid && (
            <section className="card" aria-labelledby="grid">
              <h2 id="grid">AI 서비스별 언급 (언급/답변, 최근 4주)</h2>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>브랜드</th>
                      {rx.grid.surfaces.map((s) => (
                        <th key={s.model_id}>{s.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rx.grid.rows.map((r) => (
                      <tr key={r.id} className={r.us ? "us" : undefined}>
                        <td>
                          {r.rank != null ? `${r.rank}. ` : ""}
                          {r.name}
                          {r.us ? " (우리)" : ""}
                        </td>
                        {r.cells.map((c) => (
                          <td key={c.model_id} className={c.onlyUsZero ? "zero" : undefined} title={mentionRate(c.mentions, c.trials) != null ? `${mentionRate(c.mentions, c.trials)}%` : undefined}>
                            {c.mentions}/{c.trials}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted small" style={{ margin: "8px 0 0" }}>
                빨간 칸: 경쟁 상위 3곳 가운데 한 곳 이상은 언급됐는데 우리만 0회인 AI 서비스<span className="tag">AI 노출 처방전 계산</span>
              </p>
            </section>
          )}

          {rx.sources && (
            <section className="card" aria-labelledby="sources">
              <h2 id="sources">
                출처 갭<span className="tag">AI 노출 처방전 계산</span>
              </h2>
              {rx.sources.length === 0 ? (
                <p className="muted">경쟁사보다 뒤진 사이트가 보이지 않아요.</p>
              ) : (
                <ul className="plain">
                  {rx.sources.map((g) => (
                    <li key={g.domain}>
                      <b>{g.domain}</b> <span className="muted small">({TYPE_NAMES[g.type] ?? g.type})</span>
                      <div className="muted small">
                        함께 인용된 답변: {g.rivals.map((r) => `${r.name} ${r.answers}개`).join(", ")} · 우리 {g.ours}개
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <p className="muted small" style={{ margin: "8px 0 0" }}>최근 4주, AI 답변이 브랜드를 추천하면서 근거로 단 사이트 가운데 우리가 없거나 경쟁사보다 뚜렷이 적은 곳</p>
            </section>
          )}

          {rx.regions.length > 0 && (
            <section className="card" aria-labelledby="regions">
              <h2 id="regions">지역 순위</h2>
              <ul className="plain">
                {rx.regions.slice(0, 10).map((r) => (
                  <li key={`${r.region}-${r.category}`}>
                    {r.region} · {r.category} <b>{r.rank}위</b> <span className="muted small">({r.week})</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {rx.questions.length > 0 && (
            <section className="card" aria-labelledby="questions">
              <h2 id="questions">우리가 언급된 상위 질문</h2>
              <p className="muted small" style={{ margin: 0 }}>질문을 누르면 AI 서비스별 실제 답변을 볼 수 있어요.</p>
              <ul className="plain">
                {rx.questions.map((q) => (
                  <li key={q.slug}>
                    <Link prefetch={false} href={`${brandPath(rx.entity.slug)}/q/${encodeURIComponent(q.slug)}`}>{q.text}</Link> <span className="muted small">(4주 언급 비율 {Math.round(q.inclusion <= 1 ? q.inclusion * 100 : q.inclusion)}%)</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {cat && <ShareBox name={rx.entity.name} url={siteOrigin() + brandPath(rx.entity.slug)} />}
      <SourceFooter week={rx.week} methodology={rx.methodology} />
    </main>
  );
}
