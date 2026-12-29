import { supabase } from "@/lib/supabase";

// Photos live in Vercel Blob when it is configured: the files are then delivered by
// the same CDN as the site, which is far more reliable from Russia than a direct
// path to Supabase Storage. Supabase Storage stays as the fallback.
export let lastUploadWarning = "";

export async function uploadPhoto(file: File): Promise<string> {
  lastUploadWarning = "";
  const client = supabase;
  const token = client ? (await client.auth.getSession()).data.session?.access_token : undefined;

  if (token) {
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body,
      });
      if (response.ok) {
        const data = (await response.json()) as { url?: string };
        if (data?.url) return data.url;
      } else if (response.status !== 501) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        // Keep the photo safe by falling back, but tell the owner what is wrong.
        lastUploadWarning = data?.error || `Хранилище файлов ответило ошибкой ${response.status}`;
      }
    } catch {
      // Fall back to Supabase Storage below.
    }
  }

  if (!client) throw new Error("Хранилище недоступно");
  const path = `${crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const { error } = await client.storage.from("portfolio").upload(path, file, { contentType: file.type });
  if (error) throw new Error(error.message);
  return client.storage.from("portfolio").getPublicUrl(path).data.publicUrl;
}
