import type { ReactNode } from "react";
import { ActionForm } from "@/components/panel/action-form";
import { Area, Block, Check, deviceName, Field, ModelOptions, Money, PanelTitle, Row, Rows, Select, STORAGES, Tag } from "@/components/panel/ui";
import { formatDay, today } from "@/domain/dates";
import { ROLE_LABEL, SERVICE_LABEL, VARIANT_LABEL } from "@/domain/operations";
import { formatUsd } from "@/domain/product";
import { DEDUCTION_LABEL } from "@/domain/quote";
import { getSettings } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { MIN_PASSWORD } from "@/services/password";
import { createUser, removeRow, saveBusiness, saveDeduction, saveQuoteRules, saveRepairPrice, saveTradeValue, setUserActive } from "../../actions";

export const metadata = { title: "Configuración" };

const PriceRow = ({ what, id, title, amount, until }: { what: string; id: number; title: ReactNode; amount: number; until: string }) => (
  <Row title={title} tag={until < today() && <Tag tone="alert">Vencido</Tag>} detail={`Vale hasta el ${formatDay(until)}`}
    side={<>{formatUsd(amount)}<ActionForm action={removeRow} submit="Quitar" variant="ghost" compact confirm="¿Quitar este valor?"><input type="hidden" name="what" value={what} /><input type="hidden" name="id" value={id} /></ActionForm></>} />
);

