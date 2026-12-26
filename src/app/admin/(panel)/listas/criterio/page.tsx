import { ActionForm } from "@/components/panel/action-form";
import { Area, Block, deviceName, Field, ModelOptions, Money, PanelTitle, Row, Rows, Select, STORAGES, Tag } from "@/components/panel/ui";
import { formatStorage } from "@/domain/iphone-models";
import { hasConditions, matches, VERDICTS, type Criterion } from "@/domain/opportunity";
import { CONDITION_LABEL, formatUsd } from "@/domain/product";
import { listCriteria } from "@/repositories/supply";
import { panel } from "@/services/panel";
import { one } from "@/services/params";
import { reviewOffers } from "@/services/supply";
import { removeRow } from "../../../actions";
import { saveCriterion } from "../../../supply-actions";
import { SupplyTabs } from "../tabs";

export const metadata = { title: "Mi criterio" };

const conditionsText = (k: Criterion) => [
  k.model_id && deviceName(k.model_id), k.condition && CONDITION_LABEL[k.condition].toLowerCase(), k.color && `color ${k.color.toLowerCase()}`, k.min_storage && `${formatStorage(k.min_storage)} o más`,
  k.min_battery && `batería de ${k.min_battery}% o más`, k.max_battery && `batería de ${k.max_battery}% o menos`, k.max_cost && `costo hasta ${formatUsd(k.max_cost)}`, k.min_margin_pct !== null && `margen de ${k.min_margin_pct}% o más`,
  k.repairs && (k.repairs === "sin" ? "sin reparaciones informadas" : "con reparaciones informadas"),
].filter(Boolean).join(", ");

export default async function CriteriaPage({ searchParams }: PageProps<"/admin/listas/criterio">) {
  const p = await searchParams;
  const d = await panel(async (tx) => ({ criteria: await listCriteria(tx), offers: (await reviewOffers(tx)).filter((o) => o.live) }), "admin");
  const example = one(p.modelo) !== undefined;
  const hits = (k: Criterion) => d.offers.filter((o) => matches(k, { id: o.id, supplierId: o.supplier_id, offerId: o.id, modelId: o.model_id, storageGb: o.storage_gb, condition: o.condition, batteryPct: o.battery_pct, color: o.color, costUsd: o.cost_usd, repairs: o.repairs, marginPct: o.marginPct })).length;
  return (
    <>
      <PanelTitle>Mi criterio</PanelTitle>
      <SupplyTabs current="/admin/listas/criterio" />
      <Block title="Enseñale qué es una buena oferta para vos">
        <p className="mb-5 max-w-2xl text-soft">Escribí el porqué con tus palabras y marcá abajo cuándo se aplica. Desde ese momento suma o resta en el puntaje de las ofertas y tu explicación aparece como motivo. {example && "Los datos vienen del equipo que elegiste: borrá los que no importen para que valga en más casos."}</p>
        <ActionForm action={saveCriterion} submit="Enseñar este criterio" reset={!example} className="grid max-w-4xl grid-cols-2 gap-4 lg:grid-cols-3">
          <Area label="¿Por qué?" name="explanation" required minLength={5} maxLength={600} className="col-span-full" placeholder="Los 13 con más de 85 de batería me los sacan de las manos, si los consigo por menos de…" />
          <Select label="Entonces para mí es" name="verdict" options={VERDICTS} className="max-lg:col-span-2" />
          <Select label="Modelo" name="model_id" defaultValue={one(p.modelo) ?? ""} empty="Cualquiera" className="max-sm:col-span-2"><ModelOptions /></Select>
          <Select label="Condición" name="condition" defaultValue={one(p.condicion) ?? ""} empty="Cualquiera" options={CONDITION_LABEL} />
          <Select label="Capacidad mínima" name="min_storage" defaultValue={one(p.capacidad) ?? ""} empty="Cualquiera" options={STORAGES} />
          <Field label="Batería desde (%)" name="min_battery" type="number" min={1} max={100} defaultValue={one(p.bateria)} /><Field label="Batería hasta (%)" name="max_battery" type="number" min={1} max={100} />
          <Money label="Costo máximo" name="max_cost" defaultValue={one(p.costo)} /><Field label="Margen mínimo (%)" name="min_margin_pct" type="number" min={0} max={99} />
          <Field label="Color" name="color" maxLength={40} /><Select label="Reparaciones" name="repairs" empty="Me da igual" options={{ sin: "Sin reparaciones informadas", con: "Con reparaciones" }} />
        </ActionForm>
      </Block>
      <Block title="Lo que ya sabe">
        <Rows empty="Todavía no le enseñaste nada.">
          {d.criteria.map((k) => (
            <Row key={k.id} title={VERDICTS[k.verdict]} tag={hasConditions(k) ? <Tag tone="good">{hits(k) === 1 ? "Hoy coincide 1 oferta" : `Hoy coinciden ${hits(k)} ofertas`}</Tag> : <Tag>No suma al puntaje</Tag>}
              detail={<><span className="text-base text-ink">«{k.explanation}»</span><br />{hasConditions(k) ? `Se aplica a: ${conditionsText(k)}.` : "Sin condiciones: queda guardado como explicación para el futuro asistente con IA."}</>}
              side={<ActionForm action={removeRow} submit="Olvidar" variant="ghost" compact confirm="¿Olvidar este criterio? Deja de contar en los puntajes."><input type="hidden" name="what" value="criterio" /><input type="hidden" name="id" value={k.id} /></ActionForm>} />
          ))}
        </Rows>
        <p className="mt-4 max-w-2xl text-sm text-soft">Cuánto pesa frente a los demás datos se cambia en «Proveedores y precios». El criterio ordena recomendaciones: nunca publica ni cambia precios.</p>
      </Block>
    </>
  );
}
