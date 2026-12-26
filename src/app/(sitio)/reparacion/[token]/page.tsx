import { Check } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactLink } from "@/components/commerce/contact-link";
import { PageIntro } from "@/components/layout/page-intro";
import { buttonClass } from "@/components/ui/button";
import { env } from "@/config/env";
import { formatDateTime } from "@/domain/dates";
import { getModel } from "@/domain/iphone-models";
import { REPAIR_STATUS_LABEL, REPAIR_STEPS, SERVICE_LABEL } from "@/domain/operations";
import { formatUsd } from "@/domain/product";
import { getBusiness } from "@/repositories/content";
import { findRepair } from "@/repositories/public-requests";
import { buildContact } from "@/services/contact";

export const metadata: Metadata = { title: "Tu reparación", robots: { index: false, follow: false } };

export default async function RepairStatusPage({ params }: PageProps<"/reparacion/[token]">) {
  const { token } = await params;
  const order = env.hasDatabase && /^[0-9a-f]{64}$/.test(token) ? await findRepair(token) : null;
  if (!order) notFound();
  const device = getModel(order.model_id)?.name ?? order.other_model ?? "Tu equipo";
  const position = REPAIR_STEPS.findIndex((s) => s === order.status);
  const when = new Map(order.history.map((h) => [h.status, h.at]));
  const contact = buildContact(await getBusiness(), `Hola Luzu! Quería consultar por la reparación ${order.reference}.\n\nRef: ${order.reference} · web-reparacion`);
  return (
    <>
      <PageIntro title={REPAIR_STATUS_LABEL[order.status]}>
        <p>{device}, {SERVICE_LABEL[order.service].toLowerCase()}. Orden {order.reference}.</p>
      </PageIntro>
      <div className="shell grid max-w-5xl! gap-12 pb-28 lg:grid-cols-2">
        {position >= 0 && (
          <ol aria-label="Avance de la reparación" className="grid content-start">
            {REPAIR_STEPS.map((step, i) => {
              const done = i < position || order.status === "entregado";
              const at = i <= position ? when.get(step) : undefined;
              return (
                <li key={step} aria-current={i === position ? "step" : undefined} className={`relative flex gap-4 pb-7 last:pb-0 ${i < REPAIR_STEPS.length - 1 ? "before:absolute before:left-3.5 before:top-7 before:h-full before:w-px before:bg-line" : ""}`}>
                  <span aria-hidden className={`relative grid size-7 shrink-0 place-items-center rounded-full ${done ? "bg-leaf text-white" : i === position ? "border-4 border-leaf bg-white" : "border border-field bg-white"}`}>{done && <Check className="size-4" />}</span>
                  <div>
                    <p className={i > position ? "text-soft" : "font-semibold"}>{REPAIR_STATUS_LABEL[step]}</p>
                    {at && <p className="text-sm text-soft">{formatDateTime(at)}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <div className="content-start">
          {order.price_usd !== null && (
            <div className="rounded-panel bg-tint p-6">
              <p className="font-semibold">{order.approved ? "Presupuesto aprobado" : "Presupuesto"}</p>
              <p className="mt-1 text-title tabular-nums">{formatUsd(order.price_usd)}</p>
              {!order.approved && <p className="mt-2">Escribinos para aprobarlo o hacer cualquier pregunta. No empezamos sin tu OK.</p>}
            </div>
          )}
          {order.note && <p className="mt-6 whitespace-pre-line">{order.note}</p>}
          <ContactLink contact={contact} className={buttonClass("primary", "mt-6")}>Consultar por mi reparación</ContactLink>
          <p className="mt-6 text-sm text-soft">Este enlace es personal: quien lo tenga puede ver el estado.</p>
        </div>
      </div>
    </>
  );
}