export default async function SettingsPage() {
  const d = await panel((tx, user) => getSettings(tx).then((x) => ({ ...x, me: user.id })), "admin");
  const s = d.settings;
  return (
    <>
      <PanelTitle>Configuración</PanelTitle>
      <Block title="Datos del negocio">
        <p className="mb-4 max-w-2xl text-soft">Cargá solo lo confirmado. Lo que quede vacío, la web no lo muestra.</p>
        <ActionForm action={saveBusiness} submit="Guardar" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          <Field label="Nombre" name="name" defaultValue={s.name} required /><Field label="Usuario de Instagram" name="instagram" defaultValue={s.instagram} required />
          <Field label="WhatsApp" name="whatsapp" inputMode="tel" defaultValue={s.whatsapp ?? ""} placeholder="549 11 …" hint="Al cargarlo, los botones de contacto pasan a WhatsApp." className="max-sm:col-span-2" />
          <Field label="Zona (pública)" name="area" defaultValue={s.area ?? ""} /><Field label="Localidad (pública)" name="locality" defaultValue={s.locality ?? ""} />
          <Field label="Dirección (pública)" name="address" defaultValue={s.address ?? ""} className="max-sm:col-span-2" />
          <Field label="Enlace del mapa (público)" name="maps_url" type="url" defaultValue={s.maps_url ?? ""} className="max-sm:col-span-2" />
          <Area label="Horarios (públicos)" name="hours" defaultValue={s.hours?.map((h) => `${h.days}: ${h.time}`).join("\n") ?? ""} placeholder="Lunes a viernes: 10 a 18" className="col-span-full" />
          <Field label="Horas que vale una confirmación de stock" name="stock_max_age_hours" type="number" min={1} max={720} defaultValue={s.stock_max_age_hours} required className="max-sm:col-span-2" />
        </ActionForm>
      </Block>
      <Block title="Cotización de canjes">
        <p className="mb-4 max-w-2xl text-soft">La web estima sola si está activado, si hay un valor vigente para ese modelo y si están cargados todos los descuentos que hagan falta. Si falta algo, la solicitud pasa a evaluación humana. El cliente ve el resultado, nunca estas tablas.</p>
        <ActionForm action={saveQuoteRules} submit="Guardar" className="mb-8 grid gap-4 sm:grid-cols-2"><div className="col-span-full"><Check label="Mostrar cotización preliminar en la web" name="auto_quote" defaultChecked={s.auto_quote} /></div><Field label="Descontar cambio de batería por debajo de (%)" name="trade_battery_min" type="number" min={1} max={100} defaultValue={s.trade_battery_min ?? ""} /></ActionForm>
        <h3 className="mb-2 font-semibold">Valores de toma</h3>
        <Rows empty="Sin valores cargados.">{d.values.map((v) => <PriceRow key={v.id} what="toma" id={v.id} title={deviceName(v.model_id, v.storage_gb)} amount={v.value_usd} until={v.valid_until} />)}</Rows>
        <ActionForm action={saveTradeValue} submit="Guardar valor" variant="secondary" className="mb-9 mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4"><Select label="Modelo" name="model_id" empty="Elegí" required><ModelOptions /></Select><Select label="Capacidad" name="storage_gb" empty="Elegí" options={STORAGES} required /><Money label="Valor de toma" name="value_usd" required /><Field label="Vale hasta" name="valid_until" type="date" min={today()} required /></ActionForm>
        <h3 className="mb-2 font-semibold">Descuentos por estado</h3>
        <Rows empty="Sin descuentos cargados.">{d.deductions.map((v) => <PriceRow key={v.id} what="descuento" id={v.id} title={`${DEDUCTION_LABEL[v.concept]}, ${v.model_id ? deviceName(v.model_id) : "todos los modelos"}`} amount={v.amount_usd} until={v.valid_until} />)}</Rows>
        <ActionForm action={saveDeduction} submit="Guardar descuento" variant="secondary" className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4"><Select label="Concepto" name="concept" options={DEDUCTION_LABEL} /><Select label="Modelo" name="model_id" empty="Todos"><ModelOptions /></Select><Money label="Descuento" name="amount_usd" required /><Field label="Vale hasta" name="valid_until" type="date" min={today()} required /></ActionForm>
      </Block>
      <Block title="Lista de reparaciones">
        <p className="mb-4 max-w-2xl text-soft">Uso interno: aparece como sugerencia al presupuestar. No se publica.</p>
        <Rows empty="Sin precios cargados.">{d.prices.map((v) => <PriceRow key={v.id} what="precio" id={v.id} title={`${SERVICE_LABEL[v.service]}${v.variant ? ` ${VARIANT_LABEL[v.variant].toLowerCase()}` : ""}, ${deviceName(v.model_id)}`} amount={v.price_usd} until={v.valid_until} />)}</Rows>
        <ActionForm action={saveRepairPrice} submit="Guardar precio" variant="secondary" className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-5"><Select label="Servicio" name="service" options={SERVICE_LABEL} /><Select label="Si es batería" name="variant" empty="No aplica" options={VARIANT_LABEL} /><Select label="Modelo" name="model_id" empty="Elegí" required><ModelOptions /></Select><Money label="Precio al cliente" name="price_usd" required /><Field label="Vale hasta" name="valid_until" type="date" min={today()} required /></ActionForm>
      </Block>
      <Block title="Usuarios">
        <Rows empty="">{d.users.map((u) => <Row key={u.id} title={u.display_name} tag={<Tag>{u.active ? ROLE_LABEL[u.role as keyof typeof ROLE_LABEL] : "Desactivado"}</Tag>} detail={u.email} side={u.id !== d.me && <ActionForm action={setUserActive} submit={u.active ? "Desactivar" : "Activar"} variant="ghost" compact><input type="hidden" name="id" value={u.id} /><input type="hidden" name="active" value={u.active ? "no" : "si"} /></ActionForm>} />)}</Rows>
        <ActionForm action={createUser} submit="Crear usuario" variant="secondary" reset className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4"><Field label="Nombre" name="name" required maxLength={80} /><Field label="Correo" name="email" type="email" required autoComplete="off" /><Select label="Rol" name="role" defaultValue="vendedor" options={ROLE_LABEL} /><Field label="Contraseña" name="password" type="password" minLength={MIN_PASSWORD} required autoComplete="new-password" hint={`Mínimo ${MIN_PASSWORD} caracteres.`} /></ActionForm>
        <p className="mt-3 text-sm text-soft">El vendedor no ve costos, ganancias, proveedores ni IMEI, y no cambia precios.</p>
      </Block>
    </>
  );
}
