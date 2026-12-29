const STORAGE_MARKER = "/storage/v1/object/public/";

// Storage files are served through our own domain, so a slow or throttled path to
// Supabase never blocks the page from finishing its images.
export function publicImageUrl(url: string): string {
  if (!url) return url;
  const clean = url.split("?")[0];
  const at = clean.indexOf(STORAGE_MARKER);
  if (at === -1) return url;
  return "/img/" + clean.slice(at + STORAGE_MARKER.length);
}
