import type { QuestionResultsResponse } from "@/lib/genrank/types";

/** 질문 하나의 AI별 답변을 화면에 맞게 모은다(순수 함수) */

export type TextPart = { text: string; hit: boolean };

export type AnswerView = {
  key: string;
  model: string;
  status: "ok" | "empty" | "failed";
  /** 이 답변에서 우리가 몇 번째로 언급됐는지. 언급되지 않았으면 null (GenRank.com이 읽어 낸 값) */
  mentioned: boolean;
  rank: number | null;
  /** 최근 4주 이 질문에서 우리가 언급된 답변/전체 답변 */
  last4w: { mentions: number; trials: number } | null;
  parts: TextPart[];
  others: string[];
  sites: { url: string; domain: string; title: string }[];
};

export type QuestionView = {
  entity: { slug: string; name: string };
  text: string;
  week: string;
  methodology: string;
  answers: AnswerView[];
  mentionedCount: number;
  answeredCount: number;
};

type Entity = { id: string; slug: string; name: string; aliases: string[] };

export function buildQuestionView(res: QuestionResultsResponse, us: Entity): QuestionView {
  const names = new Map(res.models.map((m) => [m.model_id, m.name]));
  const order = new Map(res.models.map((m, i) => [m.model_id, i]));
  const terms = [us.name, ...us.aliases];
  const answers = [...res.responses]
    .sort((a, b) => (order.get(a.model_id) ?? 99) - (order.get(b.model_id) ?? 99))
    .map((r, i): AnswerView => {
      const mine = r.entities.find((e) => e.id === us.id);
      const cell = res.cells_4w.cells.find((c) => c.model_id === r.model_id && c.entity_id === us.id);
      const text = r.response_text?.trim() ?? "";
      return {
        key: `${r.model_id}-${i}`,
        model: names.get(r.model_id) ?? r.model_id,
        status: r.status === "ok" && !text ? "empty" : r.status,
        mentioned: Boolean(mine),
        rank: mine?.rank ?? null,
        last4w: cell ? { mentions: cell.mentions, trials: cell.trials } : null,
        parts: highlight(plainText(text), terms),
        others: r.entities.filter((e) => e.id !== us.id).map((e) => e.name),
        sites: uniqueSites(r.citations),
      };
    });
  return {
    entity: { slug: us.slug, name: us.name },
    text: res.question.text,
    week: res.week_start,
    methodology: res.methodology_version,
    answers,
    mentionedCount: answers.filter((a) => a.mentioned).length,
    answeredCount: answers.filter((a) => a.status === "ok").length,
  };
}

/** 굵게(**)와 제목(#) 같은 서식 기호만 뺀다. 글은 바꾸지 않는다 */
export function plainText(s: string): string {
  return s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#{1,6}\s+/gm, "");
}

/** 우리 이름(별칭 포함)이 나온 곳을 나눈다. 긴 이름부터 찾고, 한 글자 별칭은 엉뚱한 곳에 걸려서 뺀다 */
export function highlight(text: string, terms: string[]): TextPart[] {
  const list = [...new Set(terms.map((t) => t.trim()).filter((t) => t.length >= 2))].sort((a, b) => b.length - a.length);
  if (!text) return [];
  if (!list.length) return [{ text, hit: false }];
  const re = new RegExp(`(${list.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return text
    .split(re)
    .map((t, i) => ({ text: t, hit: i % 2 === 1 }))
    .filter((p) => p.text);
}

function uniqueSites(citations: QuestionResultsResponse["responses"][number]["citations"]): AnswerView["sites"] {
  const seen = new Set<string>();
  const out: AnswerView["sites"] = [];
  for (const c of citations) {
    // 답변에 섞여 온 주소라 http(s)만 링크로 만든다
    if (!/^https?:\/\//i.test(c.url) || seen.has(c.url)) continue;
    seen.add(c.url);
    out.push({ url: c.url, domain: c.domain, title: c.title?.trim() || c.domain });
  }
  return out;
}
