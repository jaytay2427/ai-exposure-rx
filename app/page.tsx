import Link from "next/link";
import SourceFooter from "@/components/SourceFooter";
import { EXAMPLES } from "@/lib/examples";

export default function Home() {
  return (
    <main>
      <h1>AI 노출 처방전</h1>
      <p className="lead">
        우리 브랜드를 ChatGPT·Gemini·네이버 AI 같은 AI 서비스가 이번 주에 몇 번 추천했는지, 어느 AI에서 빠졌는지, 경쟁사는 어느 사이트를 근거로
        추천됐는지 보고 이번 주 할 일 3개를 받아 보세요.
      </p>
      <form action="/search" method="get" className="search" role="search">
        <input name="q" placeholder="브랜드 이름 또는 홈페이지 주소" aria-label="브랜드 이름 또는 홈페이지 주소" minLength={2} maxLength={100} required />
        <button type="submit">찾기</button>
      </form>
      <div className="chips" aria-label="예시 브랜드">
        {EXAMPLES.map((e) => (
          <Link prefetch={false} key={e.id} href={`/b/${encodeURIComponent(e.id)}`} className="chip">
            {e.label}
          </Link>
        ))}
        <Link href="/b/sample" className="chip sample">
          예시 데이터로 보기
        </Link>
      </div>

      <div className="card">
        <h2>한 장에 모으는 것</h2>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li>카테고리 순위와 4주 추이</li>
          <li>AI 서비스별 언급 횟수: 경쟁 상위 3곳은 나오는데 우리만 0인 칸</li>
          <li>경쟁사가 추천될 때 근거로 인용된 사이트 가운데 우리와는 연결되지 않은 곳</li>
          <li>지역 순위</li>
          <li>위 데이터로 정한 이번 주 할 일 3개(근거 숫자와 API 경로 포함)</li>
        </ul>
      </div>
      <SourceFooter />
    </main>
  );
}
