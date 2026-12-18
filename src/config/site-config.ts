// ═══════════════════════════════════════════════════════════════════
//  МС РИРИ 💿 — SITE CONFIG  ·  PASTE YOUR SUPABASE KEYS HERE (5 sec)
//  1) Supabase Dashboard → Project Settings → API
//  2) Copy URL + anon public key → paste below → Save → Done
// ═══════════════════════════════════════════════════════════════════
export const SUPABASE_URL = "https://fixijbtgcbgqiqzwvvei.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_aMx_Bu3I6rAHFYZMfSjyXg_dGTuEdYi";
// ═══════════════════════════════════════════════════════════════════
//  OFFICIAL CONTACTS
export const ARTIST_NAME = "МС Рири 💿";
export const ARTIST_HANDLE = "@ramenobaka";
export const TELEGRAM_BOOKING = "https://t.me/ramenobaka";
export const TELEGRAM_CHANNEL = "https://t.me/mc_riri_yo_wtf";
export const LOCATION = "Москва";
export const ADMIN_PATH = "/admin";
// SEO-домен и адрес возврата после входа настраиваются отдельно.
export const SITE_URL = "https://mcriri.ru";
// Пока сайт работает на Vercel. Позже можно заменить через NEXT_PUBLIC_AUTH_REDIRECT_URL.
export const AUTH_REDIRECT_URL = process.env.NEXT_PUBLIC_AUTH_REDIRECT_URL || "https://mcriri.vercel.app/";
export const DEFAULT_RPM = 0.9;
export const RPM_MIN = 0.25;
export const RPM_MAX = 2.5;
export const DEFAULT_BANNER =
  "WALK-IN СЕГОДНЯ ✦ ЗАПИСЬ ОТКРЫТА ✦ ЦЕНЫ ВЫРОСЛИ С 1 ЯНВАРЯ ✦ @ramenobaka";
export const DEFAULT_PRICES = {
  tattoo: { s: 6000, m: 12000, l: 22000, xl: 40000 },
  piercing: { tongue: 3500, septum: 3000, nostril: 2500, helix: 2000, eyebrow: 2500, ear: 2000, lobes: 2000, tragus: 3000, industrial: 4000 },
};
