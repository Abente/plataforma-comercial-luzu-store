"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useForm, useWatch, type DefaultValues } from "react-hook-form";
import { formatStorage, getModel, OTHER_MODEL } from "@/domain/iphone-models";
import { QUOTE_DISCLAIMER, QUOTE_STATUS_LABEL } from "@/domain/quote";
import {
  COSMETIC_LABEL, cosmeticOf, MARK_FIELDS, MARK_QUESTIONS, MARKS, PARTS, PARTS_LABEL, tradeInSchema, WORKS, WORKS_LABEL,
  YES_NO_UNSURE, YES_NO_UNSURE_LABEL, type TradeInRequest,
} from "@/domain/requests";
import { SelectedSummary, useSelectedProduct } from "@/components/commerce/selected-product";
import { campaign, customer, rememberCustomer, selectedProduct } from "@/components/commerce/visit";
import { ButtonLink } from "@/components/ui/button";
import { formatUsd, type Selection } from "@/domain/product";
import { prepareTradeIn, type PreliminaryQuote } from "@/services/actions";
import { ChoiceField, ContactFields, SelectField, TextField, toOptions } from "./fields";
import { ModelOptions } from "./model-select";
import { ReadyToSend } from "./ready-to-send";
import { Wizard, type WizardStep } from "./wizard";

type T = TradeInRequest;
const UNDECIDED = "Todavía no sé";

const DEFAULTS: DefaultValues<T> = {
  modelId: "", otherModel: "", storageGb: "", color: "", batteryPct: "", batteryUnknown: false,
  replacedParts: [], otherIssues: "", desired: "", name: "", phone: "", instagram: "",
};

interface Props {
  /** Equipos publicados que puede elegir. */
  available: Selection[];
  /** Slug que viene en el enlace. */
  preselected?: string;
  saves: boolean;
}

