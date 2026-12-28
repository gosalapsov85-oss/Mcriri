import type { Metadata } from "next";
import { SITE_URL } from "@/config/site-config";
import "@fontsource-variable/manrope";
import "@fontsource-variable/unbounded";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "МС Рири 💿 — тату и пирсинг в Москве",
  description: "Графические татуировки, эскизы и пирсинг в Москве. Запись к МС Рири — @ramenobaka.",
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: SITE_URL, siteName: "МС Рири 💿", title: "МС Рири 💿 — тату и пирсинг в Москве", description: "Твоё тело. Твоя история. Твои правила.", images: [{ url: "/og.jpg", alt: "МС Рири — тату и пирсинг" }], locale: "ru_RU" },
  twitter: { card: "summary_large_image", title: "МС Рири 💿 — тату и пирсинг в Москве", description: "Графика и пирсинг с характером.", images: ["/og.jpg"] },
};
export default function RootLayout({ children }: { children: React.ReactNode }) { return <html lang="ru"><body>{children}</body></html>; }
