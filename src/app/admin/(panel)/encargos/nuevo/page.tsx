import { ActionForm } from "@/components/panel/action-form";
import { deviceName, Money, PanelTitle, Select } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { formatUsd } from "@/domain/product";
import { leadOptions } from "@/repositories/panel";
import { listOffers, orderable } from "@/repositories/supply";
import { panel } from "@/services/panel";
import { one } from "@/services/params";
import { createOrder } from "../../../supply-actions";

export const metadata = { title: "Nuevo encargo" };

export default async function NewOrderPage({ searchParams }: PageProps<"/admin/encargos/nuevo">) {
  const p = await searchParams;
  const d = await panel(async (tx, user) => ({ products: await orderable(tx), leads: await leadOptions(tx), offer: user.role === "admin" && p.oferta ? (await listOffers(tx)).find((o) => o.id === one(p.oferta)) : undefined }));
  const chosen = d.products.find((x) => x.id === one(p.equipo));
  return (
    <>
      <PanelTitle>Nuevo encargo</PanelTitle>
      <p className="mb-6 max-w-2xl text-soft">Solo para equipos por encargo. Los de entrega inmediata se venden directo, sin seña.</p>
      {d.leads.length === 0 ? <><p className="mb-4">Primero cargá al cliente.</p><ButtonLink href="/admin/clientes/nuevo">Nuevo cliente</ButtonLink></> : (
        <ActionForm action={createOrder} submit="Crear encargo" className="grid max-w-3xl gap-4">
          {d.offer ? <><input type="hidden" name="offer_id" value={d.offer.id} /><p className="rounded-control bg-mist p-4 font-medium">{deviceName(d.offer.model_id, d.offer.storage_gb)}{d.offer.color && `, ${d.offer.color.toLowerCase()}`}</p></> : (
            <Select label="Equipo publicado por encargo" name="product_id" defaultValue={chosen?.id ?? ""} empty={d.products.length === 0 ? "No hay equipos por encargo publicados" : "Elegí"} required>{d.products.map((x) => <option key={x.id} value={x.id}>{deviceName(x.model_id, x.storage_gb)}, {x.color.toLowerCase()} ({x.sku}): {formatUsd(x.price_usd)}</option>)}</Select>
          )}
          <Select label="Cliente" name="lead_id" defaultValue={one(p.cliente) ?? ""} empty="Elegí" required>{d.leads.map((l) => <option key={l.id} value={l.id}>{[l.name, l.instagram_username && `@${l.instagram_username}`, l.phone].filter(Boolean).join(", ")}</option>)}</Select>
          <Money label="Precio acordado" name="price" defaultValue={d.offer?.price_usd ?? chosen?.price_usd ?? ""} required hint="El vendedor usa el publicado. Queda fijo aunque la lista cambie después." />
        </ActionForm>
      )}
    </>
  );
}
