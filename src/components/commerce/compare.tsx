"use client";

import { X } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { MAX_COMPARE } from "@/domain/compare";
import { compareList } from "./visit";

export function CompareToggle({ slug, title }: { slug: string; title: string }) {
  const list = compareList.use() ?? [];
  const active = list.some((p) => p.slug === slug);
  const full = !active && list.length >= MAX_COMPARE;
  return (
    <label className={`relative z-10 inline-flex min-h-11 w-fit items-center gap-2.5 font-medium text-luzu ${full ? "opacity-60" : ""}`}>
      <input
        type="checkbox"
        className="size-5 accent-luzu"
        checked={active}
        disabled={full}
        aria-label={`Comparar ${title}`}
        onChange={() => compareList.set(active ? list.filter((p) => p.slug !== slug) : [...list, { slug, title }])}
      />
      {full ? `Ya elegiste ${MAX_COMPARE}` : "Comparar"}
    </label>
  );
}

export const compareHref = (slugs: string[]) => `/comparar?equipos=${slugs.join(",")}`;

/** Aparece recién cuando hay algo elegido. */
export function CompareTray() {
  const list = compareList.use() ?? [];
  if (list.length === 0) return null;
  return (
    <aside aria-label="Equipos para comparar" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="shell flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:pr-24!">
        <ul className="flex min-w-0 gap-x-2 overflow-x-auto text-sm">
          {list.map((p) => (
            <li key={p.slug} className="flex shrink-0 items-center rounded-control bg-mist pl-3">
              <span>{p.title}</span>
              <button type="button" aria-label={`Quitar ${p.title}`} onClick={() => compareList.set(list.filter((x) => x.slug !== p.slug))} className="grid size-11 place-items-center"><X aria-hidden className="size-4" /></button>
            </li>
          ))}
        </ul>
        {list.length > 1
          ? <ButtonLink href={compareHref(list.map((p) => p.slug))} className="shrink-0">Ver cuál conviene</ButtonLink>
          : <p className="shrink-0 text-sm text-soft">Elegí otro y te decimos cuál conviene</p>}
      </div>
    </aside>
  );
}
