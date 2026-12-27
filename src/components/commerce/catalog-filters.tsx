"use client";

import { SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { CatalogFilters } from "@/domain/catalog-filters";

export interface FilterField {
  name: keyof CatalogFilters;
  label: string;
  /** Texto de la opción vacía. Sin él, el campo siempre tiene valor (orden). */
  any?: string;
  options: { value: string; label: string }[];
  /** Va dentro de «Más filtros». */
  more?: boolean;
}

/** Se eligen con los botones de arriba o vienen en un enlace: viajan ocultos para que cambiar otro filtro no los pierda. */
const CARRIED = ["destacados", "entrega", "generacion"] as const;

interface Props {
  fields: FilterField[];
  values: CatalogFilters;
  activeCount: number;
}

/** El estado vive en la URL: se puede compartir, recargar y volver atrás. Sin JavaScript funciona como GET. */
export function CatalogFilterBar({ fields, values, activeCount }: Props) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [showMore, setShowMore] = useState(fields.some((f) => f.more && values[f.name] !== undefined));
  const [pending, startTransition] = useTransition();

  // "Quitar filtros" y el botón Atrás cambian la URL, no el formulario: se vuelve a sincronizar.
  useEffect(() => {
    for (const select of form.current?.querySelectorAll("select") ?? []) {
      select.value = String(values[select.name as keyof CatalogFilters] ?? "");
    }
  }, [values]);

  const apply = () => {
    const query = new URLSearchParams();
    for (const [key, value] of new FormData(form.current!)) {
      if (value && !(key === "orden" && value === "novedades")) query.set(key, String(value));
    }
    const qs = query.toString();
    startTransition(() => router.replace(qs ? `/equipos?${qs}` : "/equipos", { scroll: false }));
  };

  const select = (f: FilterField) => (
    <label key={f.name} className="block text-sm font-medium">
      {f.label}
      <select
        name={f.name}
        defaultValue={String(values[f.name] ?? "")}
        onChange={apply}
        className="select-arrow mt-1.5 block h-12 w-full rounded-control border border-field bg-white pl-3 text-base font-normal"
      >
        {f.any && <option value="">{f.any}</option>}
        {f.options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );

  const controls = (
    <>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
        {values.toma && (
          <label className="col-span-full block max-w-sm text-sm font-medium">
            ¿Cuánto podés sumar a tu equipo? (USD)
            <input type="hidden" name="toma" value={values.toma} />
            <input name="aporte" inputMode="numeric" pattern="[0-9]*" maxLength={5} defaultValue={values.aporte ?? ""} onBlur={apply} className="mt-1.5 block h-12 w-full rounded-control border border-field bg-white px-3 text-base font-normal" />
          </label>
        )}
        {CARRIED.map((name) => values[name] && <input key={name} type="hidden" name={name} value={values[name]} />)}
        {fields.filter((f) => !f.more).map(select)}
      </div>
      <details open={showMore} onToggle={(e) => setShowMore(e.currentTarget.open)} className="mt-2">
        <summary className="inline-flex min-h-11 items-center font-medium text-luzu underline underline-offset-4">{showMore ? "Menos filtros" : "Más filtros"}</summary>
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">{fields.filter((f) => f.more).map(select)}</div>
      </details>
    </>
  );

  return (
    <form ref={form} action="/equipos" onSubmit={(e) => { e.preventDefault(); apply(); }} aria-label="Filtrar equipos" aria-busy={pending} className={`transition-opacity ${pending ? "opacity-60" : ""}`}>
      <input type="checkbox" id="ver-filtros" defaultChecked={values.toma !== undefined} className="peer sr-only lg:hidden" />
      <label htmlFor="ver-filtros" className="inline-flex min-h-12 cursor-pointer items-center gap-2.5 rounded-full border border-field px-5 font-medium peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-leaf lg:hidden">
        <SlidersHorizontal aria-hidden className="size-5" />
        Filtrar y ordenar{activeCount > 0 && ` (${activeCount})`}
      </label>
      <div className="mt-5 hidden peer-checked:block lg:mt-0 lg:block">{controls}</div>
      <noscript>
        <button type="submit" className="mt-4 underline">Aplicar filtros</button>
      </noscript>
    </form>
  );
}
