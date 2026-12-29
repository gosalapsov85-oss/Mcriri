import sharp from "sharp";
import { SUPABASE_URL } from "@/config/site-config";

export const runtime = "nodejs";

const base = process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL;
const ALLOWED_WIDTHS = [320, 640, 900, 1280];

function safeDecode(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

// Storage occasionally answers 429/5xx under a burst of requests.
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
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const miss = () =>
    new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });

  const { path } = await params;
  if (!base || base.includes("PASTE_YOUR")) return miss();

  const encoded = path.map(segment => encodeURIComponent(safeDecode(segment))).join("/");
  const response = await loadImage(`${base}/storage/v1/object/public/${encoded}`);
  if (!response) return miss();

  const requested = Number(new URL(request.url).searchParams.get("w") || 0);
  const width = ALLOWED_WIDTHS.includes(requested) ? requested : 0;
  const contentType = response.headers.get("content-type") || "image/webp";

  // Visitors on a slow link cannot wait for a multi-megabyte original, so send a
  // resized WebP instead. The browser and CDN both keep it for a year.
  if (width && contentType.startsWith("image/")) {
    try {
      const buffer = Buffer.from(await response.arrayBuffer());
      const resized = await sharp(buffer)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 78 })
        .toBuffer();
      return new Response(new Uint8Array(resized), {
        status: 200,
        headers: {
          "content-type": "image/webp",
          "cache-control":
            "public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable",
          "x-content-type-options": "nosniff",
        },
      });
    } catch {
      // Fall through to the original when sharp cannot decode the file.
    }
  }

  return new Response(response.body, {
    status: 200,
    headers: {
      "content-type": contentType,
      "cache-control":
        "public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
