import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { formatStorage, getModel, modelsByGeneration } from "@/domain/iphone-models";

const CONTROL = "mt-1.5 block w-full rounded-control border border-field bg-white px-3 text-base font-normal";

export function Field({ label, hint, className = "", ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label className={`block text-sm font-medium ${className}`}>
      {label}
      <input {...props} className={`${CONTROL} h-12 ${props.type === "file" ? "py-2.5" : ""}`} />
      {hint && <span className="mt-1 block font-normal text-soft">{hint}</span>}
    </label>
  );
}
export const Money = (props: ComponentProps<typeof Field>) => <Field type="number" inputMode="decimal" min={0} step="0.01" {...props} label={`${props.label} (USD)`} />;

export function Area({ label, className = "", ...props }: ComponentProps<"textarea"> & { label: string }) {
  return <label className={`block text-sm font-medium ${className}`}>{label}<textarea rows={3} {...props} className={`${CONTROL} py-2.5`} /></label>;
}

export function Select({ label, options, empty, children, className = "", ...props }: ComponentProps<"select"> & { label: string; options?: Record<string, string>; empty?: string }) {
  return (
    <label className={`block text-sm font-medium ${className}`}>
      {label}
      <select {...props} className={`${CONTROL} select-arrow h-12`}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options && Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        {children}
      </select>
    </label>
  );
}

export function Check({ label, ...props }: ComponentProps<"input"> & { label: ReactNode }) {
  return <label className="flex min-h-11 items-center gap-3"><input type="checkbox" {...props} className="size-5 shrink-0 accent-luzu" /><span>{label}</span></label>;
}

export const ModelOptions = () =>
  modelsByGeneration().map(({ generation, models }) => (
    <optgroup key={generation} label={generation}>{models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</optgroup>
  ));
export const STORAGES = Object.fromEntries([16, 32, 64, 128, 256, 512, 1024, 2048].map((gb) => [gb, formatStorage(gb)]));
export const deviceName = (modelId: string | null, storageGb?: number | null) =>
  [getModel(modelId ?? undefined)?.name ?? modelId, storageGb && formatStorage(storageGb)].filter(Boolean).join(" ");

export function PanelTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><h1 className="text-3xl font-semibold tracking-tight">{children}</h1>{action}</div>;
}
export function Block({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return <section id={id} className="border-t border-line py-7 first-of-type:border-t-0 first-of-type:pt-0"><h2 className="mb-4 text-xl font-semibold">{title}</h2>{children}</section>;
}

type Tone = "neutral" | "good" | "alert";
export function Tag({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  const color = { neutral: "bg-mist text-ink", good: "bg-tint text-luzu", alert: "border border-error text-error" }[tone];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-medium ${color}`}>{children}</span>;
}

export const Rows = ({ children, empty }: { children: ReactNode[]; empty: string }) =>
  children.length === 0 ? <p className="py-4 text-soft">{empty}</p> : <ul className="divide-y divide-line border-y border-line">{children}</ul>;

export function Row({ href, title, detail, side, tag }: { href?: string; title: ReactNode; detail?: ReactNode; side?: ReactNode; tag?: ReactNode }) {
  const body = (
    <>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium">{title}{tag}</p>
        {detail && <div className="mt-0.5 text-sm text-soft">{detail}</div>}
      </div>
      {side && <div className="shrink-0 text-right tabular-nums">{side}</div>}
    </>
  );
  const box = "flex items-start gap-4 py-3.5";
  return <li>{href ? <Link href={href} className={`${box} -mx-3 rounded-control px-3 hover:bg-mist`}>{body}</Link> : <div className={box}>{body}</div>}</li>;
}

/** Nombre y usuario de Instagram, siempre. Si falta el usuario se dice: nunca se deduce. */
export function Person({ name, instagram }: { name: string | null; instagram: string | null }) {
  return <span>{name ?? "Sin nombre"} <span className="font-normal text-soft">{instagram ? `@${instagram}` : "(Instagram no disponible)"}</span></span>;
}

export function FilterBar({ children, action }: { children: ReactNode; action: string }) {
  return (
    <form action={action} className="mb-6 grid grid-cols-2 items-end gap-3 sm:grid-cols-4">
      {children}
      <button className="min-h-12 rounded-full border border-field px-5 font-medium hover:bg-tint">Aplicar</button>
    </form>
  );
}
