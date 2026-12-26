"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FormProvider, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { useDraft } from "./use-draft";

export interface WizardStep<T extends FieldValues> {
  title: string;
  /** Campos que deben ser válidos para avanzar. */
  fields: Path<T>[];
  content: ReactNode;
}

interface Props<T extends FieldValues, O> {
  form: UseFormReturn<T, unknown, O>;
  steps: WizardStep<T>[];
  draftKey: string;
  overrides?: Partial<T>;
  submitLabel: string;
  /** Devuelve false si el servidor rechazó los datos. */
  onSubmit: (values: O) => Promise<boolean>;
}

export function Wizard<T extends FieldValues, O>({ form, steps, draftKey, overrides, submitLabel, onSubmit }: Props<T, O>) {
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const draft = useDraft(draftKey, form, step, setStep, overrides);
  const isLast = step === steps.length - 1;
  const current = steps[step];

  // Al cambiar de paso, el foco va al título: lectores de pantalla y teclado siguen el recorrido.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  const go = (to: number) => {
    moved.current = true;
    setFailed(false);
    setStep(to);
  };

  const submit = () => form.handleSubmit(
    async (values) => {
      setFailed(false);
      try {
        if (await onSubmit(values)) return draft.clear();
      } catch {
        // Sin conexión o error del servidor: se conserva todo lo cargado.
      }
      setFailed(true);
    },
    (errors) => {
      const first = steps.findIndex((s) => s.fields.some((f) => f in errors));
      if (first >= 0 && first !== step) go(first);
    },
  )();

  const next = async () => {
    if (await form.trigger(current.fields, { shouldFocus: true })) go(step + 1);
  };

  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void (isLast ? submit() : next());
        }}
      >
        <div className="flex items-center justify-between gap-4 text-soft">
          <p>Paso {step + 1} de {steps.length}</p>
          {step > 0 && (
            <button type="button" onClick={() => go(step - 1)} className="-my-2 inline-flex min-h-11 items-center gap-2 font-medium text-luzu">
              <ArrowLeft aria-hidden className="size-5" /> Atrás
            </button>
          )}
        </div>
        <div
          role="progressbar"
          aria-label="Avance del formulario"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={step + 1}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full origin-left rounded-full bg-leaf transition-transform duration-500 ease-out-soft"
            style={{ transform: `scaleX(${(step + 1) / steps.length})` }}
          />
        </div>
        <h2 ref={heading} tabIndex={-1} className="mt-8 text-heading outline-none">{current.title}</h2>
        <div className="mt-6 grid gap-7">{current.content}</div>
        {failed && (
          <p role="alert" className="mt-6 rounded-control border border-error p-4 text-error">
            No pudimos preparar tu solicitud. Revisá la conexión y probá otra vez: lo que cargaste sigue acá.
          </p>
        )}
        <Button type="submit" disabled={form.formState.isSubmitting} className="mt-9 w-full sm:w-auto sm:min-w-48">
          {isLast ? (form.formState.isSubmitting ? "Preparando…" : submitLabel) : "Siguiente"}
        </Button>
      </form>
    </FormProvider>
  );
}
