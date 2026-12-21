import Link from "next/link";
import type { GenRankError } from "@/lib/genrank/client";
import { errorMessage } from "@/lib/rx/errors";

export default function ErrorView({ error, name }: { error: GenRankError; name?: string }) {
  const m = errorMessage(error, name);
  return (
    <div className="card" role="alert">
      <h2>{m.title}</h2>
      <p className="muted">{m.body}</p>
      <p style={{ margin: "12px 0 0" }}>
        <Link href="/" className="btn">
          다른 브랜드 찾기
        </Link>{" "}
        <Link href="/b/sample" className="chip sample">
          예시 처방전 보기
        </Link>
      </p>
    </div>
  );
}
