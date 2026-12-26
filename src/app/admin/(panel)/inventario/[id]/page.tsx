import Image from "next/image";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/panel/action-form";
import { PhotoForm } from "@/components/panel/photo-form";
import { Block, deviceName, Field, Money, PanelTitle, Row, Rows, Select, Tag } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { formatDateTime, formatDay, today } from "@/domain/dates";
import { ORIGIN_LABEL, PRODUCT_STATUS_LABEL, UNIT_COST_LABEL } from "@/domain/operations";
import { formatUsd } from "@/domain/product";
import { getProduct, productAccounts, productPhotos } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { isUuid } from "@/services/params";
import { addUnitCost, removeProduct, removeRow, setProductStatus } from "../../../actions";
import { ProductForm } from "../product-form";

export const metadata = { title: "Equipo" };
// "Vendido" no se elige a mano: lo pone el registro de la venta, con su comprobante.
const MANUAL_STATUS = Object.fromEntries(Object.entries(PRODUCT_STATUS_LABEL).filter(([key]) => key !== "vendido"));

export default async function ProductAdminPage({ params }: PageProps<"/admin/inventario/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const d = await panel(async (tx, user) => {
    const product = await getProduct(tx, id);
    return product && { product, photos: await productPhotos(tx, id), accounts: user.role === "admin" ? await productAccounts(tx, id) : null };
  });
  if (!d) notFound();
  const { product: p, accounts: a, photos } = d;
  const name = deviceName(p.model_id, p.storage_gb);
  const sold = p.status === "vendido";
  const offer = p.origin === "proveedor";
  return (
    <>
      <PanelTitle action={!sold && offer ? <ButtonLink href={`/admin/encargos/nuevo?equipo=${p.id}`}>Crear encargo</ButtonLink> : !sold && <ButtonLink href={`/admin/ventas/nueva?equipo=${p.id}`}>Registrar venta</ButtonLink>}>{name}</PanelTitle>
      <p className="-mt-3 mb-6 flex flex-wrap items-center gap-2 text-soft"><Tag tone={p.status === "disponible" ? "good" : "neutral"}>{PRODUCT_STATUS_LABEL[p.status]}</Tag>{p.sku}. {ORIGIN_LABEL[p.origin]}. {p.color}. {p.price_usd ? formatUsd(p.price_usd) : "Sin precio"}</p>
      {offer && <p className="mb-7 max-w-3xl rounded-control bg-tint p-4">Es la publicación de una oferta de proveedor: se vende por encargo, con seña, y no suma al capital. Su precio y su vigencia se manejan en «Listas». En usados, subí solo fotos de esa misma unidad.</p>}
      {!sold && !offer && (
        <Block title="Estado y disponibilidad">
          <ActionForm action={setProductStatus} submit="Confirmar" className="grid items-end gap-4 sm:grid-cols-[16rem_auto]">
            <input type="hidden" name="id" value={p.id} />
            <Select label="Estado" name="status" defaultValue={p.status} options={MANUAL_STATUS} />
          </ActionForm>
          <p className="mt-3 text-sm text-soft">Última confirmación: {formatDateTime(p.confirmed_at)}. Si pasa demasiado tiempo sin confirmar, la web lo deja de mostrar.</p>
        </Block>
      )}
      <Block title="Fotos">
        <ul className="mb-5 flex flex-wrap gap-4">
          {photos.map((f) => (
            <li key={f.id} className="w-36">
              <Image src={`/fotos/${f.id}.webp`} alt={f.alt} width={144} height={180} unoptimized className="aspect-[4/5] w-full rounded-control bg-mist object-cover" />
              {a && <ActionForm action={removeRow} submit="Quitar" variant="ghost" compact confirm="¿Quitar esta foto?"><input type="hidden" name="what" value="foto" /><input type="hidden" name="id" value={f.id} /></ActionForm>}
            </li>
          ))}
        </ul>
        {photos.length === 0 && <p className="mb-4 text-soft">Todavía no hay fotos de esta unidad.</p>}
        {a && <PhotoForm productId={p.id} title={name} />}
      </Block>
      {a && (
        <>
          {!offer && <Block title="Costo final de la unidad">
            <Rows empty="">
              {[
                <Row key="base" title={p.origin === "permuta" ? "Valor de toma" : "Costo de compra"} detail={a.internal?.acquired_on && formatDay(a.internal.acquired_on)} side={a.internal?.cost_usd != null ? formatUsd(a.internal.cost_usd) : "Sin cargar"} />,
                ...a.costs.map((c) => <Row key={c.id} title={UNIT_COST_LABEL[c.kind]} detail={[formatDay(c.spent_on), c.note].filter(Boolean).join(". ")} side={<>{formatUsd(c.amount_usd)}{!sold && <ActionForm action={removeRow} submit="Quitar" variant="ghost" compact confirm="¿Quitar este costo?"><input type="hidden" name="what" value="costo" /><input type="hidden" name="id" value={c.id} /></ActionForm>}</>} />),
                <Row key="total" title="Costo final" side={<strong>{a.total !== null ? formatUsd(a.total) : "Falta el costo"}</strong>} />,
                ...(p.price_usd && a.total ? [<Row key="ganancia" title="Ganancia al precio actual" detail="Antes de gastos de la venta." side={<strong className={p.price_usd < a.total ? "text-error" : "text-luzu"}>{formatUsd(p.price_usd - a.total)}</strong>} />] : []),
              ]}
            </Rows>
            <ActionForm action={addUnitCost} submit="Agregar costo" variant="secondary" reset className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <input type="hidden" name="product_id" value={p.id} />
              <Select label="Tipo" name="kind" options={UNIT_COST_LABEL} />
              <Money label="Importe" name="amount_usd" required />
              <Field label="Fecha" name="spent_on" type="date" defaultValue={today()} required />
              <Field label="Detalle" name="note" maxLength={200} />
            </ActionForm>
          </Block>}
          <Block title="Datos del equipo"><ProductForm product={p} internal={a.internal} /></Block>
          {!sold && !offer && <Block title="Dar de baja"><ActionForm action={removeProduct} submit="Dar de baja" variant="secondary" confirm="¿Dar de baja este equipo? Deja de verse en la web y de contar como stock."><input type="hidden" name="id" value={p.id} /></ActionForm></Block>}
        </>
      )}
    </>
  );
}
