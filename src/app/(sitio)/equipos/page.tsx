import type { Metadata } from "next";
import Link from "next/link";
import { CatalogFilterBar, type FilterField } from "@/components/commerce/catalog-filters";
import { ContactLink } from "@/components/commerce/contact-link";
import { CompareTray } from "@/components/commerce/compare";
import { EmptyStock } from "@/components/commerce/empty-stock";
import { ProductCard } from "@/components/commerce/product-card";
import { PageIntro } from "@/components/layout/page-intro";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { applyFilters, countActiveFilters, NEED_LABEL, NEEDS, parseFilters, SORT_LABEL, SORTS, type CatalogFilters } from "@/domain/catalog-filters";
import { formatStorage, IPHONE_MODELS } from "@/domain/iphone-models";
import { CONDITION_LABEL, CONDITIONS, formatUsd, type PublicProduct } from "@/domain/product";
import { getBusiness } from "@/repositories/content";
import { getPublicProducts } from "@/services/catalog";
import { buildContact } from "@/services/contact";
import { wantedMessage } from "@/services/messages";

export const metadata: Metadata = {
  title: "iPhone nuevos y usados",
  description: "Equipos con entrega inmediata y por encargo: precio en dólares, estado de batería, estética y garantía de cada iPhone.",
  alternates: { canonical: "/equipos" },
};

/** Solo se ofrecen valores que existen en el stock publicado: ningún filtro lleva a un callejón vacío por sí solo. */
function buildFields(products: PublicProduct[]): FilterField[] {
  const models = IPHONE_MODELS.filter((m) => products.some((p) => p.modelId === m.id));
  const storages = [...new Set(products.map((p) => p.storageGb))].sort((a, b) => a - b);
  const top = Math.max(...products.map((p) => p.priceUsd));
  const low = Math.min(...products.map((p) => p.priceUsd));
  const steps = [200, 300, 400, 500, 600, 700, 800, 1000, 1200, 1500, 2000].filter((s) => s >= low && s < top);
  return [
    { name: "precioMax", label: "Presupuesto", any: "Sin límite", options: steps.map((s) => ({ value: String(s), label: `Hasta ${formatUsd(s)}` })) },
    { name: "uso", label: "Lo que más usás", any: "Todo", options: NEEDS.map((n) => ({ value: n, label: NEED_LABEL[n] })) },
    { name: "orden", label: "Orden", options: SORTS.map((s) => ({ value: s, label: SORT_LABEL[s] })) },
    { name: "modelo", more: true, label: "Modelo", any: "Todos", options: models.map((m) => ({ value: m.id, label: m.name })) },
    { name: "condicion", more: true, label: "Condición", any: "Nuevo y usado", options: CONDITIONS.map((c) => ({ value: c, label: CONDITION_LABEL[c] })) },
    { name: "capacidad", more: true, label: "Capacidad", any: "Todas", options: storages.map((s) => ({ value: String(s), label: formatStorage(s) })) },
    { name: "bateriaMin", more: true, label: "Batería", any: "Cualquiera", options: [80, 85, 90, 95].map((b) => ({ value: String(b), label: `${b}% o más` })) },
  ];
}

const QUICK: [string, Partial<Record<keyof CatalogFilters, string>>][] = [
  ["Todos los equipos", {}], ["Entrega inmediata", { entrega: "inmediata" }], ["Por encargo", { entrega: "encargo" }],
  ["Oportunidades destacadas", { destacados: "si" }], ["Nuevos", { condicion: "nuevo" }], ["Usados", { condicion: "usado" }],
];

export default async function CatalogPage({ searchParams }: PageProps<"/equipos">) {
  const [all, business, params] = await Promise.all([getPublicProducts(), getBusiness(), searchParams]);
  const filters = parseFilters(params);
  const products = applyFilters(all, filters);

  return (
    <>
      <PageIntro title="Equipos">
        <p>
          Entrega inmediata, sin seña. Por encargo, primero confirmamos.{" "}
          <Link href="/asesor" className="inline-block font-medium text-luzu underline underline-offset-4">Ayudame a elegir</Link>
        </p>
      </PageIntro>
      <div className="shell pb-28">
        {all.length === 0 ? (
          <EmptyStock business={business} />
        ) : (
          <>
            <nav aria-label="Ver" className="mb-4 flex gap-2 max-sm:-mx-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:py-1 sm:mb-6 sm:flex-wrap">
              {QUICK.filter(([, q]) => applyFilters(all, parseFilters(q)).length > 0).map(([label, q]) => {
                const keys = ["entrega", "destacados", "condicion"] as const;
                const active = keys.every((k) => (filters[k] ?? undefined) === q[k]);
                // Cambia solo el grupo: el presupuesto y el canje que ya cargó el cliente se conservan.
                const rest = Object.entries(filters).filter(([k, v]) => v !== undefined && !(k === "orden" && v === "novedades") && !keys.some((x) => x === k)).map(([k, v]) => [k, String(v)]);
                const query = new URLSearchParams([...rest, ...Object.entries(q)] as [string, string][]).toString();
                return <Link key={label} href={query ? `/equipos?${query}` : "/equipos"} scroll={false} aria-current={active || undefined} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-field px-4 font-medium aria-[current=true]:border-luzu aria-[current=true]:bg-luzu aria-[current=true]:text-white">{label}</Link>;
              })}
            </nav>
            <CatalogFilterBar fields={buildFields(all)} values={filters} activeCount={countActiveFilters(filters)} />
            {filters.toma && (
              <p className="mt-6 rounded-control bg-tint p-4">
                Tomamos tu equipo en <strong>{formatUsd(filters.toma)}</strong>, estimado y sujeto a revisión.
                {filters.aporte ? ` Con ${formatUsd(filters.aporte)} más, llegás a ${formatUsd(filters.toma + filters.aporte)}.` : " Decinos cuánto podés sumar y te mostramos cuáles te alcanzan."}
              </p>
            )}
            <p role="status" className="mt-4 text-soft sm:mt-8">
              {products.length === 1 ? "1 equipo" : `${products.length} equipos`}
              {countActiveFilters(filters) > 0 && (
                <>
                  {" · "}
                  <Link href="/equipos" scroll={false} className="text-luzu underline underline-offset-4">Quitar filtros</Link>
                </>
              )}
            </p>
            {products.length > 0 ? (
              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-9 sm:mt-6 sm:gap-x-6 sm:gap-y-14 lg:grid-cols-3">
                {products.map((p, i) => (
                  <ProductCard key={p.id} preload={i < 2} product={p} business={business} origin="catalogo" headingLevel="h2" />
                ))}
              </div>
            ) : (
              <div className="mt-6 rounded-panel bg-mist p-6 sm:p-10">
                <h2 className="text-heading">No lo tenemos publicado. ¿Lo buscamos?</h2>
                <p className="mt-3 max-w-lg text-soft">Mandanos lo que filtraste y te decimos si lo podemos conseguir o qué hay parecido.</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <ContactLink contact={buildContact(business, wantedMessage(filters))} className={buttonClass("primary")}>Pedir este equipo</ContactLink>
                  <ButtonLink href="/equipos" scroll={false} variant="secondary">Ver todos los equipos</ButtonLink>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <CompareTray />
    </>
  );
}
