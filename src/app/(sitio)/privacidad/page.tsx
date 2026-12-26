import type { Metadata } from "next";
import { env } from "@/config/env";
import { LegalPage } from "@/components/layout/legal-page";

export const metadata: Metadata = { title: "Política de privacidad (borrador)", robots: { index: false } };

/** Describe lo que el sitio hace HOY, que depende de si hay base de datos conectada. */
const SECTIONS: [string, string][] = env.hasDatabase
  ? [
      ["Qué datos usamos", "Tu nombre, los datos de tu equipo y, si nos los dejás, tu celular y tu usuario de Instagram. Para agendar una visita el celular es obligatorio. No pedimos documento ni datos de pago."],
      ["Qué hacemos con ellos", "Guardamos tu solicitud para responderte, preparar tu cotización, coordinar tu visita o seguir tu reparación. Solo la ve el equipo de Luzu. No vendemos ni publicamos tus datos."],
      ["Avisos y seguimiento", "Contestamos lo que nos pedís. Para mandarte recordatorios u ofertas necesitamos tu autorización, y podés darte de baja cuando quieras."],
      ["Qué queda en tu dispositivo", "Mientras navegás recordamos en tu navegador el equipo que elegiste, lo que escribiste en los formularios y por qué enlace llegaste. Se borra al cerrar la pestaña."],
      ["Medición", "Contamos de forma anónima los clics de contacto y desde qué página se hicieron. No usamos cookies publicitarias ni herramientas de medición de terceros."],
      ["Enlaces privados", "El estado de tu turno o reparación se ve con un enlace personal. Quien lo tenga puede abrirlo: compartilo solo si querés."],
      ["Terceros", "WhatsApp e Instagram tienen sus propias políticas de privacidad, que se aplican a los mensajes que envíes por esos medios."],
      ["Tus derechos", "Podés pedirnos acceder a tus datos, corregirlos o eliminarlos escribiéndonos por los medios de la página de contacto."],
    ]
  : [
      ["Qué datos usamos", "En los formularios te pedimos tu nombre y los datos de tu equipo. No pedimos teléfono, documento ni datos de pago."],
      ["Qué hacemos con ellos", "El sitio los usa para armar el mensaje que vos decidís enviarnos. No los guardamos en una base de datos. Los recibimos cuando mandás el mensaje por WhatsApp o Instagram, y los usamos para responderte."],
      ["Qué queda en tu dispositivo", "Mientras navegás recordamos en tu navegador el equipo que elegiste, lo que escribiste en los formularios y por qué enlace llegaste. Se borra al cerrar la pestaña."],
      ["Terceros", "WhatsApp e Instagram tienen sus propias políticas de privacidad, que se aplican a los mensajes que envíes por esos medios. Este sitio no usa cookies publicitarias ni herramientas de medición."],
      ["Tus derechos", "Podés pedirnos acceder a tus datos, corregirlos o eliminarlos escribiéndonos por los medios de la página de contacto."],
    ];

export default function PrivacyPage() {
  return <LegalPage title="Política de privacidad" sections={SECTIONS} />;
}
