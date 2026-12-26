import { saveProduct } from "../../actions";
import { ActionForm } from "@/components/panel/action-form";
import { Area, Check, Field, ModelOptions, Money, Select, STORAGES } from "@/components/panel/ui";
import { ORIGIN_LABEL } from "@/domain/operations";
import { CONDITION_LABEL } from "@/domain/product";
import type { ProductInternal, ProductRow } from "@/repositories/panel";

export function ProductForm({ product: p, internal: i }: { product?: ProductRow; internal?: ProductInternal }) {
  return (
    <ActionForm action={saveProduct} submit={p ? "Guardar cambios" : "Crear equipo"} className="grid grid-cols-2 gap-4 lg:grid-cols-3">
      <input type="hidden" name="id" value={p?.id ?? ""} />
      {p?.origin === "proveedor" || p?.origin === "encargo" ? <input type="hidden" name="origin" value={p.origin} />
        : <Select label="Origen" name="origin" defaultValue={p?.origin ?? "propio"} options={{ propio: ORIGIN_LABEL.propio, permuta: ORIGIN_LABEL.permuta }} className="max-sm:col-span-2" />}
      <Select label="Modelo" name="model_id" defaultValue={p?.model_id ?? ""} empty="Elegí" required className="max-sm:col-span-2"><ModelOptions /></Select>
      <Select label="Capacidad" name="storage_gb" defaultValue={p?.storage_gb ?? ""} empty="Elegí" options={STORAGES} required />
      <Field label="Color" name="color" defaultValue={p?.color} required maxLength={40} />
      <Select label="Condición" name="condition" defaultValue={p?.condition ?? "usado"} options={CONDITION_LABEL} />
      <Field label="Batería (%)" name="battery_pct" type="number" inputMode="numeric" min={1} max={100} defaultValue={p?.battery_pct ?? ""} />
      <Money label="Precio de venta" name="price_usd" defaultValue={p?.price_usd ?? ""} />
      <fieldset className="col-span-full grid grid-cols-2 gap-4 rounded-control bg-mist p-4 lg:grid-cols-3">
        <legend className="float-left col-span-full w-full font-semibold">Interno: nunca se muestra en la web</legend>
        <Money label="Costo o valor de toma" name="cost_usd" defaultValue={i?.cost_usd ?? ""} />
        <Field label="Fecha de compra" name="acquired_on" type="date" defaultValue={i?.acquired_on ?? ""} />
        <Field label="Proveedor" name="supplier" defaultValue={i?.supplier ?? ""} maxLength={120} />
        <Field label="IMEI" name="imei" defaultValue={i?.imei ?? ""} maxLength={40} autoComplete="off" />
        <Area label="Notas internas" name="notes" defaultValue={i?.notes ?? ""} maxLength={500} className="col-span-2" />
      </fieldset>
      <Field label="Estado estético" name="cosmetic" defaultValue={p?.cosmetic ?? ""} maxLength={200} className="col-span-2 lg:col-span-1" />
      <Field label="Reparaciones" name="repair_history" defaultValue={p?.repair_history ?? ""} maxLength={300} className="col-span-2 lg:col-span-1" />
      <Field label="Garantía de esta unidad" name="warranty" defaultValue={p?.warranty ?? ""} maxLength={300} className="col-span-2 lg:col-span-1" hint="Vacío: la web dice que se confirma antes de comprar." />
      <Area label="Descripción" name="description" defaultValue={p?.description ?? ""} maxLength={1500} className="col-span-full" />
      <div className="col-span-full flex flex-wrap gap-x-8">
        <Check label="Publicado en la web" name="published" defaultChecked={p?.published} />
        <Check label="Destacado en la portada" name="featured" defaultChecked={p?.featured} />
      </div>
    </ActionForm>
  );
}
