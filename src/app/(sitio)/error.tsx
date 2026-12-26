"use client";

import { Button, ButtonLink } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="shell py-28">
      <h1 className="text-title">No pudimos cargar esta página</h1>
      <p className="mt-5 text-lg text-soft">Probá de nuevo. Si sigue igual, escribinos y te ayudamos por mensaje.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button onClick={reset}>Probar de nuevo</Button>
        <ButtonLink href="/contacto" variant="secondary">Ir a contacto</ButtonLink>
      </div>
    </div>
  );
}
