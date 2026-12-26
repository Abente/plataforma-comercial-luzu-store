"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { cancelBooking } from "@/services/actions";

export function CancelBooking({ token }: { token: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  if (!asking) return <Button variant="ghost" onClick={() => setAsking(true)}>Cancelar el turno</Button>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p>¿Lo cancelamos?</p>
      <Button
        disabled={pending}
        onClick={() => start(async () => {
          const done = await cancelBooking(token).catch(() => false);
          setFailed(!done);
          if (done) router.refresh();
        })}
      >
        Sí, cancelar
      </Button>
      <Button variant="ghost" onClick={() => setAsking(false)}>No, lo mantengo</Button>
      {failed && <p role="alert" className="text-error">No pudimos cancelarlo. Escribinos y lo hacemos nosotros.</p>}
    </div>
  );
}
