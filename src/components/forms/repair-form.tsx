"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch, type DefaultValues } from "react-hook-form";
import { OTHER_MODEL } from "@/domain/iphone-models";
import { FAULT_LABEL, FAULTS, repairSchema, YES_NO_UNSURE, YES_NO_UNSURE_LABEL, type RepairRequest } from "@/domain/requests";
import { campaign, customer, rememberCustomer } from "@/components/commerce/visit";
import { prepareRepair } from "@/services/actions";
import { ChoiceField, ContactFields, SelectField, TextField, toOptions } from "./fields";
import { ModelOptions } from "./model-select";
import { ReadyToSend } from "./ready-to-send";
import { Wizard, type WizardStep } from "./wizard";

type T = RepairRequest;
const DEFAULTS: DefaultValues<T> = { modelId: "", otherModel: "", symptoms: "", previousRepairs: "", name: "", phone: "", instagram: "" };

export function RepairForm({ preselected, saves }: { preselected?: T["fault"]; saves: boolean }) {
  const [result, setResult] = useState<Extract<Awaited<ReturnType<typeof prepareRepair>>, { ok: true }>>();
  const defaultValues = { ...DEFAULTS, fault: preselected };
  const form = useForm<T>({ resolver: zodResolver(repairSchema), defaultValues });
  const [modelId, liquid, repaired] = useWatch({ control: form.control, name: ["modelId", "liquid", "repaired"] });
  const answers = toOptions(YES_NO_UNSURE, YES_NO_UNSURE_LABEL);

  if (result) {
    return (
      <ReadyToSend title={result.saved ? "Recibimos tu pedido" : "Tu pedido está listo"} saved={result.saved} reference={result.reference} contact={result.contact} onRestart={() => { form.reset({ ...defaultValues, ...customer.get() }); setResult(undefined); }}>
        <p>Con esta información te orientamos. El diagnóstico y el presupuesto se confirman al revisar el equipo.</p>
        <p>Si se ve el daño, mandá una foto en el mismo chat.</p>
      </ReadyToSend>
    );
  }

  const steps: WizardStep<T>[] = [
    {
      title: "¿Qué equipo es y qué le pasa?",
      fields: ["modelId", "otherModel", "fault"],
      content: (
        <>
          <SelectField<T> name="modelId" label="Modelo" hint="Lo ves en Configuración, General, Información." placeholder="Elegí tu modelo"><ModelOptions /></SelectField>
          {modelId === OTHER_MODEL && <TextField<T> name="otherModel" label="¿Qué modelo es?" hint="Si no lo sabés, contanos cómo es." maxLength={60} />}
          <ChoiceField<T> name="fault" label="Falla principal" options={toOptions(FAULTS, FAULT_LABEL)} />
        </>
      ),
    },
    {
      title: "Contanos un poco más",
      fields: ["symptoms", "physicalDamage", "liquid", "repaired", "previousRepairs"],
      content: (
        <>
          <TextField<T> name="symptoms" label="¿Qué hace y desde cuándo?" multiline maxLength={600} />
          <ChoiceField<T> name="physicalDamage" label="¿Tiene golpes o roturas?" options={answers} />
          <ChoiceField<T> name="liquid" label="¿Se mojó?" options={answers} />
          {liquid === "si" && <p className="rounded-control bg-tint p-4">Mientras tanto, dejalo apagado y no lo pongas a cargar.</p>}
          <ChoiceField<T> name="repaired" label="¿Lo repararon antes?" options={answers} />
          {repaired === "si" && <TextField<T> name="previousRepairs" label="¿Qué le hicieron? (opcional)" maxLength={300} />}
        </>
      ),
    },
    {
      title: "¿Con quién hablamos?",
      fields: ["name", "phone", "instagram"],
      content: (
        <>
          <ContactFields saves={saves} />
          {!saves && <p className="text-soft">No te pedimos teléfono: seguimos la conversación en el chat desde el que nos escribas.</p>}
        </>
      ),
    },
  ];

  return (
    <Wizard
      form={form}
      steps={steps}
      draftKey="luzu:servicio"
      overrides={preselected ? { fault: preselected } : undefined}
      submitLabel={saves ? "Enviar pedido" : "Preparar pedido"}
      onSubmit={async (values) => {
        // Si cambió de opinión, el detalle oculto no debe viajar.
        const response = await prepareRepair({ ...values, previousRepairs: values.repaired === "si" ? values.previousRepairs : "" }, campaign.get());
        if (response.ok) {
          rememberCustomer(values);
          setResult(response);
        }
        return response.ok;
      }}
    />
  );
}
