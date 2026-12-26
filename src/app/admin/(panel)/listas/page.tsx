import { ActionForm } from "@/components/panel/action-form";
import { Area, Block, Field, PanelTitle, Row, Rows, Select, Tag } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { formatDateTime, formatDay, today } from "@/domain/dates";
import { listImports, listSuppliers, MODE_LABEL, SCOPE_LABEL, STAR_LABEL } from "@/repositories/supply";
import { panel } from "@/services/panel";
import { importList } from "../../supply-actions";
import { SupplyTabs } from "./tabs";

export const metadata = { title: "Importador de listas" };
const STATUS = { borrador: "Para revisar", aplicada: "Aplicada", deshecha: "Deshecha", descartada: "Descartada" };

export default async function ImportPage() {
  const d = await panel(async (tx) => ({ suppliers: (await listSuppliers(tx)).filter((s) => s.active), imports: await listImports(tx) }), "admin");
  return (
    <>
      <PanelTitle>Importador de listas</PanelTitle>
      <SupplyTabs current="/admin/listas" />
      {d.suppliers.length === 0 ? (
        <div className="rounded-control bg-tint p-6"><p className="mb-4">Primero cargá al proveedor. Su nombre no se muestra nunca en la web.</p><ButtonLink href="/admin/listas/ajustes">Cargar proveedor</ButtonLink></div>
      ) : (
        <ActionForm action={importList} submit="Leer lista" className="grid max-w-3xl grid-cols-2 gap-4">
          <Select label="Proveedor" name="supplier_id" empty="Elegí" required className="col-span-2" options={Object.fromEntries(d.suppliers.map((s) => [s.id, s.name]))} />
          <Area label="Pegá la lista de WhatsApp" name="list" rows={9} className="col-span-2" placeholder="Tal como llegó, con tus ⭐ en los que te interesan" />
          <Field label="O subí un archivo" name="file" type="file" accept=".xlsx,.csv,.txt" className="col-span-2" hint="Excel (.xlsx), CSV o TXT." />
          <Select label="Qué querés hacer" name="mode" options={MODE_LABEL} className="col-span-2" />
          <Select label="La lista es" name="scope" options={SCOPE_LABEL} className="col-span-2 sm:col-span-1" />
          <Select label="¿Quién puso las estrellas?" name="star_source" options={STAR_LABEL} className="col-span-2 sm:col-span-1" />
          <Field label="Fecha de la lista" name="listed_on" type="date" defaultValue={today()} max={today()} required />
          <Field label="Vale hasta" name="valid_until" type="date" min={today()} required hint="Después de ese día, lo publicado se oculta solo." />
          <Field label="Pesos por dólar" name="ars_rate" type="number" inputMode="decimal" min={0} step="0.01" className="col-span-2 sm:col-span-1" hint="Solo si la lista tiene precios en pesos." />
          <p className="col-span-2 text-sm text-soft">Leer la lista no publica nada: primero la revisás.</p>
        </ActionForm>
      )}
      <div className="mt-10">
        <Block title="Listas cargadas">
          <Rows empty="Todavía no cargaste ninguna.">
            {d.imports.map((i) => (
              <Row key={i.id} href={`/admin/listas/${i.id}`} title={`${i.supplier}, versión ${i.version}`}
                tag={<><Tag tone={i.status === "borrador" ? "alert" : i.status === "aplicada" ? "good" : "neutral"}>{STATUS[i.status]}</Tag>{i.status === "aplicada" && i.undoable && i.valid_until < new Date() && <Tag tone="alert">Vencida</Tag>}</>}
                detail={`Lista del ${formatDay(i.listed_on)}, cargada el ${formatDateTime(i.created_at)}. ${i.scope === "completa" ? "Completa" : "Parcial"}${i.filename ? `, ${i.filename}` : ""}`} side={`${i.items} equipos`} />
            ))}
          </Rows>
        </Block>
      </div>
    </>
  );
}
