import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/panel/action-form";
import { Field } from "@/components/panel/ui";
import { env } from "@/config/env";
import { currentUser } from "@/services/session";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage() {
  if (!env.hasDatabase) notFound();
  if (await currentUser()) redirect("/admin");
  return (
    <main className="grid min-h-dvh place-items-center bg-mist p-5">
      <div className="w-full max-w-md rounded-panel bg-white p-7 sm:p-10">
        <h1 className="mb-6 text-heading font-semibold">Panel de Luzu Store</h1>
        <ActionForm action={signIn} submit="Ingresar">
          <Field label="Correo" name="email" type="email" autoComplete="username" required />
          <Field label="Contraseña" name="password" type="password" autoComplete="current-password" required />
        </ActionForm>
      </div>
    </main>
  );
}
