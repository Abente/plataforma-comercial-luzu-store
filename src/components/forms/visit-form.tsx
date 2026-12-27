"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { SelectedSummary, useSelectedProduct } from "@/components/commerce/selected-product";
import { customer, rememberCustomer } from "@/components/commerce/visit";
import { Button } from "@/components/ui/button";
import type { Business } from "@/domain/content";
import { formatDay } from "@/domain/dates";
import { APPOINTMENT_REASON_LABEL, type AppointmentReason } from "@/domain/operations";
import type { Selection } from "@/domain/product";
import { visitSchema, visitTimes, type VisitRequest } from "@/domain/requests";
import { buildContact } from "@/services/contact";
import { visitMessage } from "@/services/messages";
import { ChoiceField, TextField } from "./fields";
import { ReadyToSend } from "./ready-to-send";

interface Props {
  /** Días que se ofrecen, en formato AAAA-MM-DD. */
  days: string[];
  business: Pick<Business, "whatsapp" | "instagram">;
  available: Selection[];
  preselected?: string;
  reason?: AppointmentReason;
}

/** Pedido de visita cuando no hay horarios publicados: arma el mensaje. No reserva ni guarda nada, y lo dice. */
export function VisitForm({ days, business, available, preselected, reason }: Props) {
  const form = useForm<VisitRequest>({ resolver: zodResolver(visitSchema), defaultValues: { name: "", day: "", time: "", reason } });
  const { control, setValue } = form;
  const [sent, setSent] = useState<VisitRequest>();
  const [chosen, day, time] = useWatch({ control, name: ["reason", "day", "time"] });
  const times = visitTimes(day);
  const stored = useSelectedProduct(available, preselected);
  // Quien trae un equipo a reparar no viene por el que miró en el catálogo.
  const selected = chosen === "servicio" ? undefined : stored;

  useEffect(() => {
    const known = customer.get();
    if (known?.name) setValue("name", known.name);
  }, [setValue]);

  // Si el horario elegido no existe en el nuevo día, se vuelve a pedir.
  useEffect(() => {
    if (time && !visitTimes(day).includes(time)) setValue("time", "");
  }, [day, time, setValue]);

  if (sent) {
    return (
      <ReadyToSend title="Tu pedido de visita está listo" contact={buildContact(business, visitMessage(sent, selected))} onRestart={() => setSent(undefined)}>
        <p>Todavía no es un turno: queda en firme cuando te lo confirmamos.</p>
      </ReadyToSend>
    );
  }

  return (
    <FormProvider {...form}>
      {selected && <SelectedSummary product={selected} available={available} note="La visita no lo reserva: si se vende antes, te avisamos." />}
      <form noValidate onSubmit={form.handleSubmit((values) => { rememberCustomer(values); setSent(values); })} className="grid gap-8">
        <div>
          <h2 className="text-heading">¿Cuándo podés venir?</h2>
          <p className="mt-2 max-w-lg text-soft">Elegí día y horario. Te confirmamos por mensaje que esté libre.</p>
        </div>
        <ChoiceField<VisitRequest> name="reason" label="¿Para qué venís?" options={Object.entries(APPOINTMENT_REASON_LABEL).map(([value, label]) => ({ value, label }))} />
        <ChoiceField<VisitRequest> name="day" label="Día" hint="Lunes a viernes de 10 a 18. Sábados de 10 a 13." options={days.map((d) => ({ value: d, label: formatDay(d) }))} />
        {day && <ChoiceField<VisitRequest> name="time" label="Horario" options={times.map((t) => ({ value: t, label: t }))} />}
        <TextField<VisitRequest> name="name" label="Tu nombre" autoComplete="given-name" maxLength={60} />
        <Button type="submit" className="w-full sm:w-auto sm:justify-self-start">Preparar pedido</Button>
      </form>
    </FormProvider>
  );
}
