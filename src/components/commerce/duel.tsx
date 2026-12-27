"use client";

import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { buttonClass } from "@/components/ui/button";
import { CRITERIA, CRITERION_IDS, verdict, winnerOf, type CriterionId, type Pair } from "@/domain/compare";
import type { Business } from "@/domain/content";
import { CONDITION_LABEL, formatUsd, productTitle, toSelection, type PublicProduct } from "@/domain/product";
import { buildContact } from "@/services/contact";
import { productMessage } from "@/services/messages";
import { ContactLink } from "./contact-link";
import { ProductPhoto } from "./product-photo";

const SIDES = [0, 1] as const;
const chip = "inline-flex min-h-12 cursor-pointer items-center rounded-control border border-field bg-white px-4 transition-colors hover:border-luzu has-checked:border-luzu has-checked:bg-luzu has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-leaf";

const details = (p: PublicProduct): [string, string][] => [
  ["Condición", CONDITION_LABEL[p.condition]],
  ["Color", p.color],
  ["Estado estético", p.condition === "nuevo" ? "Nuevo" : (p.cosmetic ?? "Consultanos")],
  ["Reparaciones", p.condition === "nuevo" ? "Ninguna" : (p.repairHistory ?? "Sin reparaciones informadas")],
  ["Garantía", p.warranty ?? "La confirmamos antes de que compres"],
];

interface Props {
  products: PublicProduct[];
  slugs: [string, string];
  business: Pick<Business, "whatsapp" | "instagram">;
}

/** Dos equipos frente a frente. El par vive en la dirección, para poder compartirlo; lo que importa, en la pantalla. */
export function Duel({ products, slugs, business }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(slugs);
  const [wants, setWants] = useState<CriterionId[]>([]);
  const pair = current.map((s) => products.find((p) => p.slug === s)!) as unknown as Pair;
  const result = verdict(pair, wants);

  const change = (side: 0 | 1, slug: string) => {
    // Elegir el que ya está del otro lado los intercambia.
    const other = slug === current[side ? 0 : 1] ? current[side] : current[side ? 0 : 1];
    const next: [string, string] = side === 0 ? [slug, other] : [other, slug];
    startTransition(() => {
      setCurrent(next);
      router.replace(`/comparar?equipos=${next.join(",")}`, { scroll: false });
    });
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="grid grid-cols-2 gap-3 sm:gap-6">
        {SIDES.map((side) => (
          <div key={side} className={`rounded-panel border-2 p-2 transition-colors sm:p-4 ${result?.winner === side ? "border-leaf bg-tint" : "border-transparent bg-mist"}`}>
            <ProductPhoto compact photo={pair[side].photos[0]} sizes="(min-width: 1024px) 26rem, 45vw" />
            <p className="mt-3 font-semibold leading-tight">{productTitle(pair[side])}</p>
            <p className="mt-1 text-soft">{CONDITION_LABEL[pair[side].condition]}, {formatUsd(pair[side].priceUsd)}</p>
            {/* El selector nativo cubre el botón: en el celular el nombre no entra dentro de la lista cerrada. */}
            <div className="relative mt-3 flex min-h-12 items-center justify-center gap-2 rounded-control border border-field bg-white font-medium focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-leaf hover:border-luzu">
              <span aria-hidden className="flex items-center gap-2">Cambiar <ChevronDown className="size-5" /></span>
              <select aria-label={side === 0 ? "Primer iPhone" : "Segundo iPhone"} value={current[side]} onChange={(e) => change(side, e.target.value)} className="absolute inset-0 size-full cursor-pointer text-base opacity-0">
                {products.map((p) => <option key={p.slug} value={p.slug}>{productTitle(p)}, {CONDITION_LABEL[p.condition].toLowerCase()}, {formatUsd(p.priceUsd)}</option>)}
              </select>
            </div>
          </div>
        ))}
      </div>

      <fieldset className="mt-10">
        <legend className="text-heading">¿Qué te importa más?</legend>
        <p className="mt-1 text-soft">Tocá una o varias y te decimos cuál gana.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {CRITERION_IDS.map((id) => (
            <label key={id} className={chip}>
              <input type="checkbox" className="sr-only" checked={wants.includes(id)} onChange={() => setWants(wants.includes(id) ? wants.filter((w) => w !== id) : [...wants, id])} />
              {CRITERIA[id].want}
            </label>
          ))}
        </div>
      </fieldset>

      <div aria-live="polite" data-testid="mejor">
        {result && (
          <div className="on-dark mt-6 rounded-panel bg-luzu p-6 text-white sm:p-8">
            <h2 className="text-heading">{result.title}</h2>
            <ul className="mt-3 grid gap-1.5">{result.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            {result.tradeoff && <p className="mt-3 opacity-85">{result.tradeoff}</p>}
          </div>
        )}
      </div>

      <h2 className="mt-12 text-heading">Punto por punto</h2>
      <p className="mt-1 text-soft">En verde, el que gana.</p>
      <div className="sticky top-16 z-10 mt-4 grid grid-cols-2 gap-3 bg-white py-3 font-semibold leading-tight sm:gap-6 lg:top-20">
        {SIDES.map((side) => <Link key={side} href={`/equipos/${pair[side].slug}`} className="inline-flex min-h-6 items-center underline-offset-4 hover:underline">{productTitle(pair[side])}</Link>)}
      </div>
      <ul className="grid gap-6">
        {CRITERION_IDS.map((id) => {
          const winner = winnerOf(id, pair);
          return (
            <li key={id}>
              <h3 className="font-medium">{CRITERIA[id].question}{winner === null && <span className="font-normal text-soft"> Empatan</span>}</h3>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:gap-6">
                {SIDES.map((side) => (
                  <p key={side} className={`flex min-h-14 items-center gap-2 rounded-control px-3 py-2 leading-tight sm:px-4 ${winner === side ? "bg-glow font-semibold" : "bg-mist text-soft"}`}>
                    <span className="sr-only">{productTitle(pair[side])}: </span>
                    {winner === side && <><Check aria-hidden className="size-5 shrink-0" /><span className="sr-only">gana, </span></>}
                    {CRITERIA[id].show(pair[side])}
                  </p>
                ))}
              </div>
            </li>
          );
        })}
      </ul>

      <details className="mt-10 border-y border-line">
        <summary className="flex min-h-14 cursor-pointer items-center font-semibold">Ver estado, color y garantía</summary>
        <div className="grid grid-cols-2 gap-3 pb-6 sm:gap-6">
          {SIDES.map((side) => (
            <dl key={side} className="grid content-start gap-3" aria-label={productTitle(pair[side])}>
              {details(pair[side]).map(([label, value]) => <div key={label}><dt className="text-sm text-soft">{label}</dt><dd>{value}</dd></div>)}
            </dl>
          ))}
        </div>
      </details>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6">
        {SIDES.map((side) => (
          <ContactLink key={side} contact={buildContact(business, productMessage(pair[side], "comparador"))} select={toSelection(pair[side])} label={`Consultar por ${productTitle(pair[side])}`} className={buttonClass(result && result.winner !== side ? "secondary" : "primary", "w-full px-2! leading-tight max-sm:[&>svg]:hidden")}>
            Quiero el {pair[side].modelName.replace("iPhone ", "")}
          </ContactLink>
        ))}
      </div>
    </div>
  );
}
