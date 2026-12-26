import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { FloatingContact } from "@/components/layout/floating-contact";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { env } from "@/config/env";
import { getBusiness } from "@/repositories/content";
import { buildContact } from "@/services/contact";
import { generalMessage } from "@/services/messages";
import "./globals.css";

const host = localFont({
  src: "../fonts/host-grotesk-latin-wght-normal.woff2",
  variable: "--font-host",
  weight: "300 800",
  display: "swap",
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

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const contact = buildContact(await getBusiness(), generalMessage("flotante"));
  return (
    <html lang="es-AR" className={host.variable}>
      <body className="flex min-h-dvh flex-col">
        <a href="#contenido" className="sr-only z-50 bg-white px-4 py-3 text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
          Saltar al contenido
        </a>
        {env.isDemo && (
          <p className="bg-glow px-4 py-2 text-center text-sm font-medium text-forest">
            Versión de demostración: los equipos y precios son ficticios.
          </p>
        )}
        <Header />
        <main id="contenido" className="flex-1">{children}</main>
        <Footer />
        <FloatingContact contact={contact} />
      </body>
    </html>
  );
}
