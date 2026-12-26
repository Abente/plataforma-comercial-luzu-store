import { toCsv } from "@/domain/csv";
import { today } from "@/domain/dates";
import { listLeads, listProducts, listSales } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { rangeOf } from "@/services/params";

/** Exportación para administradores. Sin IMEI ni proveedor: una planilla se reenvía con facilidad. */
export async function GET(request: Request, { params }: RouteContext<"/admin/exportar/[lista]">) {
  const { lista } = await params;
  const query = new URL(request.url).searchParams;
  const range = rangeOf(query.get("desde") ?? undefined, query.get("hasta") ?? undefined);
  const csv = await panel(async (tx) => {
    if (lista === "clientes") {
      const rows = await listLeads(tx, { today: today(), limit: 10_000 });
      return toCsv(["Nombre", "Instagram", "Celular", "Estado", "Prioridad", "Origen", "Campaña", "Producto", "Presupuesto USD", "Intención", "Ingreso", "Última interacción", "Próximo seguimiento", "Resultado"],
        rows.map((l) => [l.name, l.instagram_username ?? "No disponible", l.phone, l.status, l.priority, l.source, l.campaign, l.product_interest ?? l.sku, l.budget_usd, l.intent, l.created_at, l.last_interaction_at, l.next_follow_up, l.outcome]));
    }
    if (lista === "inventario") {
      return toCsv(["SKU", "Origen", "Modelo", "GB", "Color", "Condición", "Batería", "Estado", "Publicado", "Precio USD", "Costo final USD", "Comprado"],
        (await listProducts(tx, true, { limit: 10_000 })).map((p) => [p.sku, p.origin, p.model_id, p.storage_gb, p.color, p.condition, p.battery_pct, p.status, p.published ? "sí" : "no", p.price_usd, p.cost, p.acquired_on]));
    }
    if (lista === "ventas") {
      return toCsv(["Venta", "Fecha", "SKU", "Modelo", "Cliente", "Instagram", "Precio USD", "Canje USD", "Costo USD", "Gastos USD", "Ganancia USD", "Pago", "Comprobante", "Anulada"],
        (await listSales(tx, true, range, false)).map((s) => [s.reference, s.sold_on, s.sku, s.model_id, s.lead_name, s.lead_id ? (s.instagram_username ?? "No disponible") : null, s.price_usd, s.trade_in_usd, s.cost, s.fees, s.price_usd - (s.cost ?? 0) - (s.fees ?? 0), s.payment, s.evidence, s.voided_at]));
    }
    return null;
  }, "admin");
  if (!csv) return new Response("No existe esa lista", { status: 404 });
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="luzu-${lista}-${today()}.csv"`, "Cache-Control": "private, no-store" } });
}
