import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Battery } from "@/components/commerce/battery";
import { CompareToggle } from "@/components/commerce/compare";
import { ContactLink } from "@/components/commerce/contact-link";
import { ProductPhoto } from "@/components/commerce/product-photo";
import { SelectLink } from "@/components/commerce/select-link";
import { ShareButton } from "@/components/commerce/share-button";
import { ViewItem } from "@/components/commerce/view-item";
import { buttonClass } from "@/components/ui/button";
import { JsonLd } from "@/components/ui/json-ld";
import { env } from "@/config/env";
import { formatStorage, getModel } from "@/domain/iphone-models";
import { CONDITION_LABEL, DELIVERY_LABEL, formatUsd, productTitle, toSelection, type PublicProduct } from "@/domain/product";
import { getBusiness } from "@/repositories/content";
import { getProductBySlug, getPublicProducts } from "@/services/catalog";
import { buildContact } from "@/services/contact";
import { productMessage } from "@/services/messages";

export const revalidate = 300;

export async function generateStaticParams() {
  return (await getPublicProducts()).map(({ slug }) => ({ slug }));
}

const summary = (p: PublicProduct) =>
  [
    `${productTitle(p)} ${CONDITION_LABEL[p.condition].toLowerCase()}, color ${p.color.toLowerCase()}`,
    p.batteryPct !== null && `batería ${p.batteryPct}%`,
    formatUsd(p.priceUsd),
  ].filter(Boolean).join(", ");

export async function generateMetadata({ params }: PageProps<"/equipos/[slug]">): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return { title: "Equipo no disponible" };
  const title = `${productTitle(product)} ${CONDITION_LABEL[product.condition].toLowerCase()}`;
  const url = `/equipos/${product.slug}`;
  return {
    title,
    description: `${summary(product)}. Consultá disponibilidad y coordiná tu compra.`,
    alternates: { canonical: url },
    openGraph: { title, description: summary(product), url, images: product.photos.slice(0, 1).map((f) => ({ url: f.src, alt: f.alt })) },
  };
}

