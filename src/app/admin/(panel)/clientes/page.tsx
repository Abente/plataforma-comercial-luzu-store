import { deviceName, Field, FilterBar, PanelTitle, Person, Row, Rows, Select, Tag } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { dayOf, formatDay, isDay, today } from "@/domain/dates";
import { LEAD_STATUS_LABEL } from "@/domain/operations";
import { LIST_LIMIT, listLeads } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { one, rangeOf } from "@/services/params";

export const metadata = { title: "Clientes" };

export default async function LeadsPage({ searchParams }: PageProps<"/admin/clientes">) {
  const p = await searchParams;
  const pending = p.pendiente === "sin-responder" || p.pendiente === "seguimiento" ? p.pendiente : undefined;
  const q = one(p.q);
  const status = one(p.estado);
  const range = isDay(p.desde) && isDay(p.hasta) ? rangeOf(p.desde, p.hasta) : undefined;
  const { leads, admin } = await panel(async (tx, user) => ({ admin: user.role === "admin", leads: await listLeads(tx, { q, status, range, pending, today: today() }) }));
  return (
    <>
      <PanelTitle action={<div className="flex gap-3">{admin && <a download href="/admin/exportar/clientes" className="inline-flex min-h-12 items-center px-2 text-luzu underline underline-offset-4">CSV</a>}<ButtonLink href="/admin/clientes/nuevo">Nuevo cliente</ButtonLink></div>}>Clientes</PanelTitle>
      <FilterBar action="/admin/clientes">
        <Field label="Buscar" name="q" defaultValue={q} placeholder="Nombre, @usuario o celular" className="max-sm:col-span-2" />
        <Select label="Estado" name="estado" defaultValue={status ?? ""} empty="Todos" options={LEAD_STATUS_LABEL} />
        <Select label="Pendientes" name="pendiente" defaultValue={pending ?? ""} empty="Todos" options={{ "sin-responder": "Sin responder", seguimiento: "Seguimiento vencido o de hoy" }} />
      </FilterBar>
      <p role="status" className="mb-3 text-soft">
        {leads.length === LIST_LIMIT ? `Se muestran los primeros ${LIST_LIMIT}. Usá los filtros para achicar la lista.` : `${leads.length} ${leads.length === 1 ? "cliente" : "clientes"}`}
        {range && ` que entraron entre el ${formatDay(range.from)} y el ${formatDay(range.to)}`}
      </p>
      <Rows empty="No hay clientes con esos filtros.">
        {leads.map((l) => (
          <Row key={l.id} href={`/admin/clientes/${l.id}`} title={<Person name={l.name} instagram={l.instagram_username} />}
            tag={<><Tag tone={l.status === "venta-confirmada" ? "good" : "neutral"}>{LEAD_STATUS_LABEL[l.status]}</Tag>{l.priority === "alta" && <Tag tone="alert">Prioridad alta</Tag>}</>}
            detail={<>{[l.phone ?? "Sin celular", l.product_interest ?? deviceName(l.model_id, l.storage_gb), l.source].filter(Boolean).join(". ")}{l.next_follow_up && <><br />Seguimiento: {formatDay(l.next_follow_up)}</>}</>}
            side={<span className="text-sm text-soft">{formatDay(dayOf(l.last_interaction_at))}</span>} />
        ))}
      </Rows>
    </>
  );
}
