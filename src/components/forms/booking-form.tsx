"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { SelectedSummary, useSelectedProduct } from "@/components/commerce/selected-product";
import { campaign, customer, rememberCustomer } from "@/components/commerce/visit";
import { Button } from "@/components/ui/button";
import { dayOf, formatDay, formatTime } from "@/domain/dates";
import { APPOINTMENT_REASON_LABEL, type AppointmentReason } from "@/domain/operations";
import type { Selection } from "@/domain/product";
import { bookingSchema, type BookingRequest } from "@/domain/requests";
import { book } from "@/services/actions";
import { ChoiceField, TextField } from "./fields";

const PROBLEM = {
  ocupado: "Ese horario se acaba de ocupar. Elegí otro: ya actualizamos la lista.",
  limite: "Ya pediste varios turnos en la última hora. Si necesitás cambiar uno, escribinos.",
  error: "No pudimos guardar el turno. Probá otra vez: lo que cargaste sigue acá.",
};

interface Props {
  slots: string[];
  available: Selection[];
  preselected?: string;
  reason?: AppointmentReason;
}

export function BookingForm({ slots, available, preselected, reason }: Props) {
  const router = useRouter();
  const form = useForm<BookingRequest>({ resolver: zodResolver(bookingSchema), defaultValues: { name: "", phone: "", starts: "", sku: "", reason } });
  const { control, setValue, setError, clearErrors, formState } = form;
  const [day, setDay] = useState("");
  const [problem, setProblem] = useState<keyof typeof PROBLEM>();
  const selected = useSelectedProduct(available, preselected);
  const chosen = useWatch({ control, name: "starts" });

  useEffect(() => {
    const known = customer.get();
    if (known?.name) setValue("name", known.name);
    if (known?.phone) setValue("phone", known.phone);
  }, [setValue]);

  const days = [...new Set(slots.map((s) => dayOf(new Date(s))))];
  const times = slots.filter((s) => dayOf(new Date(s)) === day);
  const chip = "flex min-h-12 cursor-pointer items-center justify-center rounded-control border border-field bg-white px-4 py-2 transition-colors hover:border-luzu has-checked:border-luzu has-checked:bg-luzu has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-leaf";

  const submit = form.handleSubmit(async (values) => {
    setProblem(undefined);
    const result = await book({ ...values, sku: selected?.sku ?? "" }, campaign.get()).catch(() => ({ ok: false, reason: "error" }) as const);
    if (result.ok) {
      rememberCustomer(values);
      return router.push(`/turno/${result.token}`);
    }
    setProblem(result.reason);
    if (result.reason === "ocupado") {
      setValue("starts", "");
      router.refresh();
    }
  }, () => { if (!day) setError("starts", { message: "Elegí un día y un horario" }); });

  return (
    <FormProvider {...form}>
      {selected && <SelectedSummary product={selected} available={available} note="Agendar no lo reserva: si se vende antes, te avisamos." />}
      <form noValidate onSubmit={submit} className="grid gap-8">
        <ChoiceField<BookingRequest> name="reason" label="¿Para qué venís?" options={Object.entries(APPOINTMENT_REASON_LABEL).map(([value, label]) => ({ value, label }))} />
        <fieldset>
          <legend className="font-semibold">Día</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {days.map((d) => (
              <label key={d} className={chip}>
                <input type="radio" name="dia" value={d} checked={d === day} onChange={() => { setDay(d); setValue("starts", ""); clearErrors("starts"); }} className="sr-only" />
                {formatDay(d)}
              </label>
            ))}
          </div>
        </fieldset>
        {day && (
          <fieldset>
            <legend className="font-semibold">Horario</legend>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {times.map((s) => (
                <label key={s} className={`${chip} tabular-nums`}>
                  <input type="radio" name="hora" value={s} checked={s === chosen} onChange={() => { setValue("starts", s); clearErrors("starts"); }} className="sr-only" />
                  {formatTime(s)}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {formState.errors.starts && <p role="alert" className="-mt-5 font-medium text-error">{formState.errors.starts.message}</p>}
        <TextField<BookingRequest> name="name" label="Tu nombre" autoComplete="given-name" maxLength={60} />
        <TextField<BookingRequest> name="phone" label="Celular" hint="Con código de área. Lo usamos para confirmarte el turno." inputMode="tel" autoComplete="tel" maxLength={25} />
        {problem && <p role="alert" className="rounded-control border border-error p-4 text-error">{PROBLEM[problem]}</p>}
        <Button type="submit" disabled={formState.isSubmitting} className="w-full sm:w-auto sm:justify-self-start">{formState.isSubmitting ? "Guardando…" : "Pedir turno"}</Button>
      </form>
    </FormProvider>
  );
}
