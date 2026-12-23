import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AutoRetry from "@/components/AutoRetry";
import ErrorView from "@/components/ErrorView";
import SourceFooter from "@/components/SourceFooter";
import { keepBriefly, settled } from "@/lib/rx/keep";
import { loadQuestion } from "@/lib/rx/load";
import type { AnswerView } from "@/lib/rx/question";
import { brandPath, safeDecode } from "@/lib/site";

// 한 시간 저장해 두고 다시 쓴다: 화면을 열 때마다 API 한도(분당)를 쓰지 않게
export const revalidate = 3600;
export const generateStaticParams = () => [];
// AI 답변 원문이라 검색 결과에 따로 올리지 않는다
export const metadata: Metadata = { title: "AI별 실제 답변 | AI 노출 처방전", robots: { index: false } };

function badge(a: AnswerView): { text: string; cls: string } {
  if (a.status === "failed") return { text: "이번 주 답변을 받지 못함", cls: "badge none" };
  if (a.status === "empty") return { text: "AI 답변이 없었음", cls: "badge none" };
  if (!a.mentioned) return { text: "우리 언급 없음", cls: "badge" };
  return { text: a.rank ? `${a.rank}번째로 언급` : "언급됨", cls: "badge yes" };
}

export default async function QuestionPage({ params }: { params: { id: string; slug: string } }) {
  const id = safeDecode(params.id);
  const slug = safeDecode(params.slug);
  const res = await loadQuestion(id, slug);
  const retry = settled(res) ? null : <AutoRetry at={Date.now()} />;
  if (retry) await keepBriefly();
  if (!res.ok) {
    if (res.error.status === 301 && res.error.redirectedTo) redirect(`${brandPath(res.error.redirectedTo.slug)}/q/${encodeURIComponent(slug)}`);
    return (
      <main>
        <p className="small">
          <Link prefetch={false} href={brandPath(id)}>← 처방전으로</Link>
        </p>
        <h1>AI별 실제 답변</h1>
        <ErrorView error={res.error} name={id} />
        {retry}
        <SourceFooter />
      </main>
    );
  }
  const { view, sample, stale } = res;
  // 우리가 나온 첫 답변만 펼쳐 둔다. 없으면 첫 답변
  const openKey = (view.answers.find((a) => a.mentioned) ?? view.answers.find((a) => a.status === "ok"))?.key;
  return (
    <main>
      <p className="small">
        <Link prefetch={false} href={brandPath(view.entity.slug)}>← {view.entity.name} 처방전</Link>
      </p>
      <h1 className="question">{view.text}</h1>
      <p className="lead">
        이번 주 답변 {view.answeredCount}개 가운데 {view.mentionedCount}개에 <mark>{view.entity.name}</mark> 언급
        <span className="tag">AI 노출 처방전 계산</span>
      </p>
      {sample && (
        <p className="banner">
          <b>예시 데이터</b>예요. 질문과 답변 모두 지어낸 글이고 실제 측정값이 아니에요.
        </p>
      )}
      {stale && <p className="banner">GenRank.com이 제때 답하지 않아 {stale.replace("T", " ").slice(0, 16)}(UTC)에 계산된 값을 보여 줘요.</p>}
      {retry}
      {view.answers.length === 0 && <p className="card muted">이번 주에는 이 질문의 답변이 없어요.</p>}
      {view.answers.map((a) => {
        const b = badge(a);
        return (
          <details key={a.key} className="card answer" open={a.key === openKey}>
            <summary>
              <b>{a.model}</b> <span className={b.cls}>{b.text}</span>
              {a.last4w && (
                <span className="muted small">
                  {" "}
                  · 최근 4주 {a.last4w.mentions}/{a.last4w.trials}회
                </span>
              )}
            </summary>
            <div>
              {a.status === "ok" ? (
                <p className="answer-text">{a.parts.map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}</p>
              ) : (
                <p className="muted">보여 줄 답변 글이 없어요.</p>
              )}
              {a.others.length > 0 && (
                <p className="small" style={{ margin: "12px 0 0" }}>
                  <b>함께 나온 브랜드</b> {a.others.join(", ")}
                </p>
              )}
              {a.sites.length > 0 && (
                <>
                  <p className="small" style={{ margin: "12px 0 0" }}>
                    <b>근거로 단 사이트</b>
                  </p>
                  <ul className="small" style={{ margin: "4px 0 0", paddingLeft: 18, overflowWrap: "anywhere" }}>
                    {a.sites.map((s) => (
                      <li key={s.url}>
                        <a href={s.url} target="_blank" rel="noopener noreferrer nofollow">
                          {s.title}
                        </a>{" "}
                        <span className="muted small">({s.domain})</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </details>
        );
      })}
      <p className="muted small" style={{ marginTop: 14 }}>
        답변은 GenRank.com이 측정할 때 받은 글입니다. 굵게·제목 같은 서식 기호만 뺐고, 노란 표시는 우리 이름이 나온 곳입니다. AI가 쓴 글이라 사실과 다를 수 있어요.
      </p>
      <SourceFooter week={view.week} methodology={view.methodology} />
    </main>
  );
}
