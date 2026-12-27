import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import type { Business } from "@/domain/content";
import { formatStorage } from "@/domain/iphone-models";
import { CONDITION_LABEL, DELIVERY_LABEL, formatUsd, productTitle, toSelection, type PublicProduct } from "@/domain/product";
import { buildContact } from "@/services/contact";
import { productMessage } from "@/services/messages";
import { Battery } from "./battery";
import { CompareToggle } from "./compare";
import { ContactLink } from "./contact-link";
import { ProductPhoto } from "./product-photo";

interface Props {
  product: PublicProduct;
  business: Business;
  origin: string;
  /** Primera fila visible: su foto suele ser lo más pesado de la primera pantalla. */
  preload?: boolean;
  headingLevel?: "h2" | "h3";
}

export function ProductCard({ product: p, business, origin, preload, headingLevel: Heading = "h3" }: Props) {
  return (
    <article className="group relative flex flex-col" data-testid="product-card">
      <div className="transition-transform duration-500 ease-out-soft group-hover:-translate-y-1.5">
        <ProductPhoto photo={p.photos[0]} preload={preload} compact sizes="(min-width: 1024px) 22rem, (min-width: 640px) 45vw, 65vw" />
      </div>
      <div className="mt-3 flex flex-1 flex-col sm:mt-5">
        <Heading className="text-lg leading-tight sm:text-heading">
          {/* El enlace cubre la tarjeta; el botón de consulta queda por encima. */}
          <Link href={`/equipos/${p.slug}`} className="after:absolute after:inset-0">
            {p.modelName}
          </Link>
        </Heading>
        <p className="mt-1 text-soft max-sm:text-base">
          {formatStorage(p.storageGb)}, {p.color.toLowerCase()}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 max-sm:text-base sm:mt-3 sm:gap-x-4">
          <span className="font-medium">{CONDITION_LABEL[p.condition]}</span>
          {p.batteryPct !== null && <Battery pct={p.batteryPct} label={<span className="max-sm:sr-only">Batería </span>} />}
        </p>
        <div className="mt-3 flex items-end justify-between gap-3 border-line sm:mt-5 sm:border-t sm:pt-4">
          <div>
            <p className="text-heading font-medium tabular-nums">{formatUsd(p.priceUsd)}</p>
            <p className={`text-sm font-medium ${p.delivery === "inmediata" ? "text-leaf" : "text-soft"}`}>{DELIVERY_LABEL[p.delivery]}</p>
          </div>
          {/* En el celular la tarjeta lleva a la ficha, que tiene la consulta siempre a mano. */}
          <ContactLink
            contact={buildContact(business, productMessage(p, origin))}
            select={toSelection(p)}
            label={`Consultar por ${productTitle(p)}`}
            className={buttonClass("secondary", "relative z-10 min-h-11! px-4! py-2! max-sm:hidden")}
          >
            Consultar
          </ContactLink>
        </div>
        {origin === "catalogo" && <CompareToggle slug={p.slug} title={productTitle(p)} />}
      </div>
    </article>
  );
}
