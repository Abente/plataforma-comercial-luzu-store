"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, label, className, onClick }: { href: string; label: string; className: string; onClick?: () => void }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link href={href} className={className} aria-current={active ? "page" : undefined} onClick={onClick}>
      {label}
    </Link>
  );
}
