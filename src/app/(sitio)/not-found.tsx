import { PageIntro } from "@/components/layout/page-intro";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageIntro title="Esta página ya no está">
        <p>Si buscabas un equipo, puede que se haya vendido o que estemos confirmando su disponibilidad.</p>
      </PageIntro>
      <div className="shell flex flex-wrap gap-3 pb-28">
        <ButtonLink href="/equipos">Ver equipos disponibles</ButtonLink>
        <ButtonLink href="/asesor" variant="secondary">Encontrar uno parecido</ButtonLink>
      </div>
    </>
  );
}