export default async function ProductPage({ params }: PageProps<"/equipos/[slug]">) {
  const [product, business] = await Promise.all([getProductBySlug((await params).slug), getBusiness()]);
  if (!product) notFound();

  const model = getModel(product.modelId);
  const contact = buildContact(business, productMessage(product, "ficha"));
  const selection = toSelection(product);
  const toOrder = product.delivery === "por-encargo";
  const isUsed = product.condition === "usado";
  const specs: [string, React.ReactNode][] = [
    ["Condición", CONDITION_LABEL[product.condition]],
    ["Capacidad", formatStorage(product.storageGb)],
    ["Color", product.color],
    ...(product.batteryPct !== null ? [["Batería", <Battery key="b" pct={product.batteryPct} label="" />] as [string, React.ReactNode]] : []),
    ...(isUsed ? [["Estado estético", product.cosmetic ?? "Consultanos"] as [string, string]] : []),
    ...(isUsed ? [["Reparaciones", product.repairHistory ?? "Sin reparaciones informadas"] as [string, string]] : []),
    ["Desbloqueo", model?.biometrics === "touch-id" ? "Touch ID" : "Face ID"],
    ["Garantía", product.warranty ?? "La confirmamos antes de que compres"],
  ];
  const updated = new Intl.DateTimeFormat("es-AR", { dateStyle: "long", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(product.confirmedAt));

  return (
    <>
      <JsonLd
        data={{
          "@type": "Product",
          name: productTitle(product),
          sku: product.sku,
          color: product.color,
          brand: { "@type": "Brand", name: "Apple" },
          description: product.description ?? summary(product),
          image: product.photos.map((f) => new URL(f.src, env.siteUrl).href),
          offers: {
            "@type": "Offer",
            url: `${env.siteUrl}/equipos/${product.slug}`,
            price: product.priceUsd,
            priceCurrency: "USD",
            itemCondition: `https://schema.org/${isUsed ? "UsedCondition" : "NewCondition"}`,
            availability: `https://schema.org/${toOrder ? "BackOrder" : "InStock"}`,
            seller: { "@type": "Organization", name: business.name },
          },
        }}
      />
      <JsonLd
        data={{
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Equipos", item: `${env.siteUrl}/equipos` },
            { "@type": "ListItem", position: 2, name: productTitle(product) },
          ],
        }}
      />
      <ViewItem sku={product.sku} />
      <article className="shell pb-32 pt-8 lg:pb-28">
        <nav aria-label="Ruta de navegación">
          <Link href="/equipos" className="inline-flex min-h-11 items-center text-luzu underline underline-offset-4">Todos los equipos</Link>
        </nav>
        <div className="mt-4 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div className="grid gap-4 self-start">
            {(product.photos.length > 0 ? product.photos : [undefined]).map((photo, i) => (
              <ProductPhoto key={photo?.src ?? "sin-foto"} photo={photo} preload={i === 0} sizes="(min-width: 1024px) 50vw, 92vw" />
            ))}
            {product.photos.some((p) => p.src.startsWith("/img/")) && <p className="text-sm text-soft">Foto de referencia del modelo. No es la unidad en venta.</p>}
          </div>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h1 className="text-title">
              {product.modelName} <span className="text-leaf">{formatStorage(product.storageGb)}</span>
            </h1>
            <p className="mt-5 text-[2rem] font-medium leading-none tabular-nums">{formatUsd(product.priceUsd)}</p>
            <p className="mt-3 text-soft">
              <span className="font-medium text-leaf">{DELIVERY_LABEL[product.delivery]}</span>, {toOrder ? "actualizado" : "confirmado"} el {updated}. También podés pagar en pesos.
            </p>
            <div className="mt-5 rounded-control bg-mist p-4" data-testid="entrega">
              {toOrder ? (
                <>
                  <p className="font-medium">Cómo es un encargo</p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-5">
                    <li>Nos escribís y confirmamos que el equipo siga disponible.</li>
                    <li>Con eso confirmado, lo encargás con una seña.</li>
                    <li>Si la seña se acredita a la mañana, suele llegar esa tarde. Si se acredita a la tarde, al día siguiente.</li>
                  </ol>
                  <p className="mt-2 text-sm text-soft">Es un plazo estimado: te confirmamos la fecha antes de que señes.</p>
                </>
              ) : <p>No necesita seña. Coordinamos un día, lo ves en persona y te lo llevás.</p>}
            </div>
            {product.description && <p className="mt-5">{product.description}</p>}
            <ContactLink contact={contact} select={selection} className={buttonClass("primary", "mt-7 w-full max-lg:hidden")}>Consultar por este equipo</ContactLink>
            {!toOrder && <SelectLink select={selection} href={`/agendar?equipo=${product.slug}&motivo=compra`} variant="secondary" className="mt-3 w-full max-lg:mt-6">Agendar para verlo</SelectLink>}
            <div className="mt-2 flex flex-wrap items-center gap-x-6">
              <ShareButton title={productTitle(product)} text={summary(product)} sku={product.sku} />
              <CompareToggle slug={product.slug} title={productTitle(product)} />
            </div>
            <p className="mt-4 text-sm text-soft">{toOrder ? "Consultar no reserva el equipo ni te compromete." : "Consultar o agendar no reserva el equipo."} Confirmamos la disponibilidad cuando hablamos con vos.</p>
            <dl className="mt-8 border-t border-line">
              {specs.map(([term, value]) => (
                <div key={term} className="grid grid-cols-[9.5rem_1fr] gap-4 border-b border-line py-3.5">
                  <dt className="text-soft">{term}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-8 rounded-panel bg-tint p-6 sm:p-7">
              <p className="text-heading font-medium">¿Tenés un iPhone para entregar?</p>
              <p className="mt-2">Contanos cómo está y pagá solo la diferencia.</p>
              <SelectLink select={selection} href={`/plan-canje?equipo=${product.slug}`} className="mt-5">Cotizar mi iPhone</SelectLink>
            </div>
          </div>
        </div>
      </article>
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-line bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <p className="text-lg font-medium tabular-nums">{formatUsd(product.priceUsd)}</p>
        <ContactLink contact={contact} select={selection} className={buttonClass("primary")}>Consultar</ContactLink>
      </div>
    </>
  );
}
