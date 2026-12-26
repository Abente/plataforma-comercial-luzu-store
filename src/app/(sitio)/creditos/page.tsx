import type { Metadata } from "next";
import { PageIntro } from "@/components/layout/page-intro";
import credits from "../../../../content/photo-credits.json";

export const metadata: Metadata = { title: "Créditos de las fotos", robots: { index: false } };

const link = "underline underline-offset-4";

export default function CreditsPage() {
  return (
    <div className="shell pb-24">
      <PageIntro title="Créditos de las fotos">Son fotos de referencia de cada modelo, recortadas. No muestran una unidad en venta.</PageIntro>
      <ul className="mt-10 max-w-3xl divide-y divide-line border-y border-line">
        {credits.map((c) => (
          <li key={c.source} className="py-4">
            <p className="font-medium">{c.photo}</p>
            <p className="mt-1 text-soft">
              {c.author ? `Foto de ${c.author}. ` : ""}<a href={c.source} className={link}>Original<span className="sr-only"> de {c.photo}</span></a>. <a href={c.licenseUrl} className={link}>{c.license}<span className="sr-only">, licencia de {c.photo}</span></a>.
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
