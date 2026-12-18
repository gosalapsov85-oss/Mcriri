import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/config/site-config";

const url =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_SUPABASE_URL) ||
  SUPABASE_URL;
const key =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
  SUPABASE_ANON_KEY;

export const isSupabaseConfigured =
  !!url && !!key && !url.includes("PASTE_YOUR") && !key.includes("PASTE_YOUR");

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, key)
  : null;
