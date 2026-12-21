import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 노출 처방전",
  description: "ChatGPT·Gemini·네이버 AI 같은 AI 서비스가 우리 브랜드를 얼마나 추천했는지, 어디서 빠졌는지, 이번 주에 무엇을 고칠지 보여 줍니다. 출처: GenRank.com",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
