/** Lucide no incluye marcas. Trazos propios, solo para identificar el canal de contacto. */
type Props = { className?: string };

export const WhatsappIcon = ({ className = "size-5" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3.5 20.5l1.3-4.4A8.5 8.5 0 1 1 8 19.3z" />
    <path d="M9 8.2c-.9 1-.5 3 1.3 4.9s4 2.5 5 1.5l.3-1-1.9-1.1-1 .8c-1-.4-1.9-1.3-2.3-2.3l.8-1L10 8z" fill="currentColor" stroke="none" />
  </svg>
);

export const InstagramIcon = ({ className = "size-5" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="16.8" cy="7.2" r="1.1" fill="currentColor" stroke="none" />
  </svg>
);
