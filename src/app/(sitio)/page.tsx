import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { EmptyStock } from "@/components/commerce/empty-stock";
import { FaqList } from "@/components/commerce/faq-list";
import { ProductCard } from "@/components/commerce/product-card";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { JsonLd } from "@/components/ui/json-ld";
import { env } from "@/config/env";
import type { PublicProduct } from "@/domain/product";
import type { FAULTS } from "@/domain/requests";
import { placeOf } from "@/domain/content";
import { getBusiness, getFaqs, getTestimonials } from "@/repositories/content";
import { getFeaturedProducts, getPublicProducts } from "@/services/catalog";
import heroImage from "../../../public/img/hero.webp";
import tradeImage from "../../../public/img/canje.webp";

export const revalidate = 300;
export const metadata: Metadata = { alternates: { canonical: "/" } };

const TRUST = [
  ["Equipos revisados", "Ves batería, estética y reparaciones de cada usado antes de venir."],
  ["Garantía clara", "La ves en la ficha del equipo o te la confirmamos antes de comprar."],
  ["Una persona te responde", "Te asesoramos según lo que necesitás y lo que querés gastar."],
  ["Servicio técnico", "También reparamos iPhone: sabemos qué mirar en cada equipo."],
];

const PATHS = [
  {
    title: "Quiero comprar un iPhone",
    text: "Mirá los de entrega inmediata y los que traemos por encargo, o respondé siete preguntas y te mostramos cuáles te convienen.",
    href: "/equipos",
    action: "Ver equipos",
    extra: { href: "/asesor", label: "Ayudame a elegir" },
    style: "on-dark bg-luzu text-white",
    muted: "text-white/85",
  },
  {
    title: "Quiero cambiar mi iPhone",
    text: "Contanos qué modelo tenés y cómo está. Lo evaluamos y pagás la diferencia.",
    href: "/plan-canje",
    action: "Cotizar mi iPhone",
    style: "bg-glow text-forest",
    muted: "text-forest",
  },
  {
    title: "Quiero reparar mi iPhone",
    text: "Describí la falla y te decimos cómo seguir. No hace falta que sepas qué tiene.",
    href: "/servicio-tecnico",
    action: "Pedir servicio técnico",
    style: "bg-mist text-ink",
    muted: "text-soft",
  },
];

const TRADE_STEPS = [
  ["Contanos cómo está", "Modelo, batería y qué funciona. Son cinco pasos cortos."],
  ["Recibí tu cotización", "La hace una persona, con la información que mandaste."],
  ["Traelo y llevate el nuevo", "Revisamos el equipo juntos y pagás solo la diferencia."],
];

const SERVICES: { fault: (typeof FAULTS)[number]; label: string }[] = [
  { fault: "bateria", label: "Cambio de batería" },
  { fault: "pantalla", label: "Cambio de pantalla" },
  { fault: "carga", label: "Problemas de carga" },
  { fault: "otra", label: "Otra falla" },
  { fault: "no-se", label: "No sé qué tiene" },
];

