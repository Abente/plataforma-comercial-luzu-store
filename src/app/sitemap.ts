import type { MetadataRoute } from "next";
import { env } from "@/config/env";
import { getPublicProducts } from "@/services/catalog";

export const revalidate = 300;

const PAGES = ["", "/equipos", "/plan-canje", "/servicio-tecnico", "/asesor", "/comparar", "/agendar", "/nosotros", "/preguntas-frecuentes", "/contacto"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getPublicProducts();
  return [
    ...PAGES.map((path) => ({ url: `${env.siteUrl}${path}` })),
    ...products.map((p) => ({ url: `${env.siteUrl}/equipos/${p.slug}`, lastModified: p.confirmedAt })),
  ];
}
