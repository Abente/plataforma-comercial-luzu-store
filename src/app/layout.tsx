import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { env } from "@/config/env";
import { getBusiness } from "@/repositories/content";
import "./globals.css";

const host = localFont({
  src: "../fonts/host-grotesk-latin-wght-normal.woff2",
  variable: "--font-host",
  weight: "300 800",
  display: "swap",
  // Medidas propias en globals.css: las automáticas eran más anchas y el texto saltaba al cargar.
  adjustFontFallback: false,
  fallback: ["Host respaldo"],
});

export const viewport: Viewport = { themeColor: "#10271e" };

export async function generateMetadata(): Promise<Metadata> {
  const { locality, area } = await getBusiness();
  const place = (locality ?? area) ? ` en ${locality ?? area}` : "";
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: `iPhone nuevos y usados${place} | Luzu Store`, template: "%s | Luzu Store" },
    description: `Comprá tu iPhone nuevo o usado${place}, entregá el tuyo como parte de pago o pedí servicio técnico. Atención personalizada con cita previa.`,
    openGraph: { siteName: "Luzu Store", locale: "es_AR", type: "website" },
    twitter: { card: "summary_large_image" },
    robots: env.isIndexable ? undefined : { index: false, follow: false },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={host.variable}>
      <body>{children}</body>
    </html>
  );
}
