"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch, type DefaultValues } from "react-hook-form";
import { formatStorage, getModel, OTHER_MODEL } from "@/domain/iphone-models";
import { QUOTE_DISCLAIMER, QUOTE_STATUS_LABEL } from "@/domain/quote";
import {
  COSMETIC, COSMETIC_LABEL, PARTS, PARTS_LABEL, tradeInSchema, WORKS, WORKS_LABEL,
  YES_NO_UNSURE, YES_NO_UNSURE_LABEL, type TradeInRequest,
} from "@/domain/requests";
import { prepareTradeIn } from "@/services/actions";
import { ChoiceField, SelectField, TextField, toOptions } from "./fields";
import { ModelOptions } from "./model-select";
import { ReadyToSend } from "./ready-to-send";
import { Wizard, type WizardStep } from "./wizard";

type T = TradeInRequest;
const UNDECIDED = "Todavía no sé";

const DEFAULTS: DefaultValues<T> = {
  modelId: "", otherModel: "", storageGb: "", color: "", batteryPct: "", batteryUnknown: false,
  replacedParts: [], otherIssues: "", desired: "", name: "",
};

interface Props {
  /** Equipos publicados, ya formateados para elegir. */
  available: string[];
  preselected?: string;
}

export function TradeInForm({ available, preselected }: Props) {
  const [result, setResult] = useState<Extract<Awaited<ReturnType<typeof prepareTradeIn>>, { ok: true }>>();
  const form = useForm<T>({
    resolver: zodResolver(tradeInSchema),
    defaultValues: { ...DEFAULTS, desired: preselected ?? "" },
  });
  const { control, setValue } = form;
  const [modelId, batteryUnknown, repaired] = useWatch({ control, name: ["modelId", "batteryUnknown", "repaired"] });
  const model = getModel(modelId);
  const isOther = modelId === OTHER_MODEL;
  const works = toOptions(WORKS, WORKS_LABEL);

  if (result) {
    return (
      <ReadyToSend title="Tu solicitud está lista" contact={result.contact} onRestart={() => { form.reset({ ...DEFAULTS, desired: preselected ?? "" }); setResult(undefined); }}>
        <p><strong className="text-ink">Estado: {QUOTE_STATUS_LABEL[result.quoteStatus].toLowerCase()}.</strong> {QUOTE_DISCLAIMER}</p>
        <p>Si tenés fotos del equipo, mandalas en el mismo chat: ayudan a cotizar mejor.</p>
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
      fields: ["batteryPct", "batteryUnknown", "cosmetic"],
      content: (
        <>
          <div>
            <TextField<T> name="batteryPct" label="Capacidad máxima de la batería" hint="En Configuración, Batería, Salud de la batería." inputMode="numeric" suffix="%" maxLength={3} disabled={batteryUnknown} />
            <label className="mt-3 flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-luzu" {...form.register("batteryUnknown", { onChange: () => form.clearErrors("batteryPct") })} />
              No lo sé
            </label>
          </div>
          <ChoiceField<T> name="cosmetic" label="Estado estético" options={toOptions(COSMETIC, COSMETIC_LABEL)} />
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
          <ChoiceField<T> name="repaired" label="¿Lo repararon alguna vez?" options={toOptions(YES_NO_UNSURE, YES_NO_UNSURE_LABEL)} />
          {repaired === "si" && <ChoiceField<T> name="replacedParts" label="¿Qué le cambiaron?" hint="Podés marcar más de una." multiple options={toOptions(PARTS, PARTS_LABEL)} />}
          <TextField<T> name="otherIssues" label="¿Algo más que tengamos que saber? (opcional)" hint="Fallas, golpes o detalles que no preguntamos." multiline maxLength={400} />
        </>
      ),
    },
    {
      title: "¿Qué te querés llevar?",
      fields: ["desired", "name"],
      content: (
        <>
          <SelectField<T> name="desired" label="Equipo que te interesa" placeholder="Elegí una opción">
            {available.map((label) => <option key={label}>{label}</option>)}
            <option>{UNDECIDED}</option>
            <option>Otro que no está publicado</option>
          </SelectField>
          <TextField<T> name="name" label="Tu nombre" autoComplete="given-name" maxLength={60} />
          <p className="text-soft">{QUOTE_DISCLAIMER}</p>
        </>
      ),
    },
  ];

  return (
    <Wizard
      form={form}
      steps={steps}
      draftKey="luzu:canje"
      overrides={preselected ? { desired: preselected } : undefined}
      submitLabel="Preparar solicitud"
      onSubmit={async (values) => {
        const response = await prepareTradeIn(values);
        if (response.ok) setResult(response);
        return response.ok;
      }}
    />
  );
}
