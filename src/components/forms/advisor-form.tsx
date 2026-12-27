"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useForm, type DefaultValues } from "react-hook-form";
import { compareHref } from "@/components/commerce/compare";
import { ContactLink } from "@/components/commerce/contact-link";
import { ProductPhoto } from "@/components/commerce/product-photo";
import { Button, ButtonLink, buttonClass } from "@/components/ui/button";
import type { Recommendation } from "@/domain/advisor";
import { CONDITION_LABEL, formatUsd, productTitle, toSelection } from "@/domain/product";
import {
  advisorSchema, CONDITION_PREFERENCE, CONDITION_PREFERENCE_LABEL, IMPORTANCE, IMPORTANCE_LABEL,
  USE_LABEL, USES, type AdvisorRequest,
} from "@/domain/requests";
import { runAdvisor } from "@/services/actions";
import { selectedProduct, track } from "@/components/commerce/visit";
import type { ContactTarget } from "@/services/contact";
import { ChoiceField, TextField, toOptions } from "./fields";
import { Wizard, type WizardStep } from "./wizard";

type T = AdvisorRequest;
const DEFAULTS: DefaultValues<T> = { budgetUsd: "" };

const STEPS: WizardStep<T>[] = [
  {
    title: "¿Cuánto querés gastar?",
    fields: ["budgetUsd", "hasTradeIn"],
    content: (
      <>
        <TextField<T> name="budgetUsd" label="Presupuesto en dólares" inputMode="numeric" suffix="USD" maxLength={5} />
        <ChoiceField<T> name="hasTradeIn" label="¿Tenés un iPhone para entregar?" options={[{ value: "si", label: "Sí" }, { value: "no", label: "No" }]} />
      </>
    ),
  },
  {
    title: "¿Cómo lo vas a usar?",
    fields: ["use", "camera", "battery"],
    content: (
      <>
        <ChoiceField<T> name="use" label="Uso principal" options={toOptions(["uso-diario", ...USES.filter((u) => u !== "uso-diario")] as const, USE_LABEL)} />
        <ChoiceField<T> name="camera" label="¿Cuánto te importa la cámara?" options={toOptions(IMPORTANCE, IMPORTANCE_LABEL)} />
        <ChoiceField<T> name="battery" label="¿Y la batería?" options={toOptions(IMPORTANCE, IMPORTANCE_LABEL)} />
      </>
    ),
  },
  {
    title: "Últimos detalles",
    fields: ["condition", "minStorageGb"],
    content: (
      <>
        <ChoiceField<T> name="condition" label="¿Nuevo o usado?" options={toOptions(CONDITION_PREFERENCE, CONDITION_PREFERENCE_LABEL)} />
        <ChoiceField<T>
          name="minStorageGb"
          label="Capacidad mínima"
          options={[{ value: "0", label: "Me da igual" }, { value: "128", label: "128 GB" }, { value: "256", label: "256 GB" }, { value: "512", label: "512 GB" }]}
        />
      </>
    ),
  },
];

export function AdvisorForm() {
  const [result, setResult] = useState<{ picks: Recommendation[]; contact: ContactTarget; hasTradeIn: boolean }>();
  const form = useForm<T>({ resolver: zodResolver(advisorSchema), defaultValues: DEFAULTS });

  if (result) return <Results {...result} onRestart={() => { form.reset(DEFAULTS); setResult(undefined); }} />;
  return (
    <div className="max-w-2xl">
      <Wizard
        form={form}
        steps={STEPS}
        draftKey="luzu:asesor"
        submitLabel="Ver recomendaciones"
        onSubmit={async (values) => {
          const response = await runAdvisor(values);
          if (response.ok) track("advisor_completed", { origin: "asesor" });
          if (response.ok) setResult({ ...response, hasTradeIn: values.hasTradeIn === "si" });
          return response.ok;
        }}
      />
    </div>
  );
}

function Results({ picks, contact, hasTradeIn, onRestart }: { picks: Recommendation[]; contact: ContactTarget; hasTradeIn: boolean; onRestart: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div>
      <h2 ref={heading} tabIndex={-1} className="text-title outline-none">
        {picks.length === 0 ? "Hoy no tenemos uno que encaje" : picks.length === 1 ? "Este es el que mejor encaja" : "Estos son los que mejor encajan"}
      </h2>
      {picks.length === 0 && (
        <p className="mt-4 max-w-xl text-lg text-soft">
          Preferimos no recomendarte algo que no cumple con lo que pediste. Mandanos tus respuestas y te avisamos qué podemos conseguir.
        </p>
      )}
      <ol className="mt-8 grid gap-10">
        {picks.map(({ product: p, reason, pros, cons }) => (
          <li key={p.id} data-testid="recommendation" className="grid gap-6 border-t border-line pt-8 sm:grid-cols-[14rem_1fr] sm:gap-10">
            <ProductPhoto photo={p.photos[0]} sizes="(min-width: 640px) 14rem, 90vw" />
            <div>
              <h3 className="text-heading">{productTitle(p)}</h3>
              <p className="mt-1 text-soft">{CONDITION_LABEL[p.condition]}, {p.color.toLowerCase()}</p>
              <p className="mt-3 text-heading font-medium tabular-nums">{formatUsd(p.priceUsd)}</p>
              <p className="mt-3 text-lg">{reason}</p>
              <div className="mt-5 grid gap-6 lg:grid-cols-2">
                <Points title="A favor" items={pros} />
                <Points title="Para tener en cuenta" items={cons} />
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
                <ButtonLink href={hasTradeIn ? `/plan-canje?equipo=${p.slug}` : `/agendar?equipo=${p.slug}&motivo=compra`} onClick={() => selectedProduct.set(toSelection(p))} variant="secondary">{hasTradeIn ? "Elegirlo y cotizar el mío" : "Agendar para verlo"}</ButtonLink>
                <Link href={`/equipos/${p.slug}`} className="inline-flex min-h-11 items-center font-semibold text-luzu underline underline-offset-4">Ver ficha completa</Link>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-12 flex flex-wrap gap-3 border-t border-line pt-8">
        <ContactLink contact={contact} className={buttonClass("primary")}>Hablarlo con un asesor</ContactLink>
        {picks.length > 1 && <ButtonLink href={compareHref(picks.slice(0, 2).map(({ product }) => product.slug))} variant="secondary">Comparar los dos primeros</ButtonLink>}
        <Button variant="ghost" onClick={onRestart}>Cambiar respuestas</Button>
      </div>
    </div>
  );
}

function Points({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h4 className="font-semibold">{title}</h4>
      <ul className="mt-1.5 grid list-disc gap-1.5 pl-5 text-soft marker:text-leaf">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}
