"use client";

import type { ReactNode } from "react";
import { get, useFormContext, type FieldValues, type Path } from "react-hook-form";

function useField(name: string) {
  const { register, formState } = useFormContext();
  const error = (get(formState.errors, name) as { message?: string } | undefined)?.message;
  return { register, error, errorId: `${name}-error` };
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} className="mt-2 text-base font-medium text-error">{message}</p> : null;
}

const INPUT = "mt-2 block w-full rounded-control border border-field bg-white px-4 text-base aria-[invalid=true]:border-error";

interface Base<T extends FieldValues> {
  name: Path<T>;
  label: string;
  hint?: string;
}

export function TextField<T extends FieldValues>({
  name, label, hint, multiline, ...rest
}: Base<T> & { multiline?: boolean; inputMode?: "numeric" | "tel"; autoComplete?: string; disabled?: boolean; maxLength?: number; suffix?: string }) {
  const { register, error, errorId } = useField(name);
  const { suffix, disabled, ...input } = rest;
  const describedBy = [hint && `${name}-hint`, error && errorId].filter(Boolean).join(" ") || undefined;
  // readOnly en vez de disabled: RHF borra el valor de los campos deshabilitados.
  const props = { id: name, "aria-invalid": Boolean(error), "aria-describedby": describedBy, readOnly: disabled, ...input, ...register(name) };
  return (
    <div className={disabled ? "opacity-50" : ""}>
      <label htmlFor={name} className="font-semibold">{label}</label>
      {hint && <p id={`${name}-hint`} className="text-soft">{hint}</p>}
      {multiline ? (
        <textarea rows={4} className={`${INPUT} py-3`} {...props} />
      ) : (
        <div className="relative">
          <input type="text" className={`${INPUT} h-13 ${suffix ? "pr-14" : ""}`} {...props} />
          {suffix && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-4 grid place-items-center text-soft">{suffix}</span>}
        </div>
      )}
      <FieldError id={errorId} message={error} />
    </div>
  );
}

export function SelectField<T extends FieldValues>({
  name, label, hint, placeholder, children, onChange,
}: Base<T> & { placeholder: string; children: ReactNode; onChange?: (value: string) => void }) {
  const { register, error, errorId } = useField(name);
  return (
    <div>
      <label htmlFor={name} className="font-semibold">{label}</label>
      {hint && <p className="text-soft">{hint}</p>}
      <select
        id={name}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`${INPUT} select-arrow h-13`}
        {...register(name, { onChange: (e) => onChange?.(e.target.value) })}
      >
        <option value="">{placeholder}</option>
        {children}
      </select>
      <FieldError id={errorId} message={error} />
    </div>
  );
}

const CHIP =
  "flex min-h-12 cursor-pointer items-center justify-center rounded-control border border-field bg-white px-4 py-2.5 text-center text-base transition-colors hover:border-luzu has-checked:border-luzu has-checked:bg-luzu has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-leaf";

/** Opciones a la vista en vez de un desplegable: un toque menos en el teléfono. */
export function ChoiceField<T extends FieldValues>({
  name, label, hint, options, multiple,
}: Base<T> & { options: { value: string; label: string }[]; multiple?: boolean }) {
  const { register, error, errorId } = useField(name);
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className="font-semibold">{label}</legend>
      {hint && <p className="text-soft">{hint}</p>}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className={CHIP}>
            <input type={multiple ? "checkbox" : "radio"} value={o.value} className="sr-only" {...register(name)} />
            {o.label}
          </label>
        ))}
      </div>
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
}

export const toOptions = <K extends string>(keys: readonly K[], labels: Record<K, string>) =>
  keys.map((value) => ({ value, label: labels[value] }));

/** Nombre y vías de contacto. Teléfono y usuario solo se piden si la solicitud se guarda: si no, la charla sigue en el chat. */
export function ContactFields({ saves }: { saves: boolean }) {
  return (
    <>
      <TextField<{ name: string }> name="name" label="Tu nombre" autoComplete="given-name" maxLength={60} />
      {saves && (
        <>
          <TextField<{ phone: string }> name="phone" label="Celular (opcional)" hint="Para responderte por WhatsApp." inputMode="tel" autoComplete="tel" maxLength={25} />
          <TextField<{ instagram: string }> name="instagram" label="Tu usuario de Instagram (opcional)" maxLength={80} />
        </>
      )}
    </>
  );
}
