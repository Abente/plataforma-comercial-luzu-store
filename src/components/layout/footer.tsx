import Link from "next/link";
import { ContactLink } from "@/components/commerce/contact-link";
import { Logo } from "@/components/ui/logo";
import { getBusiness } from "@/repositories/content";
import { buildContact } from "@/services/contact";
import { generalMessage } from "@/services/messages";
import { NAV } from "./nav";

const link = "inline-flex items-center gap-2 py-1.5 text-white/80 transition-colors hover:text-white";

export async function Footer() {
  const business = await getBusiness();
  const contact = buildContact(business, generalMessage("pie"));
  return (
    <footer className="on-dark bg-forest text-white">
      <div className="shell grid grid-cols-2 gap-x-6 gap-y-6 pb-6 pt-10 sm:gap-y-10 sm:py-16 *:first:col-span-2 *:last:col-span-2 lg:*:first:col-span-1 lg:*:last:col-span-1 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs max-sm:hidden text-white/80">iPhone nuevos y usados, plan canje y servicio técnico.</p>
        </div>
        <nav aria-label="Pie de página">
          <ul>
            {NAV.map((item) => (
              <li key={item.href}><Link href={item.href} className={link}>{item.label}</Link></li>
            ))}
          </ul>
        </nav>
        <ul>
          <li><Link href="/asesor" className={link}>Encontrá tu iPhone</Link></li>
          <li><Link href="/comparar" className={link}>¿Cuál te conviene?</Link></li>
          <li><Link href="/preguntas-frecuentes" className={link}>Preguntas frecuentes</Link></li>
        </ul>
        <div>
          <ul>
            {contact.channel === "whatsapp" && (
              <li><ContactLink contact={contact} className={link}>WhatsApp</ContactLink></li>
            )}
            <li>
              <a href={`https://www.instagram.com/${business.instagram}/`} target="_blank" rel="noopener noreferrer" className={link}>
                Instagram @{business.instagram}
              </a>
            </li>
          </ul>
          {(business.address ?? business.area) && (
            <p className="text-white/80 sm:mt-3">{business.address ? [business.address, business.locality].filter(Boolean).join(", ") : business.area}</p>
          )}
          {business.hours?.map((h) => (
            <p key={h.days} className="text-white/80">{h.days}: {h.time}</p>
          ))}
          <p className="mt-3 text-white/80 max-sm:hidden">Atención presencial con cita previa. <Link href="/agendar" className="underline underline-offset-4">Agendá la tuya</Link>.</p>
        </div>
      </div>
      <div className="shell pb-6 text-sm text-white/75">
        <ul className="flex flex-wrap gap-x-6 border-t border-forest-line pt-4">
          <li><Link href="/privacidad" className={link}>Privacidad</Link></li>
          <li><Link href="/terminos" className={link}>Términos</Link></li>
          <li><Link href="/creditos" className={link}>Créditos de fotos</Link></li>
        </ul>
        <p className="pr-20 pt-3">
        Luzu Store es un comercio independiente. iPhone y Apple son marcas de Apple Inc.; su mención describe los productos y no implica afiliación.
        </p>
      </div>
    </footer>
  );
}
