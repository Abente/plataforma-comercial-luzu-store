import { Plus } from "lucide-react";
import type { Faq } from "@/domain/content";

export function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="border-t border-line">
      {faqs.map((faq) => (
        <details key={faq.id} id={faq.id} className="group border-b border-line">
          <summary className="flex list-none items-center justify-between gap-6 py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
            {faq.question}
            <Plus aria-hidden className="size-5 shrink-0 text-leaf transition-transform duration-300 group-open:rotate-45" />
          </summary>
          <p className="max-w-2xl pb-6 pr-10 text-soft">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}
