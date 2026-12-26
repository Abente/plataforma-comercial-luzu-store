import { ActionForm } from "@/components/panel/action-form";
import { Check, deviceName, Field, ModelOptions, Money, PanelTitle, Select, STORAGES } from "@/components/panel/ui";
import { today } from "@/domain/dates";
import { PAYMENT_LABEL, PRODUCT_STATUS_LABEL } from "@/domain/operations";
import { formatUsd } from "@/domain/product";
import { leadOptions, listProducts } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { one } from "@/services/params";
import { registerSale } from "../../../actions";

export const metadata = { title: "Registrar venta" };

export default async function NewSalePage({ searchParams }: PageProps<"/admin/ventas/nueva">) {
  const p = await searchParams;
  const { products, leads, admin } = await panel(async (tx, user) => ({ admin: user.role === "admin", products: (await listProducts(tx, false, {})).filter((x) => x.origin !== "proveedor"), leads: await leadOptions(tx) }));
  const chosen = products.find((x) => x.id === one(p.equipo));
  return (
    <>
      <PanelTitle>Registrar venta</PanelTitle>
      <p className="mb-6 max-w-2xl text-soft">Cargala cuando el pago esté acreditado. Una consulta, una seña o una visita no son una venta. Si es un encargo, el precio es el total: incluye la seña.</p>
      <ActionForm action={registerSale} submit="Registrar venta" className="grid max-w-3xl grid-cols-2 gap-4">
        <Select label="Equipo" name="product_id" defaultValue={chosen?.id ?? ""} empty="Elegí" required className="col-span-2">
          {products.map((x) => <option key={x.id} value={x.id}>{deviceName(x.model_id, x.storage_gb)}, {x.color} ({x.sku}). {x.price_usd ? formatUsd(x.price_usd) : "Sin precio"}. {PRODUCT_STATUS_LABEL[x.status]}</option>)}
        </Select>
        <Select label="Cliente" name="lead_id" defaultValue={one(p.cliente) ?? ""} empty="Sin asociar" className="col-span-2">
          {leads.map((l) => <option key={l.id} value={l.id}>{[l.name, l.instagram_username && `@${l.instagram_username}`, l.phone].filter(Boolean).join(", ")}</option>)}
        </Select>
        <Money label="Precio total de venta" name="price" defaultValue={chosen?.price_usd ?? ""} required hint="El valor completo, incluido lo que entregó en canje." />
        <Field label="Fecha" name="sold_on" type="date" defaultValue={today()} max={today()} required />
        <Select label="Cómo pagó" name="payment" options={PAYMENT_LABEL} />
        {admin && <Money label="Gastos de esta venta" name="fees" hint="Envío, comisión u otros." />}
        <Field label="Comprobante" name="evidence" required minLength={3} maxLength={300} className="col-span-2" hint="Número de recibo, transferencia o quién contó el efectivo." />
        <fieldset className="col-span-2 rounded-control bg-mist p-4">
          <Check label="Entregó un equipo en parte de pago" name="trade" />
          <p className="mb-3 text-sm text-soft">El equipo recibido entra al inventario con su valor de toma como costo. No se cuenta dos veces.</p>
          <div className="grid grid-cols-2 gap-4">
            <Money label="Valor de toma" name="trade_usd" />
            <Select label="Modelo" name="trade_model" empty="Elegí"><ModelOptions /></Select>
            <Select label="Capacidad" name="trade_storage" empty="Elegí" options={STORAGES} />
            <Field label="Color" name="trade_color" maxLength={40} />
            <Field label="Batería (%)" name="trade_battery" type="number" inputMode="numeric" min={1} max={100} />
            <Field label="IMEI" name="trade_imei" maxLength={40} autoComplete="off" />
          </div>
        </fieldset>
        <div className="col-span-2"><Check label="El pago está acreditado" name="paid" required /></div>
      </ActionForm>
    </>
  );
}
