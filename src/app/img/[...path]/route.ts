import { SUPABASE_URL } from "@/config/site-config";

export const runtime = "edge";

const base = process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL;

function safeDecode(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

// Storage can answer 429/5xx under a burst of requests, so try a few times before
// giving up: a single hiccup must not leave a hole in the gallery.
async function loadImage(upstream: string) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(upstream, { cache: "force-cache" });
      if (response.ok && response.body) return response;
      if (response.status !== 429 && response.status < 500) return null;
    } catch {
      // Network flake, retry.
    }
    await new Promise(resolve => setTimeout(resolve, 120 * (attempt + 1)));
  }
  return null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  if (!base || base.includes("PASTE_YOUR")) {
    return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  }

  const encoded = path.map(segment => encodeURIComponent(safeDecode(segment))).join("/");
  const response = await loadImage(`${base}/storage/v1/object/public/${encoded}`);

  if (!response) {
    // Never cache a miss: the next visit should try again instead of remembering a blank.
    return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  }

  return new Response(response.body, {
    status: 200,
    headers: {
      "content-type": response.headers.get("content-type") || "image/webp",
      "cache-control": "public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
