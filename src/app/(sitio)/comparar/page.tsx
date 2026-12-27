import type { Metadata } from "next";
import { Duel } from "@/components/commerce/duel";
import { PageIntro } from "@/components/layout/page-intro";
import { ButtonLink } from "@/components/ui/button";
import { getBusiness } from "@/repositories/content";
import { getPublicProducts } from "@/services/catalog";

export const metadata: Metadata = {
  title: "¿Cuál iPhone te conviene?",
  description: "Poné dos iPhone frente a frente, marcá qué te importa y mirá cuál gana y por qué.",
  alternates: { canonical: "/comparar" },
};

export default async function ComparePage({ searchParams }: PageProps<"/comparar">) {
  const [products, business, params] = await Promise.all([getPublicProducts(), getBusiness(), searchParams]);
  const asked = [...new Set(String(params.equipos ?? "").split(",").filter(Boolean))];
  const found = asked.flatMap((slug) => products.find((p) => p.slug === slug) ?? []).slice(0, 2);
  // Siempre arranca con dos: si falta alguno se completa, primero con otro modelo.
  const first = found[0] ?? products[0];
  const second = found[1] ?? products.find((p) => p.modelId !== first?.modelId) ?? products.find((p) => p !== first);

  return (
    <>
      <PageIntro title="¿Cuál te conviene?">
        <p>Elegí dos iPhone, marcá qué te importa y te decimos cuál gana y por qué.</p>
      </PageIntro>
      <div className="shell pb-28">
        {asked.some((slug) => !products.some((p) => p.slug === slug)) && <p role="status" className="mb-8 rounded-control bg-tint p-4">Un equipo que habías elegido ya no está publicado. Te mostramos otro en su lugar.</p>}
        {first && second ? (
          <Duel products={products} slugs={[first.slug, second.slug]} business={{ whatsapp: business.whatsapp, instagram: business.instagram }} />
        ) : (
          <div className="rounded-panel bg-mist px-6 py-12 text-center">
            <p className="text-heading font-medium">Ahora no hay dos equipos para comparar</p>
            <ButtonLink href="/equipos" className="mt-6">Ver equipos</ButtonLink>
          </div>
        )}
      </div>
    </>
  );
}
