import { ActionForm } from "@/components/panel/action-form";
import { Area, Block, Check, deviceName, Field, ModelOptions, Money, PanelTitle, Row, Rows, Select } from "@/components/panel/ui";
import { FACTORS } from "@/domain/opportunity";
import { RULE_KINDS, type PriceRule } from "@/domain/pricing";
import { CONDITION_LABEL, formatUsd } from "@/domain/product";
import { getSettings } from "@/repositories/panel";
import { listSuppliers, priceRules, supplySettings, type Supplier } from "@/repositories/supply";
import { panel } from "@/services/panel";
import { removeRow } from "../../../actions";
import { addPriceRule, saveDelivery, saveSupplier, saveSupplySettings } from "../../../supply-actions";
import { SupplyTabs } from "../tabs";

export const metadata = { title: "Proveedores y precios" };
const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const ruleText = (r: PriceRule) => (r.kind === "fija" ? `Costo + ${formatUsd(r.value)}` : r.kind === "recargo" ? `Costo + ${r.value}%` : `Margen de ${r.value}% sobre el precio final`);

export default async function SupplySettingsPage() {
  const d = await panel(async (tx) => ({ suppliers: await listSuppliers(tx), rules: await priceRules(tx), s: await supplySettings(tx), business: (await getSettings(tx)).settings }), "admin");
  const { s } = d;
  return (
    <>
      <PanelTitle>Proveedores y precios</PanelTitle>
      <SupplyTabs current="/admin/listas/ajustes" />
      <Block title="Proveedores">
        {d.suppliers.map((x) => <details key={x.id} className="border-b border-line"><summary className="flex min-h-12 cursor-pointer items-center font-medium">{x.name}{!x.active && " (inactivo)"}</summary><div className="pb-6 pt-2"><SupplierForm supplier={x} /></div></details>)}
        <h3 className="mb-3 mt-7 font-semibold">Nuevo proveedor</h3>
        <SupplierForm />
      </Block>
      <Block title="Reglas de precio">
        <p className="mb-4 max-w-2xl text-soft">Gana la más específica: por modelo, después por proveedor, por rango de costo y por condición. Un recargo del 20% sobre USD 500 da USD 600; un margen del 20% da USD 625. Sin reglas no hay precio sugerido.</p>
        <Rows empty="Sin reglas cargadas.">
          {d.rules.map((r) => <Row key={r.id} title={ruleText(r)} detail={[r.model_id && deviceName(r.model_id), r.supplier, r.condition && `Solo ${CONDITION_LABEL[r.condition].toLowerCase()}s`, (r.cost_from !== null || r.cost_to !== null) && `Costo desde ${formatUsd(r.cost_from ?? 0)}${r.cost_to === null ? "" : ` hasta menos de ${formatUsd(r.cost_to)}`}`].filter(Boolean).join(". ") || "Para todos los equipos"}
            side={<ActionForm action={removeRow} submit="Quitar" variant="ghost" compact confirm="¿Quitar esta regla?"><input type="hidden" name="what" value="regla" /><input type="hidden" name="id" value={r.id} /></ActionForm>} />)}
        </Rows>
        <ActionForm action={addPriceRule} submit="Agregar regla" variant="secondary" className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Select label="Tipo" name="kind" options={RULE_KINDS} className="max-sm:col-span-2" /><Field label="Valor" name="value" type="number" inputMode="decimal" min={0} step="0.01" required className="max-sm:col-span-2" />
          <Select label="Condición" name="condition" empty="Todas" options={CONDITION_LABEL} /><Select label="Modelo" name="model_id" empty="Todos"><ModelOptions /></Select>
          <Select label="Proveedor" name="supplier_id" empty="Todos" options={Object.fromEntries(d.suppliers.map((x) => [x.id, x.name]))} className="max-sm:col-span-2" /><Money label="Costo desde" name="cost_from" /><Money label="Hasta menos de" name="cost_to" />
        </ActionForm>
      </Block>
      <Block title="Cálculo, estrellas y puntaje">
        <ActionForm action={saveSupplySettings} submit="Guardar" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          <Field label="Margen mínimo (%)" name="min_margin_pct" type="number" inputMode="decimal" min={0} max={99} step="0.1" defaultValue={s.min_margin_pct ?? ""} hint="Vacío: solo avisa si perdés plata." />
          <Money label="Costos adicionales por equipo" name="extra_cost_usd" defaultValue={s.extra_cost_usd} required /><Select label="Redondear hacia arriba a" name="round_to" defaultValue={s.round_to} options={{ 1: "USD 1", 5: "USD 5", 10: "USD 10", 50: "USD 50" }} />
          <Field label="Mis marcas para elegir" name="owner_markers" defaultValue={s.owner_markers.join(", ")} maxLength={200} className="col-span-2" hint="Emojis o palabras, separados por coma." />
          <fieldset className="col-span-full grid grid-cols-2 gap-4 rounded-control bg-mist p-4 lg:grid-cols-3">
            <legend className="float-left col-span-full w-full font-semibold">Cuánto pesa cada cosa en el puntaje, de 0 a 5</legend>
            {Object.entries(FACTORS).map(([key, label]) => <Field key={key} label={label} name={`w_${key}`} type="number" min={0} max={5} defaultValue={s.weights[key as keyof typeof FACTORS] ?? 1} required />)}
          </fieldset>
        </ActionForm>
        <p className="mt-3 max-w-2xl text-sm text-soft">El puntaje ordena qué mirar primero. No es una probabilidad de venta y nunca publica ni cambia precios solo.</p>
      </Block>
      <Block title="Entrega de encargos">
        <p className="mb-4 max-w-2xl text-soft">Seña acreditada antes de esta hora: entrega estimada esa misma tarde. Después: el siguiente día de entrega. Los días bloqueados en Turnos no cuentan. Sin estos datos el panel no estima fechas.</p>
        <ActionForm action={saveDelivery} submit="Guardar"><Field label="Hora de corte" name="order_cutoff" type="time" defaultValue={d.business.order_cutoff?.slice(0, 5) ?? ""} className="max-w-48" /><fieldset><legend className="text-sm font-medium">Días de entrega</legend><div className="flex flex-wrap gap-x-6">{DAYS.map((label, n) => <Check key={label} label={label} name="weekday" value={n} defaultChecked={d.business.order_weekdays.includes(n)} />)}</div></fieldset></ActionForm>
      </Block>
    </>
  );
}

