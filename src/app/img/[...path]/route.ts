import { SUPABASE_URL } from "@/config/site-config";

export const runtime = "edge";

const base = process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  if (!base || base.includes("PASTE_YOUR")) return new Response("Not found", { status: 404 });
  const upstream = `${base}/storage/v1/object/public/${path.map(encodeURIComponent).join("/")}`;

  try {
    const response = await fetch(upstream, { cache: "force-cache" });
    if (!response.ok || !response.body) return new Response("Not found", { status: 404 });
    return new Response(response.body, {
      status: 200,
      headers: {
        "content-type": response.headers.get("content-type") || "image/webp",
        "cache-control": "public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
