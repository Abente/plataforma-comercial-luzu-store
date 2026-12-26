import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/legal-page";

export const metadata: Metadata = { title: "Términos y condiciones (borrador)", robots: { index: false } };

const SECTIONS: [string, string][] = [
  ["Qué es este sitio", "Un catálogo y un medio de consulta. No se realizan compras, pagos ni reservas dentro del sitio."],
  ["Entrega inmediata y por encargo", "Los equipos de entrega inmediata no llevan seña. Los de por encargo se piden con una seña, siempre después de confirmar que estén disponibles. Los plazos son estimados. Las condiciones de la seña se informan antes de pagarla."],
  ["Disponibilidad y precios", "Los equipos y precios publicados se confirman al momento de la consulta. Consultar por un equipo no lo reserva."],
  ["Plan canje", "La cotización está sujeta a revisión del estado y funcionamiento del equipo. Solo es definitiva después de esa revisión."],
  ["Servicio técnico", "La orientación inicial no es un diagnóstico. El presupuesto y la posibilidad de reparación se confirman al revisar el equipo."],
  ["Garantía", "Se aplica la garantía informada para cada equipo o servicio, sin perjuicio de los derechos que la ley reconoce a los consumidores."],
  ["Marcas", "Luzu Store es un comercio independiente. iPhone y Apple son marcas de Apple Inc. y se mencionan para describir los productos."],
];

export default function TermsPage() {
  return <LegalPage title="Términos y condiciones" sections={SECTIONS} />;
}
