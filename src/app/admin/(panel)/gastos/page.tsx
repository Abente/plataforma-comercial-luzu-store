import { ActionForm } from "@/components/panel/action-form";
import { Field, FilterBar, Money, PanelTitle, Row, Rows } from "@/components/panel/ui";
import { formatDay, today } from "@/domain/dates";
import { formatUsd } from "@/domain/product";
import { listExpenses } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { rangeOf } from "@/services/params";
import { addExpense, removeRow } from "../../actions";

export const metadata = { title: "Gastos" };

export default async function ExpensesPage({ searchParams }: PageProps<"/admin/gastos">) {
  const p = await searchParams;
  const range = rangeOf(p.desde, p.hasta);
  const expenses = await panel((tx) => listExpenses(tx, range), "admin");
  return (
    <>
      <PanelTitle>Gastos del negocio</PanelTitle>
      <p className="mb-6 max-w-2xl text-soft">Alquiler, publicidad, servicios. Los costos de una unidad se cargan en su ficha: si van acá también, se restan dos veces.</p>
      <ActionForm action={addExpense} submit="Agregar gasto" reset className="mb-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Field label="Categoría" name="category" list="categorias" required maxLength={60} />
        <datalist id="categorias"><option>Publicidad</option><option>Alquiler</option><option>Servicios</option><option>Sueldos</option><option>Herramientas</option></datalist>
        <Money label="Importe" name="amount_usd" required />
        <Field label="Fecha" name="spent_on" type="date" defaultValue={today()} required />
        <Field label="Detalle" name="note" maxLength={200} />
      </ActionForm>
      <FilterBar action="/admin/gastos"><Field label="Desde" name="desde" type="date" defaultValue={range.from} /><Field label="Hasta" name="hasta" type="date" defaultValue={range.to} /></FilterBar>
      <p role="status" className="mb-3 text-soft">Total: {formatUsd(expenses.reduce((t, e) => t + e.amount_usd, 0))}</p>
      <Rows empty="No hay gastos en ese período.">
        {expenses.map((e) => <Row key={e.id} title={e.category} detail={[formatDay(e.spent_on), e.note].filter(Boolean).join(". ")} side={<>{formatUsd(e.amount_usd)}<ActionForm action={removeRow} submit="Quitar" variant="ghost" compact confirm="¿Quitar este gasto?"><input type="hidden" name="what" value="gasto" /><input type="hidden" name="id" value={e.id} /></ActionForm></>} />)}
      </Rows>
    </>
  );
}