export default async function HomePage() {
  const [business, featured, all, faqs, testimonials] = await Promise.all([
    getBusiness(),
    getFeaturedProducts(3),
    getPublicProducts(),
    getFaqs(),
    getTestimonials(),
  ]);
  // Primero lo que se puede llevar hoy.
  const now = (p: PublicProduct) => p.delivery === "inmediata";
  const shown = (featured.length > 0 ? featured : all.slice(0, 3)).toSorted((a, b) => Number(now(b)) - Number(now(a)));

  return (
    <>
      <JsonLd
        data={{
          // Sin dirección confirmada se declara organización, no local físico.
          "@type": business.address ? "ElectronicsStore" : "Organization",
          name: business.name,
          url: env.siteUrl,
          sameAs: [`https://www.instagram.com/${business.instagram}/`],
          ...(business.area && { areaServed: business.area }),
          ...(business.whatsapp && { telephone: `+${business.whatsapp}` }),
          ...(business.address && {
            address: { "@type": "PostalAddress", streetAddress: business.address, addressLocality: business.locality ?? undefined, addressCountry: "AR" },
          }),
        }}
      />

      <section className="on-dark relative overflow-hidden bg-forest text-white">
        <div className="shell grid items-center lg:min-h-[calc(100svh-4.5rem)] lg:max-h-[56rem] lg:grid-cols-[1.02fr_1fr] lg:pb-0">
          <div className="pt-9 sm:pt-16 lg:py-16">
            {/* En el celular corta siempre igual, también con la tipografía del sistema: la portada no salta al cargar. */}
            <h1 className="text-display max-sm:max-w-[19rem]">Tu próximo iPhone empieza acá.</h1>
            <p className="mt-6 max-w-lg text-lg text-white/85 lg:text-xl">
              Encontrá el equipo ideal para vos, entregá tu iPhone como parte de pago o consultá con nuestros especialistas.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/equipos" variant="light">Equipos disponibles</ButtonLink>
              <ButtonLink href="/plan-canje" variant="outline-light">Plan canje</ButtonLink>
            </div>
            <p className="mt-6 max-w-lg text-white/85">
              Atendemos en persona{placeOf(business) && ` en ${placeOf(business)}`}, siempre con cita previa.{" "}
              <Link href="/agendar" className="font-medium text-white underline underline-offset-4">Agendá tu visita</Link>
            </p>
          </div>
        </div>
        <div className="relative mt-8 aspect-[3/2] sm:aspect-[2/1] lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:aspect-auto lg:w-[47%]">
          <Image src={heroImage} alt="" fill preload sizes="(min-width: 1024px) 47vw, 100vw" className="object-cover object-left-top" />
        </div>
      </section>

      <section className="shell pb-[clamp(3.5rem,9vw,8.5rem)] pt-10 sm:pt-[clamp(4.5rem,9vw,8.5rem)]">
        <h2 className="max-w-3xl text-title">¿Qué necesitás hoy?</h2>
        <div className="mt-6 grid gap-3 sm:mt-10 sm:gap-4 lg:grid-cols-3">
          {PATHS.map((path) => (
            <div key={path.href} className={`relative flex flex-col rounded-panel p-5 sm:p-9 lg:min-h-[24rem] ${path.style}`}>
              <h3 className="text-heading lg:max-w-[9ch] lg:text-[2.6rem] lg:leading-[1.04] lg:tracking-tight">{path.title}</h3>
              <p className={`mt-4 max-w-md max-sm:hidden ${path.muted}`}>{path.text}</p>
              <div className="mt-auto flex flex-wrap items-center gap-x-6 sm:flex-col sm:items-start sm:gap-1 sm:pt-8">
                {/* El enlace cubre la tarjeta: en el celular se toca en cualquier parte. */}
                <Link href={path.href} className="group inline-flex min-h-11 items-center gap-2 text-lg font-semibold after:absolute after:inset-0 after:rounded-panel">
                  {path.action}
                  <ArrowRight aria-hidden className="size-5 transition-transform group-hover:translate-x-1" />
                </Link>
                {path.extra && (
                  <Link href={path.extra.href} className="relative z-10 inline-flex min-h-11 items-center underline underline-offset-4">{path.extra.label}</Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="shell pb-[clamp(3.5rem,9vw,8.5rem)]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-1 sm:mb-10">
          <h2 className="text-title">Equipos destacados</h2>
          {shown.length > 0 && <ButtonLink href="/equipos" variant="ghost" className="max-sm:-ml-4">Ver todos los equipos</ButtonLink>}
        </div>
        {shown.length > 0 ? (
          // En el celular es una fila que se desliza y deja asomar el siguiente equipo.
          <ul className="flex snap-x gap-4 max-sm:-mx-5 max-sm:scroll-px-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:pb-3 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-14 lg:grid-cols-3">
            {shown.map((p) => (
              <li key={p.id} className="snap-start max-sm:w-[62%] max-sm:shrink-0"><ProductCard product={p} business={business} origin="inicio" /></li>
            ))}
          </ul>
        ) : (
          <EmptyStock business={business} />
        )}
      </section>

      <section aria-label="Por qué comprar en Luzu" className="border-y border-line">
        <dl className="shell grid gap-x-6 gap-y-6 py-9 max-sm:grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 lg:py-14">
          {TRUST.map(([term, text]) => (
            <div key={term}>
              <dt className="font-semibold leading-snug">{term}</dt>
              <dd className="mt-1.5 text-base text-soft">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="bg-tint">
        <div className="shell section grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <Image src={tradeImage} alt="" sizes="(min-width: 1024px) 38rem, 92vw" className="w-full rounded-panel max-lg:hidden" />
          <div>
            <h2 className="text-title">Tu iPhone actual vale plata.</h2>
            <p className="mt-5 max-w-lg text-lg">Entregalo como parte de pago y aboná solo la diferencia.</p>
            <ol className="mt-7 grid gap-4 sm:mt-9 sm:gap-6">
              {TRADE_STEPS.map(([title, text], i) => (
                <li key={title} className="grid grid-cols-[2.25rem_1fr]">
                  <span aria-hidden className="text-heading font-medium leading-tight text-leaf">{i + 1}</span>
                  <div>
                    <h3 className="text-lg font-semibold">{title}</h3>
                    <p className="text-soft">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <ButtonLink href="/plan-canje" className="mt-10 flex-col gap-0! py-2.5 leading-tight">
              Plan canje
              <span className="text-sm font-normal text-white/85">Cotizar mi iPhone</span>
            </ButtonLink>
          </div>
        </div>
      </section>

      <section>
        <div className="shell section grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 className="text-title">Servicio técnico para tu iPhone</h2>
            <p className="mt-5 max-w-lg text-lg text-soft">Elegí lo que más se parece a tu problema. El presupuesto lo confirmamos después de revisar el equipo.</p>
          </div>
          <ul className="flex flex-wrap content-start gap-2 sm:gap-3">
            {SERVICES.map((s) => (
              <li key={s.fault}>
                <Link href={`/servicio-tecnico?falla=${s.fault}`} className={buttonClass("secondary", "px-5!")}>{s.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {testimonials.length > 0 && (
        <section className="bg-mist">
          <div className="shell section">
            <h2 className="text-title">Lo que cuentan nuestros clientes</h2>
            <div className="mt-10 grid gap-8 lg:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.id}>
                  <blockquote className="text-lg">{t.quote}</blockquote>
                  <figcaption className="mt-4 text-soft">
                    <a href={t.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{t.author}</a>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="border-t border-line">
        <div className="shell section grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <div>
            <h2 className="text-title">Preguntas frecuentes</h2>
            <ButtonLink href="/preguntas-frecuentes" variant="ghost" className="-ml-4 mt-4">Ver todas</ButtonLink>
          </div>
          <FaqList faqs={["como-comprar", "medios-de-pago", "plan-canje", "garantia", "bateria", "atencion-presencial"].flatMap((id) => faqs.find((f) => f.id === id) ?? [])} />
        </div>
      </section>
    </>
  );
}
