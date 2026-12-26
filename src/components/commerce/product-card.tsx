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
        <ProductPhoto photo={p.photos[0]} preload={preload} sizes="(min-width: 1024px) 22rem, (min-width: 640px) 45vw, 90vw" />
      </div>
      <div className="mt-5 flex flex-1 flex-col">
        <Heading className="text-heading">
          {/* El enlace cubre la tarjeta; el botón de consulta queda por encima. */}
          <Link href={`/equipos/${p.slug}`} className="after:absolute after:inset-0">
            {p.modelName}
          </Link>
        </Heading>
        <p className="mt-1 text-soft">
          {formatStorage(p.storageGb)}, {p.color.toLowerCase()}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-medium">{CONDITION_LABEL[p.condition]}</span>
          {p.batteryPct !== null && <Battery pct={p.batteryPct} />}
        </p>
        <div className="mt-5 flex items-end justify-between gap-3 border-t border-line pt-4">
          <div>
            <p className="text-heading font-medium tabular-nums">{formatUsd(p.priceUsd)}</p>
            <p className={`text-sm font-medium ${p.delivery === "inmediata" ? "text-leaf" : "text-soft"}`}>{DELIVERY_LABEL[p.delivery]}</p>
          </div>
          <ContactLink
            contact={buildContact(business, productMessage(p, origin))}
            select={toSelection(p)}
            label={`Consultar por ${productTitle(p)}`}
            className={buttonClass("secondary", "relative z-10 min-h-11! px-4! py-2!")}
          >
            Consultar
          </ContactLink>
        </div>
        <CompareToggle slug={p.slug} title={productTitle(p)} />
      </div>
    </article>
  );
}
