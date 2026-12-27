import type { ReactNode } from "react";

/** El dato que más pesa al comprar usado: se ve antes de leer. */
export function Battery({ pct, label = "Batería " }: { pct: number; label?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="flex items-center gap-px">
        <span className="h-3.5 w-7 rounded-[4px] border border-current p-[2px]">
          <span className="block h-full rounded-[2px] bg-leaf" style={{ width: `${pct}%` }} />
        </span>
        <span className="h-1.5 w-0.5 rounded-r-sm bg-current" />
      </span>
      <span className="tabular-nums">{label}{pct}%</span>
    </span>
  );
}
