/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // 공유 카드가 읽는 글꼴 파일을 서버 묶음에 넣는다
  experimental: { outputFileTracingIncludes: { "/b/[id]/card.png": ["./assets/fonts/*.woff"] } },
};
export default nextConfig;
