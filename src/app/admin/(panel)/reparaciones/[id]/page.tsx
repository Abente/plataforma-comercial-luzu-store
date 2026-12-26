import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/panel/action-form";
import { CopyLink } from "@/components/panel/copy-link";
import { Area, Block, Check, deviceName, Money, PanelTitle, Person, Select } from "@/components/panel/ui";
import { formatDateTime, formatDay } from "@/domain/dates";
import { REPAIR_STATUS_LABEL, SERVICE_LABEL, VARIANT_LABEL } from "@/domain/operations";
import { formatUsd } from "@/domain/product";
import { getRepair } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { isUuid } from "@/services/params";
import { saveRepairCost, updateRepair } from "../../../actions";

export const metadata = { title: "Orden de reparación" };

export default async function RepairPage({ params }: PageProps<"/admin/reparaciones/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const d = await panel(async (tx, user) => {
    const found = await getRepair(tx, id);
    return found && { ...found, admin: user.role === "admin" };
  });
  if (!d) notFound();
  const o = d.order;
  return (
    <>
      <PanelTitle action={<CopyLink path={`/reparacion/${o.token}`} label="Copiar enlace para el cliente" />}>{o.other_model ?? deviceName(o.model_id)}</PanelTitle>
      <p className="-mt-3 mb-7 text-soft">{o.reference}. Ingresó el {formatDateTime(o.created_at)}. <Link href={`/admin/clientes/${o.lead_id}`} className="text-luzu underline underline-offset-4"><Person name={o.name} instagram={o.instagram_username} /></Link>{o.phone && ` ${o.phone}`}{o.delivered_on && `. Entregado el ${formatDay(o.delivered_on)}`}</p>
      {d.prices.length > 0 && <p className="mb-6 rounded-control bg-tint p-4">Lista vigente para {SERVICE_LABEL[o.service].toLowerCase()}: {d.prices.map((x) => `${x.variant ? `${VARIANT_LABEL[x.variant].toLowerCase()} ` : ""}${formatUsd(x.price_usd)}`).join(", ")}.</p>}
      <Block title="Avance">
        <ActionForm action={updateRepair} submit="Guardar" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <input type="hidden" name="id" value={o.id} />
          <Select label="Estado" name="status" defaultValue={o.status} options={REPAIR_STATUS_LABEL} />
          <Select label="Servicio" name="service" defaultValue={o.service} options={SERVICE_LABEL} />
          <Select label="Si es batería" name="variant" defaultValue={o.variant ?? ""} empty="A definir" options={VARIANT_LABEL} />
          <Money label="Presupuesto" name="price_usd" defaultValue={o.price_usd ?? ""} />
          <div className="col-span-full"><Check label={`El cliente aprobó el presupuesto${o.approved_on ? ` (${formatDay(o.approved_on)})` : ""}`} name="approved" defaultChecked={o.approved_on !== null} /></div>
          <Area label="Falla" name="fault" defaultValue={o.fault} required maxLength={600} className="col-span-2" />
          <Area label="Nota que ve el cliente" name="public_note" defaultValue={o.public_note ?? ""} maxLength={400} className="col-span-2" />
          <Area label="Nota interna" name="internal_note" defaultValue={o.internal_note ?? ""} maxLength={1000} className="col-span-full" />
        </ActionForm>
      </Block>
      {d.admin && (
        <Block title="Costo de la reparación">
          <ActionForm action={saveRepairCost} submit="Guardar costo" variant="secondary" className="grid max-w-md gap-4"><input type="hidden" name="order_id" value={o.id} /><Money label="Repuestos y mano de obra" name="cost_usd" defaultValue={d.cost ?? ""} required hint="Interno: no lo ve el cliente ni el vendedor." /></ActionForm>
          {d.cost === null && o.status === "entregado" && <p className="mt-3 text-error">Sin costo cargado, la ganancia de esta reparación queda inflada.</p>}
        </Block>
      )}
    </>
  );
}
