import type { ReactNode } from "react";
import { CampaignCapture } from "@/components/commerce/campaign-capture";
import { env } from "@/config/env";
import { getBusiness } from "@/repositories/content";
import { buildContact } from "@/services/contact";
import { generalMessage } from "@/services/messages";
import { FloatingContact } from "./floating-contact";
import { Footer } from "./footer";
import { Header } from "./header";

export async function SiteShell({ children }: { children: ReactNode }) {
  const contact = buildContact(await getBusiness(), generalMessage("flotante"));
  return (
    // data-medicion: hay base donde registrar clics. Sin ella el navegador no envía nada.
    <div className="flex min-h-dvh flex-col" data-medicion={env.hasDatabase || undefined}>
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
      <CampaignCapture />
    </div>
  );
}
