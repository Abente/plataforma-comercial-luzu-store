import { saveLead } from "../../actions";
import { ActionForm } from "@/components/panel/action-form";
import { Area, Field, Money, Select } from "@/components/panel/ui";
import { LEAD_STATUS_LABEL, PRIORITY_LABEL } from "@/domain/operations";
import type { LeadRow } from "@/repositories/panel";

export function LeadForm({ lead: l }: { lead?: LeadRow }) {
  // "Venta confirmada" solo aparece si ya lo está: la pone el registro de la venta, con comprobante.
  const statuses = Object.fromEntries(Object.entries(LEAD_STATUS_LABEL).filter(([key]) => key !== "venta-confirmada" || l?.status === key));
  return (
    <ActionForm action={saveLead} submit={l ? "Guardar" : "Crear cliente"} className="grid grid-cols-2 gap-4 lg:grid-cols-3">
      <input type="hidden" name="id" value={l?.id ?? ""} />
      <Field label="Nombre" name="name" defaultValue={l?.name ?? ""} maxLength={60} className="max-sm:col-span-2" />
      <Field label="Usuario de Instagram" name="instagram_username" defaultValue={l?.instagram_username ?? ""} maxLength={80} hint="Solo si lo sabés. No lo adivines." />
      <Field label="Celular" name="phone" type="tel" defaultValue={l?.phone ?? ""} maxLength={25} />
      <Select label="Estado" name="status" defaultValue={l?.status ?? "nuevo"} options={statuses} />
      <Select label="Prioridad" name="priority" defaultValue={l?.priority ?? "media"} options={PRIORITY_LABEL} />
      <Field label="Próximo seguimiento" name="next_follow_up" type="date" defaultValue={l?.next_follow_up ?? ""} />
      <Field label="Producto que busca" name="product_interest" defaultValue={l?.product_interest ?? ""} maxLength={120} />
      <Money label="Presupuesto" name="budget_usd" defaultValue={l?.budget_usd ?? ""} />
      <Field label="Intención" name="intent" defaultValue={l?.intent ?? ""} maxLength={120} placeholder="Comprar, comparar, vender…" />
      {!l && <Field label="Cómo llegó" name="source" placeholder="Instagram, recomendación…" maxLength={60} />}
      <Field label="Resultado" name="outcome" defaultValue={l?.outcome ?? ""} maxLength={200} />
      <Area label="Observaciones" name="notes" defaultValue={l?.notes ?? ""} maxLength={1000} className="col-span-full" />
    </ActionForm>
  );
}
