import type { Prescription } from "./prescription";
import { rankChange } from "./gaps";

/** 주간 변화 RSS(순수 함수). 측정 주마다 글 하나, 가장 최근 주에는 이번 주 할 일도 넣는다 */
export function buildRss(rx: Prescription, url: string, sample = false): string {
  const cat = rx.category;
  const mark = sample ? "[예시 데이터] " : "";
  const points = [...rx.points].sort((a, b) => a.week_start.localeCompare(b.week_start));
  const items = cat
    ? points
        .map((p, i) => {
          const c = rankChange(points.slice(0, i + 1))!;
          const latest = i === points.length - 1;
          const move = moveText(c.delta);
          const lines = [
            `${cat.name_ko} ${c.rank}위 (전체 ${c.total}곳)${move ? `, ${move}` : ""}`,
            ...(latest && rx.actions.length ? ["이번 주 할 일 (AI 노출 처방전 계산)", ...rx.actions.map((a, n) => `${n + 1}. ${a.title} - ${a.why}`)] : []),
            `출처: GenRank.com · 측정 주 ${p.week_start} · 방법론 v${p.methodology_version.replace(/^v/i, "")}`,
          ];
          return `    <item>
      <title>${esc(`${mark}${rx.entity.name}: ${cat.name_ko} ${c.rank}위${move ? ` (${move})` : ""}`)}</title>
      <link>${esc(url)}</link>
      <guid isPermaLink="false">${esc(`${rx.entity.id}:${cat.key}:${p.week_start}`)}</guid>
      <pubDate>${new Date(`${p.week_start}T00:00:00+09:00`).toUTCString()}</pubDate>
      <description>${esc(lines.map((l) => `<p>${esc(l)}</p>`).join(""))}</description>
    </item>`;
        })
        .reverse()
    : [];
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(`${mark}${rx.entity.name}의 AI 노출 처방전`)}</title>
    <link>${esc(url)}</link>
    <description>${esc("AI 서비스가 우리 브랜드를 추천한 순위의 주간 변화와 이번 주 할 일. 출처: GenRank.com")}</description>
    <language>ko</language>
    <ttl>720</ttl>
    <atom:link href="${esc(`${url}/rss.xml`)}" rel="self" type="application/rss+xml"/>
${items.join("\n")}
  </channel>
</rss>
`;
}

/** 순위 변화 한마디. 비교할 수 없으면 빈 글 */
export function moveText(delta: number | null): string {
  if (delta === null) return "";
  if (delta === 0) return "지난주와 같음";
  return `지난주보다 ${Math.abs(delta)}계단 ${delta > 0 ? "상승" : "하락"}`;
}

/** XML에 쓸 수 없는 제어 문자는 빼고, 특수 문자는 바꾼다 */
export function esc(s: string): string {
  return s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
