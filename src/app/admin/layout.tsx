import type { Metadata } from "next";
export const metadata: Metadata = { title: "Управление студией — МС Рири", alternates: { canonical: "/admin" }, robots: { index: false, follow: false }, openGraph: { url: "/admin" } };
export default function AdminLayout({ children }: { children: React.ReactNode }) { return children; }
