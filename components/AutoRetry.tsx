"use client";

import { useEffect } from "react";

const KEEP_MS = 60_000;
const MAX_TRIES = 5;

/**
 * 못 읽은 화면을 스스로 다시 연다. 저장 시간(1분)이 지난 화면이면 3초 뒤(서버가 그사이 새로 만든다), 아니면 1분이 되는 때에.
 * 계속 안 되면 다섯 번에서 멈춘다.
 */
export default function AutoRetry({ at }: { at: number }) {
  useEffect(() => {
    const key = `retry:${location.pathname}`;
    let n = 0;
    try {
      n = Number(sessionStorage.getItem(key)) || 0;
    } catch {
      return; // 횟수를 셀 수 없으면 끝없이 다시 열 수 있어 하지 않는다
    }
    if (n >= MAX_TRIES) return;
    const t = setTimeout(
      () => {
        sessionStorage.setItem(key, String(n + 1));
        location.reload();
      },
      Math.max(3_000, at + KEEP_MS + 2_000 - Date.now()),
    );
    return () => clearTimeout(t);
  }, [at]);
  return <p className="muted small">1분쯤 뒤 자동으로 다시 열어요.</p>;
}
