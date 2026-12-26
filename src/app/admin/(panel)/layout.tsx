import Link from "next/link";
import { PanelNav } from "@/components/panel/nav";
import { requireUser } from "@/services/session";
import { signOut } from "../actions";

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  return (
    <>
      <header className="sticky top-0 z-30 bg-forest text-white">
        <div className="shell flex h-14 items-center justify-between gap-4">
          <Link href="/admin" className="font-semibold">Luzu Store <span className="font-normal text-white/75">Panel</span></Link>
          <form action={signOut} className="flex items-center gap-4 text-sm">
            <span className="max-sm:sr-only">{user.display_name}</span>
            <button className="min-h-11 underline underline-offset-4">Salir</button>
          </form>
        </div>
        <PanelNav admin={user.role === "admin"} />
      </header>
      <main className="shell py-8 pb-24">{children}</main>
    </>
  );
}
