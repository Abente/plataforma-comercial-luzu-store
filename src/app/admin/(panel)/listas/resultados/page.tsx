import { Block, deviceName, PanelTitle, Row, Rows } from "@/components/panel/ui";
import { formatUsd } from "@/domain/product";
import { discardReasons, preferences, recommendationFit, supplyResults } from "@/repositories/supply";
import { panel } from "@/services/panel";
import { SupplyTabs } from "../tabs";

export const metadata = { title: "Resultados" };

export default async function ResultsPage() {
  const d = await panel(async (tx) => ({ results: await supplyResults(tx), chosen: await preferences(tx), reasons: await discardReasons(tx), fit: await recommendationFit(tx) }), "admin");
  return (
    <>
      <PanelTitle>Resultados</PanelTitle>
      <SupplyTabs current="/admin/listas/resultados" />
      <Block title="Qué rindió de lo publicado por encargo">
        <p className="mb-3 max-w-2xl text-soft">Hechos: visitas a la ficha, consultas, encargos y ventas. Un modelo que nunca publicaste no aparece, y eso no significa que no tenga demanda.</p>
        <Rows empty="Todavía no hay publicaciones por encargo.">{d.results.map((r) => <Row key={r.model_id} title={deviceName(r.model_id)} detail={`${r.published} publicados, ${r.views} visitas, ${r.inquiries} consultas, ${r.orders} encargos`} side={<><strong>{r.sold} vendidos</strong>{r.sold > 0 && <span className="block text-sm text-soft">Gana {formatUsd(r.profit)}</span>}</>} />)}</Rows>
      </Block>
      <Block title="Qué elegís vos">
        <p className="mb-3 max-w-2xl text-soft">Tus preferencias al revisar listas. No es demanda: por eso va aparte y no suma al puntaje. Lo que sí suma es lo que explicás en «Mi criterio».</p>
        <Rows empty="Se completa cuando apliques listas.">{d.chosen.map((c) => <Row key={c.model_id} title={deviceName(c.model_id)} detail={`Apareció ${c.seen} veces`} side={`${c.chosen} elegidos`} />)}</Rows>
        {d.reasons.length > 0 && <><h3 className="mb-1 mt-6 font-semibold">Motivos de descarte</h3><ul className="list-disc pl-5">{d.reasons.map((r) => <li key={r.reason}>{r.reason} ({r.count})</li>)}</ul></>}
        {d.fit.high + d.fit.low > 0 && <p className="mt-6 max-w-2xl">De los que tenían 60 puntos o más elegiste {d.fit.high_chosen} de {d.fit.high}. De los demás, {d.fit.low_chosen} de {d.fit.low}.</p>}
      </Block>
    </>
  );
}