const SupplierForm = ({ supplier: x }: { supplier?: Supplier }) => (
  <ActionForm action={saveSupplier} submit={x ? "Guardar proveedor" : "Crear proveedor"} variant={x ? "secondary" : "primary"} reset={!x} className="grid grid-cols-2 gap-4 lg:grid-cols-3">
    <input type="hidden" name="id" value={x?.id ?? ""} />
    <Field label="Nombre (privado)" name="name" defaultValue={x?.name} required maxLength={80} className="max-sm:col-span-2" />
    <Select label="Si escribe solo «$»" name="default_currency" defaultValue={x?.default_currency ?? ""} empty="Preguntarme" options={{ USD: "Son dólares", ARS: "Son pesos" }} /><Select label="Si no aclara condición" name="default_condition" defaultValue={x?.default_condition ?? ""} empty="Preguntarme" options={{ nuevo: "Son nuevos", usado: "Son usados" }} />
    <Field label="Confiabilidad (1 a 5)" name="reliability" type="number" min={1} max={5} defaultValue={x?.reliability ?? ""} /><Field label="Símbolos que usa de adorno" name="markers" defaultValue={x?.markers.join(", ")} maxLength={200} hint="No cuentan como tu elección." />
    <Area label="Diccionario: como lo escribe = qué significa" name="aliases" defaultValue={x && Object.entries(x.aliases).map(([a, b]) => `${a} = ${b}`).join("\n")} placeholder={"pmx = pro max\ntitan = titanio natural"} className="col-span-full" />
    <Field label="Notas" name="notes" defaultValue={x?.notes ?? ""} maxLength={500} className="col-span-2" /><Check label="Activo" name="active" defaultChecked={x?.active ?? true} />
  </ActionForm>
);
