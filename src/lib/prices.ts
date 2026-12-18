import { DEFAULT_PRICES } from "@/config/site-config";
export type Prices = typeof DEFAULT_PRICES;
// Merge old database rows with new price keys without losing existing settings.
export function normalizePrices(value: Partial<{ tattoo: Partial<Prices['tattoo']>; piercing: Partial<Prices['piercing']> }> | null | undefined): Prices {
  return { tattoo: { ...DEFAULT_PRICES.tattoo, ...value?.tattoo }, piercing: { ...DEFAULT_PRICES.piercing, ...value?.piercing, ...(value?.piercing?.lobes === undefined && value?.piercing?.ear !== undefined ? { lobes: value.piercing.ear } : {}) } };
}
