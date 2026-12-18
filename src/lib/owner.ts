import type { SupabaseClient } from "@supabase/supabase-js";

export type OwnerSource = "site_is_owner" | "is_admin" | "legacy";
export type OwnerCheck = { owner: boolean; source: OwnerSource; warning?: string };

// Missing RPCs report PGRST202 or a PostgREST schema-cache message.
const isMissingFunction = (error: { code?: string; message: string }) =>
  error.code === "PGRST202" || /could not find the function|schema cache|does not exist/i.test(error.message);

/**
 * The newest database defines site_is_owner(). Older projects only have is_admin(),
 * and an un-migrated project has neither. Keep the owner in and make the gap loud
 * instead of locking the artist out of their own studio.
 */
export async function checkOwner(client: SupabaseClient): Promise<OwnerCheck> {
  const primary = await client.rpc("site_is_owner");
  if (!primary.error) return { owner: primary.data === true, source: "site_is_owner" };
  if (!isMissingFunction(primary.error)) return { owner: false, source: "site_is_owner" };

  const secondary = await client.rpc("is_admin");
  if (!secondary.error) {
    if (secondary.data !== true) return { owner: false, source: "is_admin" };
    return {
      owner: true,
      source: "is_admin",
      warning: "В базе нет функции site_is_owner(): работают старые правила. Примените supabase/fix_live_access.sql.",
    };
  }
  if (!isMissingFunction(secondary.error)) return { owner: false, source: "is_admin" };

  const { data } = await client.auth.getUser();
  if (!data.user) return { owner: false, source: "legacy" };
  return {
    owner: true,
    source: "legacy",
    warning: "База не обновлена: нет ни site_is_owner(), ни is_admin(). Доступ открыт вошедшему аккаунту. Примените supabase/fix_live_access.sql и отключите регистрацию в Supabase.",
  };
}
