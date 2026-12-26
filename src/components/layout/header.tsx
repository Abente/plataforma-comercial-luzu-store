import Link from "next/link";
import { ContactLink } from "@/components/commerce/contact-link";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { getBusiness } from "@/repositories/content";
import { buildContact } from "@/services/contact";
import { generalMessage } from "@/services/messages";
import { MobileMenu } from "./mobile-menu";
import { NavLink } from "./nav-link";
import { NAV } from "./nav";

export async function Header() {
  const contact = buildContact(await getBusiness(), generalMessage("encabezado"));
  const label = contact.channel === "whatsapp" ? "WhatsApp" : "Escribinos";
  return (
    <header className="on-dark sticky top-0 z-40 bg-forest text-white">
      <div className="shell flex h-16 items-center justify-between gap-6 lg:h-[4.5rem]">
        <Link href="/" aria-label="Luzu Store, inicio">
          <Logo />
        </Link>
        <nav aria-label="Principal" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <NavLink {...item} className="rounded-full px-3 py-2.5 text-base xl:px-4 text-white/85 transition-colors hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:text-white" />
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          {/* En el celular el contacto ya está en el botón flotante: acá va el turno. */}
          <ButtonLink href="/agendar" variant="light" className="min-h-11! px-4! py-2! lg:hidden">Agendar</ButtonLink>
          <ContactLink contact={contact} className={buttonClass("light", "min-h-11! px-4! py-2! max-lg:hidden")}>
            {label}
          </ContactLink>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
