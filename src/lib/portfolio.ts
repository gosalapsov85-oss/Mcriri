import { supabase } from "@/lib/supabase";
import type { PortfolioItem } from "@/lib/types";

// Supabase limits a single response by default, so fetch the complete collection.
export async function fetchPortfolio(): Promise<{ data: PortfolioItem[] | null; error: { message: string } | null }> {
  if (!supabase) return { data: null, error: null };
  const items: PortfolioItem[] = [];
  const pageSize = 500;
  let useCreatedAt = true;
  for (let from = 0; ; from += pageSize) {
    let query = supabase.from('portfolio').select('*');
    if (useCreatedAt) query = query.order('created_at', { ascending: false });
    const { data, error } = await query.order('id', { ascending: false }).range(from, from + pageSize - 1);
    // Some existing installations created portfolio manually without created_at.
    if (error && useCreatedAt && /created_at/i.test(error.message)) {
      useCreatedAt = false;
      items.length = 0;
      from = -pageSize;
      continue;
    }
    if (error) return { data: null, error };
    items.push(...(data as PortfolioItem[]));
    if (data.length < pageSize) return { data: items, error: null };
  }
}