export function TradeInForm({ available, preselected, saves }: Props) {
  const [result, setResult] = useState<Extract<Awaited<ReturnType<typeof prepareTradeIn>>, { ok: true }>>();
  const form = useForm<T>({
    resolver: zodResolver(tradeInSchema),
    defaultValues: DEFAULTS,
  });
  const { control, setValue } = form;
  const [modelId, batteryUnknown, repaired, screenMarks, frameMarks, backMarks] = useWatch({ control, name: ["modelId", "batteryUnknown", "repaired", "screenMarks", "frameMarks", "backMarks"] });
  const cosmetic = cosmeticOf({ screenMarks, frameMarks, backMarks });
  const selected = useSelectedProduct(available, preselected);
  // El equipo elegido manda sobre el campo: así no se vuelve a preguntar.
  const selectedSku = selected?.sku;
  useEffect(() => {
    if (selectedSku) setValue("desired", selectedSku);
    else if (available.some((p) => p.sku === form.getValues("desired"))) setValue("desired", "");
  }, [selectedSku, setValue, form, available]);
  const model = getModel(modelId);
  const isOther = modelId === OTHER_MODEL;
  const works = toOptions(WORKS, WORKS_LABEL);

  if (result) {
    return (
      <ReadyToSend title={result.saved ? "Recibimos tu solicitud" : "Tu solicitud está lista"} saved={result.saved} reference={result.reference} contact={result.contact} onRestart={() => { form.reset({ ...DEFAULTS, ...customer.get(), desired: selectedSku ?? "" }); setResult(undefined); }}>
        {result.quote && <QuoteSummary quote={result.quote} />}
        <p><strong className="text-ink">Estado: {QUOTE_STATUS_LABEL[result.quoteStatus].toLowerCase()}.</strong> {QUOTE_DISCLAIMER}</p>
        <p>Si tenés fotos del equipo, mandalas en el mismo chat: ayudan a cotizar mejor.</p>
        <p><Link href="/agendar?motivo=canje" className="font-medium text-luzu underline underline-offset-4">Agendá una visita</Link> para que lo revisemos.</p>
      </ReadyToSend>
    );
  }

  const steps: WizardStep<T>[] = [
    {
      title: "¿Qué iPhone tenés?",
      fields: ["modelId", "otherModel", "storageGb", "color"],
      content: (
        <>
          <SelectField<T>
            name="modelId"
            label="Modelo"
            hint="Lo ves en Configuración, General, Información."
            placeholder="Elegí tu modelo"
            onChange={() => setValue("storageGb", "")}
          >
            <ModelOptions />
          </SelectField>
          {isOther && <TextField<T> name="otherModel" label="¿Qué modelo es?" maxLength={60} />}
          {(model || isOther) && (
            <ChoiceField<T>
              name="storageGb"
              label="Capacidad"
              options={[
                ...(model?.storagesGb ?? [64, 128, 256, 512]).map((s) => ({ value: String(s), label: formatStorage(s) })),
                { value: "no-se", label: "No sé" },
              ]}
            />
          )}
          <TextField<T> name="color" label="Color (opcional)" maxLength={40} />
        </>
      ),
    },
    {
      title: "¿En qué estado está?",
      fields: ["batteryPct", "batteryUnknown", ...MARK_FIELDS],
      content: (
        <>
          <div>
            <TextField<T> name="batteryPct" label="Capacidad máxima de la batería" hint="En Configuración, Batería, Salud de la batería." inputMode="numeric" suffix="%" maxLength={3} disabled={batteryUnknown} />
            <label className="mt-3 flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-luzu" {...form.register("batteryUnknown", { onChange: () => form.clearErrors("batteryPct") })} />
              No lo sé
            </label>
          </div>
          {MARK_FIELDS.map((f) => (
            <ChoiceField<T> key={f} name={f} label={MARK_QUESTIONS[f].label} hint={MARK_QUESTIONS[f].hint} options={toOptions(MARKS, MARK_QUESTIONS[f].options)} />
          ))}
          <div role="status">
            {cosmetic && (
              <p className="rounded-panel bg-tint p-5 text-ink">
                Según tus respuestas, lo tomamos como <strong>{COSMETIC_LABEL[cosmetic].toLowerCase()}</strong>. Si al verlo está distinto, el valor puede cambiar.
              </p>
            )}
          </div>
        </>
      ),
    },
    {
      title: "¿Funciona todo?",
      fields: ["screen", "biometrics", "cameras", "charging"],
      content: (
        <>
          <ChoiceField<T> name="screen" label="Pantalla y táctil" options={works} />
          <ChoiceField<T> name="biometrics" label={!model ? "Face ID o Touch ID" : model.biometrics === "touch-id" ? "Touch ID" : "Face ID"} options={works} />
          <ChoiceField<T> name="cameras" label="Cámaras" options={works} />
          <ChoiceField<T> name="charging" label="Carga" options={works} />
        </>
      ),
    },
    {
      title: "¿Tuvo reparaciones?",
      fields: ["repaired", "replacedParts", "otherIssues"],
      content: (
        <>
          <ChoiceField<T> name="repaired" label="¿Le cambiaron o repararon algo?" options={toOptions(YES_NO_UNSURE, YES_NO_UNSURE_LABEL)} />
          {repaired === "si" && <ChoiceField<T> name="replacedParts" label="¿Qué le cambiaron?" hint="Podés marcar más de una." multiple options={toOptions(PARTS, PARTS_LABEL)} />}
          <TextField<T> name="otherIssues" label="¿Algo más que tengamos que saber? (opcional)" hint="Fallas, golpes o detalles que no preguntamos." multiline maxLength={400} />
        </>
      ),
    },
    {
      title: selected ? "¿Con quién hablamos?" : "¿Qué te querés llevar?",
      fields: ["desired", "name", "phone", "instagram"],
      content: (
        <>
          {!selected && (
            <SelectField<T> name="desired" label="Equipo que te interesa" placeholder="Elegí una opción" onChange={(sku) => selectedProduct.set(available.find((p) => p.sku === sku) ?? null)}>
              {available.map((p) => <option key={p.sku} value={p.sku}>{p.title}, {p.detail}: {formatUsd(p.priceUsd)}</option>)}
              <option>{UNDECIDED}</option>
              <option>Otro que no está publicado</option>
            </SelectField>
          )}
          <ContactFields saves={saves} />
          <p className="text-soft">{QUOTE_DISCLAIMER}</p>
        </>
      ),
    },
  ];

  return (
    <>
    {selected && <SelectedSummary product={selected} available={available} note="Vas a pagar la diferencia entre este precio y lo que valga tu equipo." />}
    <Wizard
      form={form}
      steps={steps}
      draftKey="luzu:canje:2"
      submitLabel={saves ? "Enviar solicitud" : "Preparar solicitud"}
      onSubmit={async (values) => {
        const response = await prepareTradeIn({ ...values, desired: selectedSku ?? values.desired }, campaign.get());
        if (response.ok) {
          rememberCustomer(values);
          setResult(response);
        }
        return response.ok;
      }}
    />
    </>
  );
}

/** Al cliente se le muestra el valor de toma y la diferencia, nunca cómo se calculó. */
function QuoteSummary({ quote: { takeUsd, desired } }: { quote: PreliminaryQuote }) {
  const difference = desired?.differenceUsd ?? 0;
  return (
    <div className="rounded-panel bg-tint p-6 text-ink" data-testid="cotizacion">
      <p className="font-semibold">Estimación para tu equipo</p>
      <p className="mt-1 text-title tabular-nums">{formatUsd(takeUsd)}</p>
      {desired && (
        <p className="mt-2 text-lg">
          {difference > 0
            ? <>Para llevarte el {desired.title} ({formatUsd(desired.priceUsd)}) tendrías que sumar <strong>{formatUsd(difference)}</strong>.</>
            : <>Alcanza para el {desired.title} ({formatUsd(desired.priceUsd)}). Cómo resolver el saldo a favor lo vemos con vos.</>}
        </p>
      )}
      <ButtonLink href={`/equipos?toma=${takeUsd}`} variant="secondary" className="mt-5">Ver qué me alcanza</ButtonLink>
    </div>
  );
}
