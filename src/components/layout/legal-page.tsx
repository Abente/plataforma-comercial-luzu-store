import { PageIntro } from "./page-intro";

export function LegalPage({ title, sections }: { title: string; sections: [string, string][] }) {
  return (
    <>
      <PageIntro title={title}>
        <p role="note" className="rounded-control border border-luzu bg-tint p-4 text-base text-ink">
          <strong>Borrador pendiente de revisión legal.</strong> Este texto no es definitivo.
        </p>
      </PageIntro>
      <div className="shell grid gap-9 pb-28">
        {sections.map(([heading, text]) => (
          <section key={heading} className="max-w-2xl">
            <h2 className="text-heading">{heading}</h2>
            <p className="mt-2 text-soft">{text}</p>
          </section>
        ))}
      </div>
    </>
  );
}
