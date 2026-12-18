import { supabase } from "@/lib/supabase";
import type { PortfolioItem } from "@/lib/types";

// Supabase limits a single response by default. Fetch pages so the vinyl and
// admin do not silently stop showing works once the collection grows.
export async function fetchPortfolio(): Promise<{ data: PortfolioItem[] | null; error: { message: string } | null }> {
  if (!supabase) return { data: null, error: null };
  const items: PortfolioItem[] = [];
  const pageSize = 500;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase.from('portfolio').select('*').order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, from + pageSize - 1);
    if (error) return { data: null, error };
    items.push(...(data as PortfolioItem[]));
    if (data.length < pageSize) return { data: items, error: null };
  }
}
