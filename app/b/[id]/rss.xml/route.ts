import { loadPrescription } from "@/lib/rx/load";
import { cacheFor, errorResponse } from "@/lib/rx/respond";
import { buildRss } from "@/lib/rx/rss";
import { brandPath, safeDecode, siteOrigin } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const res = await loadPrescription(safeDecode(params.id));
  if (!res.ok) return errorResponse(res.error, req.headers, "rss.xml");
  const url = siteOrigin(req.headers) + brandPath(res.rx.entity.slug);
  return new Response(buildRss(res.rx, url, res.sample), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": cacheFor(res) },
  });
}
