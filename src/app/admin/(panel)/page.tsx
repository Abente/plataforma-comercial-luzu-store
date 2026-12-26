import Link from "next/link";
import { Block, deviceName, PanelTitle, Person, Row, Rows, Tag } from "@/components/panel/ui";
import { dayOf, formatDay, formatLongDay, formatTime, today } from "@/domain/dates";
import { buildKpis, formatDelta, formatKpi, PERIOD_LABEL, periodRanges, PERIODS, type Kpi } from "@/domain/metrics";
import { APPOINTMENT_REASON_LABEL, REPAIR_STATUS_LABEL, SERVICE_LABEL } from "@/domain/operations";
import { intentCounts, listLeads, listRepairs, metrics, openAppointments, pendingQuotes, staleProducts } from "@/repositories/panel";
import { supplyFlow, supplyNow } from "@/repositories/supply";
import { panel } from "@/services/panel";
import { isOpportunity, reviewOffers } from "@/services/supply";
import { SupplyBlock } from "./supply-block";

export default async function TodayPage({ searchParams }: PageProps<"/admin">) {
  const { periodo } = await searchParams;
  const period = PERIODS.find((p) => p === periodo) ?? "mes";
  const now = today();
  const ranges = periodRanges(period, now);
  const d = await panel(async (tx, user) => ({
    unanswered: await listLeads(tx, { pending: "sin-responder", today: now }),
    followUps: await listLeads(tx, { pending: "seguimiento", today: now }),
    quotes: await pendingQuotes(tx),
    visits: await openAppointments(tx),
    repairs: await listRepairs(tx, {}),
    stale: await staleProducts(tx),
    kpis: user.role === "admin" ? buildKpis(await metrics(tx, ranges.current), await metrics(tx, ranges.previous), ranges.current) : null,
    supply: user.role === "admin" ? {
      now: await supplyNow(tx), current: await supplyFlow(tx, ranges.current), previous: await supplyFlow(tx, ranges.previous),
      opportunities: (await reviewOffers(tx)).filter((o) => o.live && !o.published && isOpportunity(o.score)).length,
    } : null,
    funnel: await intentCounts(tx, ranges.current),
  }));
  const visits = d.visits.filter((v) => v.status === "pendiente" || dayOf(v.starts) <= now);
  const tasks: { id: string; label: string; count: number; href: string }[] = [
    { id: "sin-responder", label: "Sin responder", count: d.unanswered.length, href: "/admin/clientes?pendiente=sin-responder" },
    { id: "cotizaciones", label: "Cotizaciones pendientes", count: d.quotes.length, href: "#cotizaciones" },
    { id: "seguimientos", label: "Seguimientos", count: d.followUps.length, href: "/admin/clientes?pendiente=seguimiento" },
    { id: "visitas", label: "Visitas", count: visits.length, href: "/admin/turnos" },
    { id: "reparaciones", label: "Reparaciones abiertas", count: d.repairs.length, href: "/admin/reparaciones" },
    { id: "stock", label: "Stock por reconfirmar", count: d.stale.length, href: "/admin/inventario" },
  ];

  return (
    <>
      <PanelTitle><span className="inline-block first-letter:uppercase">{formatLongDay(now)}</span></PanelTitle>
      <section aria-label="Tareas del día">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {tasks.map((t) => (
            <li key={t.id}>
              <Link href={t.href} className={`flex h-full flex-col justify-between gap-2 rounded-control p-4 ${t.count > 0 ? "bg-luzu text-white hover:bg-leaf" : "bg-mist text-soft hover:bg-tint"}`}>
                <span className="text-sm leading-tight">{t.label}</span>
                <span className="text-3xl font-semibold tabular-nums">{t.count}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-8 grid gap-x-12 lg:grid-cols-2">
          {d.unanswered.length > 0 && (
            <div className="mb-8"><h2 className="mb-2 text-xl font-semibold">Clientes sin responder</h2>
              <Rows empty="">{d.unanswered.slice(0, 5).map((l) => <Row key={l.id} href={`/admin/clientes/${l.id}`} title={<Person name={l.name} instagram={l.instagram_username} />} tag={l.priority === "alta" && <Tag tone="alert">Prioridad alta</Tag>} detail={`${l.phone ?? "Sin celular"}. Entró el ${formatDay(dayOf(l.created_at))} por ${l.source}`} />)}</Rows>
            </div>
          )}
          {d.quotes.length > 0 && (
            <div id="cotizaciones" className="mb-8 scroll-mt-32"><h2 className="mb-2 text-xl font-semibold">Cotizaciones pendientes</h2>
              <Rows empty="">{d.quotes.map((r) => <Row key={r.id} href={`/admin/clientes/${r.lead_id}`} title={<Person name={r.name} instagram={r.instagram_username} />} detail={`Entrega ${deviceName(String(r.answers.modelId), Number(r.answers.storageGb) || null)}. ${r.reference}`} />)}</Rows>
            </div>
          )}
          {visits.length > 0 && (
            <div className="mb-8"><h2 className="mb-2 text-xl font-semibold">Visitas de hoy y por confirmar</h2>
              <Rows empty="">{visits.map((v) => <Row key={v.id} href="/admin/turnos" title={<Person name={v.name} instagram={v.instagram_username} />} tag={v.status === "pendiente" && <Tag tone="alert">Confirmar</Tag>} detail={APPOINTMENT_REASON_LABEL[v.reason]} side={<>{formatDay(dayOf(v.starts))}<br />{formatTime(v.starts)}</>} />)}</Rows>
            </div>
          )}
          {d.followUps.length > 0 && (
            <div className="mb-8"><h2 className="mb-2 text-xl font-semibold">Seguimientos de hoy</h2>
              <Rows empty="">{d.followUps.slice(0, 5).map((l) => <Row key={l.id} href={`/admin/clientes/${l.id}`} title={<Person name={l.name} instagram={l.instagram_username} />} detail={l.product_interest ?? deviceName(l.model_id, l.storage_gb)} side={formatDay(l.next_follow_up!)} />)}</Rows>
            </div>
          )}
          {d.repairs.length > 0 && (
            <div className="mb-8"><h2 className="mb-2 text-xl font-semibold">Reparaciones abiertas</h2>
              <Rows empty="">{d.repairs.slice(0, 5).map((o) => <Row key={o.id} href={`/admin/reparaciones/${o.id}`} title={o.other_model ?? deviceName(o.model_id)} tag={<Tag>{REPAIR_STATUS_LABEL[o.status]}</Tag>} detail={<>{SERVICE_LABEL[o.service]}. <Person name={o.name} instagram={o.instagram_username} /></>} />)}</Rows>
            </div>
          )}
        </div>
      </section>

      {d.kpis && (
        <Block title="Números del negocio">
          <nav aria-label="Período" className="mb-5 flex flex-wrap gap-2">
            {PERIODS.map((p) => <Link key={p} href={`/admin?periodo=${p}`} scroll={false} aria-current={p === period || undefined} className="flex min-h-11 items-center rounded-full border border-field px-4 aria-[current=true]:border-luzu aria-[current=true]:bg-luzu aria-[current=true]:text-white">{PERIOD_LABEL[p]}</Link>)}
          </nav>
          <p className="mb-4 text-sm text-soft">Comparado con el período anterior equivalente: {formatDay(ranges.previous.from)} al {formatDay(ranges.previous.to)}.</p>
          <ul className="grid overflow-hidden rounded-control border border-line sm:grid-cols-2 lg:grid-cols-3">
            {d.kpis.map((k) => <li key={k.id} data-kpi={k.id} className="-mb-px -mr-px border-b border-r border-line"><KpiCard kpi={k} /></li>)}
          </ul>
        </Block>
      )}
      {d.supply && <SupplyBlock {...d.supply} />}
      <Block title="Interés, conversaciones y ventas">
        <dl className="grid grid-cols-3 gap-4 sm:max-w-2xl">
          {([["Clics de contacto", d.funnel.clicks], ["Conversaciones iniciadas", d.funnel.conversations], ["Ventas confirmadas", d.funnel.sales]] as const).map(([label, n]) => <div key={label}><dt className="text-sm text-soft">{label}</dt><dd className="text-2xl font-semibold tabular-nums">{n}</dd></div>)}
        </dl>
        <p className="mt-3 max-w-2xl text-sm text-soft">Son tres cosas distintas. Un clic solo abre el chat; la conversación cuenta cuando alguien escribe o la registrás, y la venta cuando cargás el comprobante.</p>
      </Block>
    </>
  );
}

function KpiCard({ kpi }: { kpi: Kpi }) {
  const v = kpi.delta.value;
  const good = v === null || Math.abs(v) < 0.05 || !kpi.better ? null : (v > 0) === (kpi.better === "sube");
  return (
    <Link href={kpi.href} className="block h-full p-5 hover:bg-mist">
      <h3 className="text-sm text-soft">{kpi.label}</h3>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{formatKpi(kpi.value, kpi.unit)}</p>
      <p className={`mt-1 text-sm font-medium tabular-nums ${good === null ? "text-soft" : good ? "text-luzu" : "text-error"}`}>{formatDelta(kpi.delta)}</p>
      <p className="mt-2 text-sm text-soft">{kpi.hint}</p>
    </Link>
  );
}
