import type { TrendPoint } from "@/lib/genrank/types";

/** 4주 순위 꺾은선(위로 갈수록 높은 순위). 방법론 major 버전이 바뀐 곳에서 선을 끊는다 */
export default function Trend({ segments }: { segments: TrendPoint[][] }) {
  const pts = segments.flat();
  if (pts.length < 2) return null;
  const W = 300;
  const H = 80;
  const ranks = pts.map((p) => p.rank);
  const min = Math.min(...ranks);
  const max = Math.max(...ranks);
  const x = (i: number) => 16 + (i * (W - 32)) / (pts.length - 1);
  const y = (r: number) => (max === min ? H / 2 : 22 + ((r - min) * (H - 30)) / (max - min));
  let i = 0;
  const lines = segments.map((seg) => seg.map((p) => [x(i++), y(p.rank), p] as const));
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} width="100%" role="img" aria-label={`순위 추이: ${pts.map((p) => `${p.week_start} ${p.rank}위`).join(", ")}`}>
      {lines.map((seg, s) => (
        <g key={s}>
          <polyline fill="none" stroke="#2357d6" strokeWidth="2.5" points={seg.map(([a, b]) => `${a},${b}`).join(" ")} />
          {seg.map(([a, b, p]) => (
            <g key={p.week_start}>
              <circle cx={a} cy={b} r="4" fill="#2357d6" />
              <text x={a} y={b - 8} fontSize="11" textAnchor="middle" fill="#1d2433">
                {p.rank}
              </text>
              <text x={a} y={H + 14} fontSize="10" textAnchor="middle" fill="#5b6475">
                {p.week_start.slice(5)}
              </text>
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}
