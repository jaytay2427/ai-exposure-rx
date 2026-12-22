"use client";

import { useState } from "react";

/** 주간 변화 받기: 공유 카드와 RSS 주소. 이메일이나 로그인을 받지 않는다 */
export default function ShareBox({ name, url }: { name: string; url: string }) {
  const [done, setDone] = useState<"link" | "rss" | "fail" | null>(null);
  const rss = `${url}/rss.xml`;
  const card = `${url.replace(/^https?:\/\/[^/]+/, "")}/card.png`;

  const copy = async (text: string, what: "link" | "rss") => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(what);
    } catch {
      setDone("fail");
    }
  };
  const share = async () => {
    if (!navigator.share) return copy(url, "link");
    try {
      await navigator.share({ title: `${name}의 AI 노출 처방전`, url });
    } catch (e) {
      // 사용자가 공유 창을 닫은 것은 그대로 둔다
      if (!(e instanceof DOMException && e.name === "AbortError")) await copy(url, "link");
    }
  };

  return (
    <section className="card" aria-labelledby="share">
      <h2 id="share">주간 변화 받기</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={card} alt={`${name}의 순위와 AI 서비스별 언급을 담은 공유 카드`} width={1200} height={630} loading="lazy" className="share-card" />
      <div className="btns">
        <button type="button" className="btn" onClick={share}>
          링크 공유
        </button>
        <a className="btn sub" href={card} download={`${name}-AI노출처방전.png`}>
          카드 저장
        </a>
      </div>
      <p className="small" style={{ margin: "14px 0 6px" }}>
        RSS 구독 앱에 이 주소를 넣으면 매주 순위 변화와 할 일이 도착해요. 이메일도 로그인도 필요 없어요.
      </p>
      <code className="rss">{rss}</code>
      <div className="btns">
        <button type="button" className="btn sub" onClick={() => copy(rss, "rss")}>
          RSS 주소 복사
        </button>
      </div>
      <p className="small muted" role="status" style={{ margin: "8px 0 0", minHeight: 20 }}>
        {done === "link" && "링크를 복사했어요."}
        {done === "rss" && "RSS 주소를 복사했어요."}
        {done === "fail" && "복사하지 못했어요. 주소를 길게 눌러 복사해 주세요."}
      </p>
    </section>
  );
}
