"use client";

import Image from "next/image";
import { useEffect } from "react";
import { formatUsd, type Selection } from "@/domain/product";
import { selectedProduct } from "./visit";

/** Equipo elegido, solo si sigue publicado. `initial` es el que viene en el enlace y tiene prioridad al llegar. */
export function useSelectedProduct(available: Selection[], initial?: string): Selection | undefined {
  const stored = selectedProduct.use();
  useEffect(() => {
    const fromLink = available.find((p) => p.slug === initial);
    if (fromLink) selectedProduct.set(fromLink);
    // Solo al llegar: después manda lo que el cliente cambie en pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);
  return available.find((p) => p.slug === stored?.slug);
}

/** Resumen fijo del equipo elegido. Cambiarlo no toca lo ya respondido en el formulario. */
export function SelectedSummary({ product, available, note }: { product: Selection; available: Selection[]; note?: string }) {
  return (
    <section aria-label="Equipo que te interesa" className="sticky top-20 z-20 mb-8 rounded-control border border-line bg-white p-3 shadow-sm sm:p-4">
      <div className="flex items-center gap-3 sm:gap-4">
        {product.photo && <Image src={product.photo} alt="" width={64} height={64} className="size-14 shrink-0 rounded-lg bg-mist object-contain p-1 sm:size-16" />}
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight">{product.title}</p>
          <p className="truncate text-sm text-soft">{product.detail}</p>
          <p className="font-medium tabular-nums">{formatUsd(product.priceUsd)}</p>
        </div>
        <button type="button" onClick={() => selectedProduct.set(null)} className="min-h-11 shrink-0 px-2 text-sm text-luzu underline underline-offset-4">Quitar</button>
      </div>
      {available.length > 1 && (
        <label className="mt-3 block text-sm font-medium">
          Cambiar equipo
          <select
            value={product.slug}
            onChange={(e) => selectedProduct.set(available.find((p) => p.slug === e.target.value) ?? null)}
            className="select-arrow mt-1 block h-11 w-full rounded-control border border-field bg-white pl-3 text-base font-normal"
          >
            {available.map((p) => <option key={p.slug} value={p.slug}>{p.title}, {p.detail}: {formatUsd(p.priceUsd)}</option>)}
          </select>
        </label>
      )}
      {note && <p className="mt-3 text-sm text-soft">{note}</p>}
    </section>
  );
}
