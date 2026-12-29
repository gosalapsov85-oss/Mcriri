import { put } from "@vercel/blob";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/config/site-config";

export const runtime = "nodejs";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY;

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) return Response.json({ error: "Нужно войти в админку" }, { status: 401 });

  // Only a signed-in artist may write to the storage.
  const who = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: supabaseKey, authorization: `Bearer ${token}` },
  }).catch(() => null);
  if (!who?.ok) return Response.json({ error: "Нужно войти в админку" }, { status: 401 });

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return Response.json({ error: "blob-not-configured" }, { status: 501 });
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Файл не получен" }, { status: 400 });

  try {
    const blob = await put(file.name || "photo.webp", file, {
      access: "public",
      contentType: file.type || "image/webp",
      addRandomSuffix: true,
    });
    return Response.json({ url: blob.url });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Неизвестная ошибка";
    // A private store rejects public uploads; the message is shown in the admin panel.
    return Response.json(
      { error: `Файловое хранилище не приняло фото: ${detail}. Проверьте, что хранилище в Vercel создано с доступом Public.` },
      { status: 400 },
    );
  }
}
