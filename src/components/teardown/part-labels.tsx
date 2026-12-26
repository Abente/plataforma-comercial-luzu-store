import { LABELS } from "./labels";

/** Nombres de las piezas sobre el cuadro final. Posiciones en % de la escena: acompañan cualquier tamaño. */
export function PartLabels({ visible }: { visible: boolean }) {
  const shown = `transition-opacity duration-500 ${visible ? "" : "desarme:opacity-0"}`;
  return (
    <>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className={`absolute inset-0 size-full text-leaf ${shown}`}>
        {LABELS.map(({ id, wide, tall }) => (
          <g key={id} fill="none" stroke="currentColor" strokeWidth="1.25">
            <polyline className="max-lg:hidden" points={wide.line} vectorEffect="non-scaling-stroke" />
            {tall.line && <polyline className="lg:hidden" points={tall.line} vectorEffect="non-scaling-stroke" />}
          </g>
        ))}
      </svg>
      <ul aria-label="Piezas del equipo" className={`text-[0.8125rem] font-medium leading-tight sm:text-[0.9375rem] ${shown}`}>
        {LABELS.map(({ id, name, short, wide, tall }) => (
          <li
            key={id}
            data-label={id}
            style={{ "--wx": `${wide.x}%`, "--wy": `${wide.y}%`, "--tx": `${tall.x}%`, "--ty": `${tall.y}%` } as React.CSSProperties}
            className={`absolute left-[var(--tx)] top-[var(--ty)] whitespace-nowrap lg:left-[var(--wx)] lg:top-[var(--wy)] lg:-translate-x-1/2 ${tall.right ? "-translate-y-1/2" : "-translate-x-1/2"} ${wide.above ? "lg:-translate-y-full" : "lg:translate-y-0"}`}
          >
            {short ? <><span className="max-lg:hidden">{name}</span><span className="lg:hidden">{short}</span></> : name}
          </li>
        ))}
      </ul>
    </>
  );
}
