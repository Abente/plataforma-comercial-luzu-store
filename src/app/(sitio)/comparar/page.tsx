import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Battery } from "@/components/commerce/battery";
import { ContactLink } from "@/components/commerce/contact-link";
import { ProductPhoto } from "@/components/commerce/product-photo";
import { PageIntro } from "@/components/layout/page-intro";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { bestFor, MAX_COMPARE } from "@/domain/compare";
import { formatStorage, getModel } from "@/domain/iphone-models";
import { CONDITION_LABEL, DELIVERY_LABEL, formatUsd, productTitle, toSelection, type PublicProduct } from "@/domain/product";
import { USE_LABEL, USES } from "@/domain/requests";
import { getBusiness } from "@/repositories/content";
import { getPublicProducts } from "@/services/catalog";
import { buildContact } from "@/services/contact";
import { productMessage } from "@/services/messages";

export const metadata: Metadata = {
  title: "Comparar equipos",
  description: "Compará hasta tres iPhone disponibles: precio, batería, estado, garantía y diferencias entre modelos.",
  alternates: { canonical: "/comparar" },
};

const ROWS: [string, (p: PublicProduct) => ReactNode][] = [
  ["Precio", (p) => <span className="text-lg font-medium tabular-nums">{formatUsd(p.priceUsd)}</span>],
  ["Entrega", (p) => DELIVERY_LABEL[p.delivery]],
  ["Condición", (p) => CONDITION_LABEL[p.condition]],
  ["Batería", (p) => (p.batteryPct === null ? "Sin uso" : <Battery pct={p.batteryPct} label="" />)],
  ["Estado estético", (p) => (p.condition === "nuevo" ? "Nuevo" : (p.cosmetic ?? "Consultanos"))],
  ["Reparaciones", (p) => (p.condition === "nuevo" ? "Ninguna" : (p.repairHistory ?? "Sin reparaciones informadas"))],
  ["Garantía", (p) => p.warranty ?? "La confirmamos antes de que compres"],
  ["Capacidad", (p) => formatStorage(p.storageGb)],
  ["Color", (p) => p.color],
  ["Año del modelo", (p) => getModel(p.modelId)?.year],
  ["Cámara teleobjetivo", (p) => (getModel(p.modelId)?.telephoto ? "Sí" : "No")],
  ["Pantalla", (p) => (getModel(p.modelId)?.large ? "Versión grande" : "Tamaño estándar")],
  ["Desbloqueo", (p) => (getModel(p.modelId)?.biometrics === "touch-id" ? "Touch ID" : "Face ID")],
];

export default async function ComparePage({ searchParams }: PageProps<"/comparar">) {
  const [all, business, params] = await Promise.all([getPublicProducts(), getBusiness(), searchParams]);
  const slugs = [...new Set(String(params.equipos ?? "").split(","))].slice(0, MAX_COMPARE);
  const products = slugs.map((s) => all.find((p) => p.slug === s)).filter((p) => p !== undefined);
  const use = USES.find((u) => u === params.uso);
  const best = use ? bestFor(products, use) : null;
  const missing = params.equipos ? slugs.length - products.length : 0;

  return (
    <>
      <PageIntro title="Comparar equipos">
        <p>Hasta tres unidades disponibles, lado a lado. Son equipos concretos, no solo modelos: la batería y el estado son los de cada uno.</p>
      </PageIntro>
      <div className="shell pb-28">
        {missing > 0 && <p role="status" className="mb-8 rounded-control bg-tint p-4">{missing === 1 ? "Un equipo que habías elegido ya no está publicado." : "Algunos equipos que habías elegido ya no están publicados."}</p>}
        {products.length < 2 ? (
          <div className="rounded-panel bg-mist px-6 py-12 text-center">
            <p className="text-heading font-medium">Elegí al menos dos equipos</p>
            <p className="mx-auto mt-3 max-w-md text-soft">En el catálogo, marcá «Comparar» en los que te interesen.</p>
            <ButtonLink href="/equipos" className="mt-6">Ver equipos</ButtonLink>
          </div>
        ) : (
          <>
            <nav aria-label="Para qué lo vas a usar">
              <p className="font-semibold">¿Para qué lo vas a usar?</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {USES.map((u) => (
                  <li key={u}>
                    <Link href={`/comparar?equipos=${products.map((p) => p.slug).join(",")}&uso=${u}`} scroll={false} aria-current={u === use || undefined} className="inline-flex min-h-11 items-center rounded-control border border-field px-4 aria-[current=true]:border-luzu aria-[current=true]:bg-luzu aria-[current=true]:text-white">{USE_LABEL[u]}</Link>
                  </li>
                ))}
              </ul>
            </nav>
            {best && (
              <section aria-live="polite" className="mt-6 max-w-3xl rounded-panel bg-tint p-6 sm:p-8" data-testid="mejor">
                <h2 className="text-heading">Para {USE_LABEL[use!].toLowerCase()}, el {productTitle(best.product)}</h2>
                <ul className="mt-3 grid list-disc gap-1.5 pl-5 marker:text-leaf">{best.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                {best.tradeoff && <p className="mt-3 text-soft">A tener en cuenta: {best.tradeoff.charAt(0).toLowerCase() + best.tradeoff.slice(1)}</p>}
              </section>
            )}
            <div className="relative mt-10 overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla comparativa">
              <table className="w-full min-w-[34rem] table-fixed border-collapse text-left">
                <thead>
                  <tr>
                    <td className="w-28 sm:w-44" />
                    {products.map((p) => (
                      <th key={p.id} scope="col" className="px-3 pb-5 align-top font-normal">
                        <ProductPhoto photo={p.photos[0]} sizes="(min-width: 1024px) 18rem, 40vw" />
                        <Link href={`/equipos/${p.slug}`} className="mt-3 block text-lg font-semibold leading-tight underline-offset-4 hover:underline">{productTitle(p)}</Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map(([label, value]) => (
                    <tr key={label} className="border-t border-line">
                      <th scope="row" className="py-3.5 pr-2 align-top text-base font-normal text-soft">{label}</th>
                      {products.map((p) => <td key={p.id} className="px-3 py-3.5 align-top font-medium">{value(p)}</td>)}
                    </tr>
                  ))}
                  <tr className="border-t border-line">
                    <td />
                    {products.map((p) => (
                      <td key={p.id} className="px-3 pt-5">
                        <ContactLink contact={buildContact(business, productMessage(p, "comparador"))} select={toSelection(p)} label={`Consultar por ${productTitle(p)}`} className={buttonClass("primary", "w-full px-3!")}>Consultar</ContactLink>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </>
  );
}
