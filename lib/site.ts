/** 배포 주소. SITE_URL이 있으면 그것을, 없으면 요청이 들어온 주소를 쓴다. 저장해 두는 화면에서는 요청을 볼 수 없어 h 없이 부른다 */
export function siteOrigin(h: { get(name: string): string | null } | null = null, env = process.env.SITE_URL): string {
  if (env && /^https?:\/\//.test(env)) return env.replace(/\/+$/, "");
  const host = (h?.get("x-forwarded-host") ?? h?.get("host") ?? "").split(",")[0].trim();
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return "http://localhost:3000";
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  return `${local ? "http" : "https"}://${host}`;
}

export const brandPath = (slug: string) => `/b/${encodeURIComponent(slug)}`;

/** 잘못된 % 표기가 들어와도 오류를 내지 않는다 */
export function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
