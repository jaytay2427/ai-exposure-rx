import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { loadPrescription } from "@/lib/rx/load";
import { cacheFor, errorResponse } from "@/lib/rx/respond";
import { moveText } from "@/lib/rx/rss";
import { safeDecode } from "@/lib/site";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const font = (name: string) => readFile(path.join(process.cwd(), "assets/fonts", name));
let fonts: Promise<[Buffer, Buffer]> | null = null;
function loadFonts() {
  fonts ??= Promise.all([font("Pretendard-Regular.woff"), font("Pretendard-Bold.woff")]).catch((e) => {
    fonts = null;
    throw e;
  });
  return fonts;
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** 공유 카드(1200×630): 순위·지난주 대비·AI 서비스별 언급. 메신저 미리보기로도 쓴다 */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const res = await loadPrescription(safeDecode(params.id));
  if (!res.ok) return errorResponse(res.error, req.headers, "card.png");
  const { rx, sample } = res;
  const [regular, bold] = await loadFonts();
  const cat = rx.category;
  const move = moveText(rx.rank?.delta ?? null);
  const ours = rx.grid?.rows.find((r) => r.us);
  const cells = ours ? ours.cells.slice(0, 6).map((c) => ({ ...c, name: rx.grid!.surfaces.find((s) => s.model_id === c.model_id)?.name ?? c.model_id })) : [];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f7f8fb", color: "#1d2433", padding: "52px 60px", fontFamily: "Pretendard" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 30, color: "#2357d6", fontWeight: 700 }}>
            AI 노출 처방전
            {sample && <div style={{ display: "flex", marginLeft: 18, fontSize: 24, background: "#fff0c2", color: "#6b4e00", padding: "4px 16px", borderRadius: 999 }}>예시 데이터 (실제 측정값 아님)</div>}
          </div>
          <div style={{ display: "flex", fontSize: rx.entity.name.length > 14 ? 54 : 72, fontWeight: 700, marginTop: 6 }}>{cut(rx.entity.name, 22)}</div>
        </div>
        {cat ? (
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontSize: 124, fontWeight: 700, lineHeight: 1 }}>{`${cat.rank}위`}</div>
            <div style={{ display: "flex", flexDirection: "column", marginLeft: 28, fontSize: 32, color: "#5b6475" }}>
              <div style={{ display: "flex" }}>{`${cut(cat.name_ko, 18)} ${cat.total}곳 중`}</div>
              {move && <div style={{ display: "flex", fontWeight: 700, color: rx.rank!.delta! > 0 ? "#1d8a4f" : rx.rank!.delta! < 0 ? "#d33a2c" : "#5b6475" }}>{move}</div>}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 40, color: "#5b6475" }}>아직 순위가 매겨진 카테고리가 없어요</div>
        )}
        <div style={{ display: "flex" }}>
          {cells.map((c, i) => (
            <div key={c.model_id} style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: i ? 14 : 0, padding: "12px 14px", borderRadius: 18, border: `2px solid ${c.onlyUsZero ? "#d33a2c" : "#e3e7ee"}`, background: c.onlyUsZero ? "#fdecea" : "#ffffff" }}>
              <div style={{ display: "flex", fontSize: 19, lineHeight: 1.2, height: 46, color: "#5b6475" }}>{cut(c.name, 24)}</div>
              <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: c.onlyUsZero ? "#d33a2c" : "#1d2433" }}>{`${c.mentions}/${c.trials}`}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 22, color: "#5b6475" }}>
          {cells.length > 0 && <div style={{ display: "flex" }}>최근 4주 언급/답변 · 빨간 칸은 경쟁사는 나오는데 우리만 0회 (AI 노출 처방전 계산)</div>}
          <div style={{ display: "flex", marginTop: 4, fontWeight: 700 }}>
            {`출처: GenRank.com${rx.week ? ` · 측정 주 ${rx.week}` : ""}${rx.methodology ? ` · 방법론 v${rx.methodology.replace(/^v/i, "")}` : ""}`}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Pretendard", data: regular, weight: 400 },
        { name: "Pretendard", data: bold, weight: 700 },
      ],
      headers: { "Cache-Control": cacheFor(res) },
    },
  );
}
