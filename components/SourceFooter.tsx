/** 모든 화면 바닥: 출처 표기(GenRank.com 이용 조건)와 측정 주·방법론 버전 */
export default function SourceFooter({ week, methodology }: { week?: string | null; methodology?: string | null }) {
  return (
    <footer className="source" data-testid="source-footer">
      <p style={{ margin: 0 }}>
        출처: <a href="https://www.genrank.com">GenRank.com</a>
        {week ? ` · 측정 주 ${week}(일)` : ""}
        {methodology ? ` · 방법론 v${methodology.replace(/^v/i, "")}` : ""}
      </p>
      <p style={{ margin: "4px 0 0" }}>
        숫자는 AI 답변에 언급된 횟수이며 서비스 품질의 순위가 아닙니다. &lsquo;이번 주 할 일&rsquo;과 비율은 GenRank.com의 결론이 아니라 AI 노출 처방전이
        계산한 값입니다.
      </p>
    </footer>
  );
}
