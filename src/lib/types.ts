export type PortfolioCategory = "bw" | "color" | "lettering" | "sketch" | "piercing" | "healed";
export interface PortfolioItem {
  id: string;
  image_url: string;
  title: string;
  category: PortfolioCategory;
  featured: boolean;
  on_vinyl?: boolean;
  in_portfolio?: boolean;
  created_at?: string;
}
export interface RingItem {
  id: string;
  text: string;
  kind: "sticker" | "preview";
  image_url?: string | null;
  sort_order: number;
}
export interface SiteSettings {
  id?: number;
  banner_text: string;
  rpm: number;
  prices: Record<string, unknown>;
}
export interface IntakeForm {
  id?: string;
  name: string;
  telegram: string;
  age: number;
  service: string;
  placement: string;
  size_cm: string;
  description: string;
  photo_url?: string | null;
  health_ok: boolean;
  health_notes?: string[];
  created_at?: string;
}
