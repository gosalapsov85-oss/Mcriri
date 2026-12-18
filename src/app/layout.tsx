import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "МС РИРИ — tattoo & piercing", description: "Тату и пирсинг в Москве. МС Рири — записаться на сеанс." };
export default function RootLayout({ children }: { children: React.ReactNode }) { return <html lang="ru"><body>{children}</body></html>; }
