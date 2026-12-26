/** Demo navegable sin servidor: las mismas páginas del sitio, resueltas en el navegador. */
import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import Advisor from "@/app/(sitio)/asesor/page";
import Booking from "@/app/(sitio)/agendar/page";
import Compare from "@/app/(sitio)/comparar/page";
import Contact from "@/app/(sitio)/contacto/page";
import Product from "@/app/(sitio)/equipos/[slug]/page";
import Catalog from "@/app/(sitio)/equipos/page";
import About from "@/app/(sitio)/nosotros/page";
import NotFound from "@/app/(sitio)/not-found";
import Home from "@/app/(sitio)/page";
import TradeIn from "@/app/(sitio)/plan-canje/page";
import Faq from "@/app/(sitio)/preguntas-frecuentes/page";
import Privacy from "@/app/(sitio)/privacidad/page";
import Repair from "@/app/(sitio)/servicio-tecnico/page";
import Terms from "@/app/(sitio)/terminos/page";
import Credits from "@/app/(sitio)/creditos/page";
import { FloatingContact } from "@/components/layout/floating-contact";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { getBusiness } from "@/repositories/content";
import { buildContact } from "@/services/contact";
import { generalMessage } from "@/services/messages";
import { useLocation } from "./shims/navigation";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string>> };
type Page = (props: Props) => ReactNode | Promise<ReactNode>;

const PAGES = {
  "/": Home, "/equipos": Catalog, "/plan-canje": TradeIn, "/servicio-tecnico": Repair, "/asesor": Advisor, "/agendar": Booking, "/comparar": Compare,
  "/nosotros": About, "/preguntas-frecuentes": Faq, "/contacto": Contact, "/privacidad": Privacy, "/terminos": Terms, "/creditos": Credits,
} as Record<string, Page>;

/** Las páginas son funciones async sin hooks: se las llama y se dibuja el resultado. */
async function load(location: string): Promise<ReactNode> {
  const [path = "/", query = ""] = location.split("?");
  const slug = /^\/equipos\/(.+)$/.exec(path)?.[1];
  const page = slug ? (Product as Page) : PAGES[path];
  if (!page) return <NotFound />;
  try {
    return await page({
      params: Promise.resolve({ slug: slug ?? "" }),
      searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(query))),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return <NotFound />;
    throw error;
  }
}

function App({ header, footer, floating }: { header: ReactNode; footer: ReactNode; floating: ReactNode }) {
  const location = useLocation();
  const [view, setView] = useState<{ path: string; node: ReactNode }>();
  useEffect(() => {
    let current = true;
    void load(location).then((node) => {
      if (current) setView({ path: location.split("?")[0] ?? "/", node });
    });
    return () => { current = false; };
  }, [location]);
  return (
    <>
      <p className="bg-glow px-4 py-2 text-center text-sm font-medium text-forest">
        Versión de demostración: los equipos y precios son ficticios.
      </p>
      {header}
      <main id="contenido" tabIndex={-1} className="flex-1 outline-none">
        <div key={view?.path}>{view?.node}</div>
      </main>
      {footer}
      {floating}
    </>
  );
}

const [header, footer, business] = await Promise.all([Header(), Footer(), getBusiness()]);
createRoot(document.getElementById("app")!).render(
  <App
    header={header}
    footer={footer}
    floating={<FloatingContact contact={buildContact(business, generalMessage("flotante"))} />}
  />,
);
