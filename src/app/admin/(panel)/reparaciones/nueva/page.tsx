import { ActionForm } from "@/components/panel/action-form";
import { Area, Field, ModelOptions, Money, PanelTitle, Select } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { SERVICE_LABEL, VARIANT_LABEL } from "@/domain/operations";
import { getRequest, leadOptions } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { isUuid, one } from "@/services/params";
import { createRepair } from "../../../actions";

export const metadata = { title: "Nueva orden" };

export default async function NewRepairPage({ searchParams }: PageProps<"/admin/reparaciones/nueva">) {
  const p = await searchParams;
  const { leads, request } = await panel(async (tx) => ({ leads: await leadOptions(tx), request: isUuid(p.solicitud) ? await getRequest(tx, p.solicitud) : undefined }));
  const a = request?.answers ?? {};
  const fault = String(a.fault ?? "");
  return (
    <>
      <PanelTitle action={<ButtonLink href="/admin/clientes/nuevo" variant="secondary">Cargar cliente</ButtonLink>}>Nueva orden de reparación</PanelTitle>
      <ActionForm action={createRepair} submit="Crear orden" className="grid max-w-3xl grid-cols-2 gap-4">
        <input type="hidden" name="request_id" value={request?.id ?? ""} />
        <Select label="Cliente" name="lead_id" defaultValue={one(p.cliente) ?? ""} empty="Elegí" required className="col-span-2">{leads.map((l) => <option key={l.id} value={l.id}>{[l.name, l.instagram_username && `@${l.instagram_username}`, l.phone].filter(Boolean).join(", ")}</option>)}</Select>
        <Select label="Modelo" name="model_id" defaultValue={String(a.modelId ?? "")} empty="Elegí" required><ModelOptions /><option value="otro">Otro</option></Select>
        <Field label="Si es otro, ¿cuál?" name="other_model" defaultValue={String(a.otherModel ?? "")} maxLength={60} />
        <Select label="Servicio" name="service" defaultValue={Object.hasOwn(SERVICE_LABEL, fault) ? fault : "diagnostico"} options={SERVICE_LABEL} />
        <Select label="Si es batería" name="variant" empty="A definir en el diagnóstico" options={VARIANT_LABEL} />
        <Area label="Falla que cuenta el cliente" name="fault" defaultValue={String(a.symptoms ?? "")} required maxLength={600} className="col-span-2" />
        <Money label="Presupuesto" name="price_usd" hint="Podés dejarlo vacío hasta el diagnóstico." />
        <Area label="Nota interna" name="internal_note" maxLength={1000} className="col-span-2" />
      </ActionForm>
    </>
  );
}
