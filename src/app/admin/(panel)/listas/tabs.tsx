import Link from "next/link";

const TABS = [["/admin/listas", "Importar"], ["/admin/listas/ofertas", "Ofertas"], ["/admin/listas/criterio", "Mi criterio"], ["/admin/listas/resultados", "Resultados"], ["/admin/listas/ajustes", "Proveedores y precios"]] as const;
export const SupplyTabs = ({ current }: { current: (typeof TABS)[number][0] }) => (
  <nav aria-label="Listas" className="mb-7 flex flex-wrap gap-2">
    {TABS.map(([href, label]) => <Link key={href} href={href} aria-current={href === current ? "page" : undefined} className="flex min-h-11 items-center rounded-full border border-field px-4 aria-[current=page]:border-luzu aria-[current=page]:bg-luzu aria-[current=page]:text-white">{label}</Link>)}
  </nav>
);
