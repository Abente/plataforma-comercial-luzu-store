"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const ITEMS: [string, string, boolean?][] = [
  ["/admin", "Hoy"], ["/admin/clientes", "Clientes"], ["/admin/inventario", "Inventario"], ["/admin/listas", "Listas", true], ["/admin/encargos", "Encargos"], ["/admin/ventas", "Ventas"], ["/admin/turnos", "Turnos"],
  ["/admin/reparaciones", "Reparaciones"], ["/admin/gastos", "Gastos", true], ["/admin/configuracion", "Configuración", true],
];

export function PanelNav({ admin }: { admin: boolean }) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // En el celular la barra se desliza: la sección actual tiene que quedar a la vista.
  useEffect(() => {
    const active = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (active) nav.current!.scrollLeft = active.offsetLeft - 60;
  }, [path]);
  return (
    <nav ref={nav} aria-label="Panel" className="relative overflow-x-auto">
      <ul className="shell flex gap-1 pb-2">
        {ITEMS.filter(([, , adminOnly]) => admin || !adminOnly).map(([href, label]) => {
          const active = href === "/admin" ? path === href : path.startsWith(href);
          return <li key={href}><Link href={href} aria-current={active ? "page" : undefined} className="flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-white/80 hover:bg-white/10 aria-[current=page]:bg-white aria-[current=page]:font-medium aria-[current=page]:text-forest">{label}</Link></li>;
        })}
      </ul>
    </nav>
  );
}
