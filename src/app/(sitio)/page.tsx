import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { EmptyStock } from "@/components/commerce/empty-stock";
import { FaqList } from "@/components/commerce/faq-list";
import { ProductCard } from "@/components/commerce/product-card";
import { ButtonLink } from "@/components/ui/button";
import { JsonLd } from "@/components/ui/json-ld";
import { env } from "@/config/env";
import { FAULT_LABEL, type FAULTS } from "@/domain/requests";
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
    extra: { href: "/asesor", label: "Encontrar mi iPhone ideal" },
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

const SERVICES: { fault: (typeof FAULTS)[number]; label?: string; text: string }[] = [
  { fault: "bateria", label: "Cambio de batería", text: "Se descarga rápido o se apaga sola." },
  { fault: "pantalla", label: "Cambio de pantalla", text: "Vidrio roto, manchas o táctil que no responde." },
  { fault: "carga", label: "Problemas de carga", text: "No carga, carga lento o hay que mover el cable." },
  { fault: "no-se", label: "Diagnóstico", text: "Algo anda mal y no sabés qué es." },
  { fault: "otra", label: "Otras reparaciones", text: "Cámara, audio, botones y más." },
];

export default async function HomePage() {
  const [business, featured, all, faqs, testimonials] = await Promise.all([
    getBusiness(),
    getFeaturedProducts(3),
    getPublicProducts(),
    getFaqs(),
    getTestimonials(),
  ]);
  const shown = featured.length > 0 ? featured : all.slice(0, 3);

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
          <div className="pt-12 sm:pt-16 lg:py-16">
            {/* En el celular corta siempre igual, también con la tipografía del sistema: la portada no salta al cargar. */}
            <h1 className="text-display max-sm:max-w-[19rem]">Tu próximo iPhone empieza acá.</h1>
            <p className="mt-6 max-w-lg text-lg text-white/85 lg:text-xl">
              Encontrá el equipo ideal para vos, entregá tu iPhone como parte de pago o consultá con nuestros especialistas.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/equipos" variant="light">Ver equipos disponibles</ButtonLink>
              <ButtonLink href="/plan-canje" variant="outline-light">Cotizar mi iPhone</ButtonLink>
            </div>
            <p className="mt-6 max-w-lg text-white/85">
              Atendemos en persona{business.area ? ` en ${business.area}` : ""}, siempre con cita previa.{" "}
              <Link href="/agendar" className="font-medium text-white underline underline-offset-4">Agendá tu visita</Link>
            </p>
          </div>
        </div>
        <div className="relative mt-10 aspect-[5/4] sm:aspect-[2/1] lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:aspect-auto lg:w-[47%]">
          <Image src={heroImage} alt="" fill preload sizes="(min-width: 1024px) 47vw, 100vw" className="object-cover object-left-top" />
        </div>
      </section>

      <section className="shell section">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-title">Equipos destacados</h2>
          {shown.length > 0 && <ButtonLink href="/equipos" variant="ghost">Ver todos los equipos</ButtonLink>}
        </div>
        {shown.length > 0 ? (
          <div className="grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((p) => <ProductCard key={p.id} product={p} business={business} origin="inicio" />)}
          </div>
        ) : (
          <EmptyStock business={business} />
        )}
      </section>

      <section className="shell pb-[clamp(4.5rem,9vw,8.5rem)]">
        <h2 className="max-w-3xl text-title">¿Qué necesitás hoy?</h2>
        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          {PATHS.map((path) => (
            <div key={path.href} className={`flex flex-col rounded-panel p-7 sm:p-9 lg:min-h-[26rem] ${path.style}`}>
              <h3 className="max-w-[9ch] text-[2.1rem] leading-[1.04] tracking-tight lg:text-[2.6rem]">{path.title}</h3>
              <p className={`mt-4 max-w-md ${path.muted}`}>{path.text}</p>
              <div className="mt-auto flex flex-col items-start gap-1 pt-8">
                <Link href={path.href} className="group inline-flex min-h-11 items-center gap-2 text-lg font-semibold">
                  {path.action}
                  <ArrowRight aria-hidden className="size-5 transition-transform group-hover:translate-x-1" />
                </Link>
                {path.extra && (
                  <Link href={path.extra.href} className="inline-flex min-h-11 items-center underline underline-offset-4">{path.extra.label}</Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Por qué comprar en Luzu" className="border-y border-line">
        <dl className="shell grid gap-x-8 gap-y-7 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:py-14">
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
          <Image src={tradeImage} alt="" sizes="(min-width: 1024px) 38rem, 92vw" className="w-full rounded-panel" />
          <div>
            <h2 className="text-title">Tu iPhone actual vale plata.</h2>
            <p className="mt-5 max-w-lg text-lg">Entregalo como parte de pago y aboná solo la diferencia.</p>
            <ol className="mt-9 grid gap-6">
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
            <ButtonLink href="/plan-canje" className="mt-10">Cotizar mi iPhone</ButtonLink>
          </div>
        </div>
      </section>

      <section>
        <div className="shell section grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 className="text-title">Servicio técnico para tu iPhone</h2>
            <p className="mt-5 max-w-lg text-lg text-soft">Elegí lo que más se parece a tu problema. El presupuesto lo confirmamos después de revisar el equipo.</p>
          </div>
          <ul className="border-t border-line">
            {SERVICES.map((s) => (
              <li key={s.fault} className="border-b border-line">
                <Link href={`/servicio-tecnico?falla=${s.fault}`} className="group flex items-center justify-between gap-4 py-4">
                  <span>
                    <span className="block text-lg font-semibold group-hover:text-leaf">{s.label ?? FAULT_LABEL[s.fault]}</span>
                    <span className="text-soft">{s.text}</span>
                  </span>
                  <ArrowRight aria-hidden className="size-5 shrink-0 text-leaf transition-transform group-hover:translate-x-1" />
                </Link>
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
