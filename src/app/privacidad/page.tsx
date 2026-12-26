import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/legal-page";

export const metadata: Metadata = { title: "Política de privacidad (borrador)", robots: { index: false } };

/** Describe lo que el sitio hace HOY. Actualizar cuando se sume base de datos o medición. */
const SECTIONS: [string, string][] = [
  ["Qué datos usamos", "En los formularios te pedimos tu nombre y los datos de tu equipo. No pedimos teléfono, documento ni datos de pago."],
  ["Qué hacemos con ellos", "El sitio los usa para armar el mensaje que vos decidís enviarnos. No los guardamos en una base de datos. Los recibimos cuando mandás el mensaje por WhatsApp o Instagram, y los usamos para responderte."],
  ["Qué queda en tu dispositivo", "Mientras completás un formulario guardamos el avance en tu navegador para que no lo pierdas. Se borra al terminar o al cerrar la pestaña."],
  ["Terceros", "WhatsApp e Instagram tienen sus propias políticas de privacidad, que se aplican a los mensajes que envíes por esos medios. Este sitio no usa cookies publicitarias ni herramientas de medición."],
  ["Tus derechos", "Podés pedirnos acceder a tus datos, corregirlos o eliminarlos escribiéndonos por los medios de la página de contacto."],
];

export default function PrivacyPage() {
  return <LegalPage title="Política de privacidad" sections={SECTIONS} />;
}
