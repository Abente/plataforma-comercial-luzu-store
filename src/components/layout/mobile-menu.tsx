"use client";

import { Menu, X } from "lucide-react";
import { useRef } from "react";
import { NAV } from "./nav";
import { NavLink } from "./nav-link";

const LINKS = [...NAV, { href: "/asesor", label: "Encontrá tu iPhone" }, { href: "/preguntas-frecuentes", label: "Preguntas frecuentes" }];

/** <dialog> nativo: foco atrapado, Escape y fondo inerte sin dependencias. */
export function MobileMenu() {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <button
        type="button"
        aria-label="Abrir menú"
        aria-haspopup="dialog"
        className="grid size-11 place-items-center rounded-full lg:hidden"
        onClick={() => dialog.current?.showModal()}
      >
        <Menu aria-hidden />
      </button>
      <dialog
        ref={dialog}
        aria-label="Menú"
        className="on-dark m-0 h-dvh max-h-none w-full max-w-none bg-forest text-white"
      >
        <div className="shell flex h-16 items-center justify-end">
          <button type="button" aria-label="Cerrar menú" className="grid size-11 place-items-center rounded-full" onClick={close}>
            <X aria-hidden />
          </button>
        </div>
        <nav aria-label="Menú móvil" className="shell pt-4">
          <ul>
            {LINKS.map((item) => (
              <li key={item.href} className="border-b border-forest-line">
                <NavLink {...item} onClick={close} className="block py-4 text-[1.6rem] font-medium tracking-tight aria-[current=page]:text-glow" />
              </li>
            ))}
          </ul>
        </nav>
      </dialog>
    </>
  );
}
