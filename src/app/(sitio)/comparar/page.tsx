import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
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

/** Etiqueta, lo que se muestra y, si no es texto, el dato con el que se comparan. */
const ROWS: [string, (p: PublicProduct) => ReactNode, ((p: PublicProduct) => unknown)?][] = [
  ["Precio", (p) => <span className="text-lg font-medium tabular-nums">{formatUsd(p.priceUsd)}</span>, (p) => p.priceUsd],
  ["Entrega", (p) => DELIVERY_LABEL[p.delivery]],
  ["Condición", (p) => CONDITION_LABEL[p.condition]],
  ["Batería", (p) => (p.batteryPct === null ? "Sin uso" : <Battery pct={p.batteryPct} label="" />), (p) => p.batteryPct],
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

const ROW = "max-sm:grid max-sm:grid-cols-[repeat(var(--n),minmax(0,1fr))] max-sm:gap-x-3";

export default async function ComparePage({ searchParams }: PageProps<"/comparar">) {
  const [all, business, params] = await Promise.all([getPublicProducts(), getBusiness(), searchParams]);
  const slugs = [...new Set(String(params.equipos ?? "").split(","))].slice(0, MAX_COMPARE);
  const products = slugs.map((s) => all.find((p) => p.slug === s)).filter((p) => p !== undefined);
  const use = USES.find((u) => u === params.uso);
  const best = use ? bestFor(products, use) : null;
  const onlyDiffs = params.diferencias === "si";
  const rows = ROWS.map(([label, show, key = show]) => ({ label, show, same: new Set(products.map(key)).size === 1 }));
  const href = (uso: string | undefined, diffs: boolean) =>
    `/comparar?equipos=${products.map((p) => p.slug).join(",")}${uso ? `&uso=${uso}` : ""}${diffs ? "&diferencias=si" : ""}`;
  const missing = params.equipos ? slugs.length - products.length : 0;

  return (
    <>
      <PageIntro title="Comparar equipos">
        <p>Son equipos concretos: la batería y el estado son los de cada uno.</p>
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
                    <Link href={href(u, onlyDiffs)} scroll={false} aria-current={u === use || undefined} className="inline-flex min-h-11 items-center rounded-control border border-field px-4 aria-[current=true]:border-luzu aria-[current=true]:bg-luzu aria-[current=true]:text-white">{USE_LABEL[u]}</Link>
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
            <Link href={href(use, !onlyDiffs)} scroll={false} role="switch" aria-checked={onlyDiffs} className="group mt-6 inline-flex min-h-11 items-center gap-3 font-medium">
              <span aria-hidden className="flex h-7 w-12 items-center rounded-full bg-field p-1 transition-colors group-aria-checked:bg-luzu"><span className="size-5 rounded-full bg-white transition-transform group-aria-checked:translate-x-5" /></span>
              Solo diferencias
            </Link>
            {/* En el celular cada fila es una grilla: el dato arriba y un equipo por columna, sin deslizar. Los roles explícitos conservan la tabla para lectores de pantalla. */}
            <table role="table" aria-label="Comparación" style={{ "--n": products.length } as CSSProperties} className="mt-4 w-full table-fixed border-collapse text-left max-sm:block">
              <thead className="max-sm:contents">
                <tr role="row" className={ROW}>
                  <td className="w-44 max-sm:hidden" />
                  {products.map((p) => <td key={p.id} role="cell" className="sm:px-3"><ProductPhoto compact photo={p.photos[0]} sizes="(min-width: 1024px) 18rem, 45vw" /></td>)}
                </tr>
                <tr role="row" className={`${ROW} bg-white max-sm:sticky max-sm:top-16 max-sm:z-10 max-sm:py-3`}>
                  <td className="max-sm:hidden" />
                  {products.map((p) => (
                    <th key={p.id} role="columnheader" scope="col" className="align-top font-normal sm:px-3 sm:pb-5 sm:pt-3">
                      <Link href={`/equipos/${p.slug}`} className="block min-h-6 font-semibold leading-tight underline-offset-4 hover:underline sm:text-lg">{productTitle(p)}</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="max-sm:contents">
                {rows.filter((r) => !(onlyDiffs && r.same)).map((r) => (
                  <tr key={r.label} role="row" className={`${ROW} border-t border-line max-sm:py-2.5 ${r.same ? "text-soft" : "font-medium"}`}>
                    <th role="rowheader" scope="row" className="align-top font-normal text-soft max-sm:col-span-full max-sm:text-sm sm:py-3.5 sm:pr-2 sm:text-base">{r.label}</th>
                    {products.map((p) => <td key={p.id} role="cell" className="align-top wrap-break-word max-sm:text-base sm:px-3 sm:py-3.5">{r.show(p)}</td>)}
                  </tr>
                ))}
                <tr role="row" className={`${ROW} border-t border-line max-sm:pt-4`}>
                  <td className="max-sm:hidden" />
                  {products.map((p) => (
                    <td key={p.id} role="cell" className="sm:px-3 sm:pt-5">
                      <ContactLink contact={buildContact(business, productMessage(p, "comparador"))} select={toSelection(p)} label={`Consultar por ${productTitle(p)}`} className={buttonClass("primary", "w-full px-2! max-sm:[&>svg]:hidden")}>Consultar</ContactLink>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </>
        )}
      </div>
    </>
  );
}
