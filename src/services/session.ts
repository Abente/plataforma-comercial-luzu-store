import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { env } from "@/config/env";
import type { ROLE_LABEL, KeyOf } from "@/domain/operations";
import { asAccess } from "@/repositories/db";
import { clientHash } from "./client-origin";
import { verifyPassword } from "./password";

const COOKIE = "luzu_sesion";
const HOURS = 12;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export interface StaffUser { id: string; display_name: string; role: KeyOf<typeof ROLE_LABEL> }

export const currentUser = cache(async (): Promise<StaffUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !env.hasDatabase) return null;
  const [user] = await asAccess((tx) => tx<StaffUser[]>`select * from private.session_user(${digest(token)})`);
  return user ?? null;
});

/** Toda página y acción del panel empieza acá. Sin base conectada el panel no existe. */
export async function requireUser(role?: "admin"): Promise<StaffUser> {
  if (!env.hasDatabase) notFound();
  const user = await currentUser();
  if (!user) redirect("/admin/ingresar");
  if (role && user.role !== role) notFound();
  return user;
}

export type LoginResult = "ok" | "invalido" | "bloqueado" | "limite";

export async function login(email: string, password: string): Promise<LoginResult> {
  const hash = await clientHash();
  try {
    await asAccess((tx) => tx`select private.throttle('ingreso', ${hash}, 20)`);
  } catch {
    return "limite";
  }
  const [account] = await asAccess((tx) => tx`select * from private.login_lookup(${email})`);
  const valid = await verifyPassword(password, account?.password_hash as string | undefined);
  if (account?.locked) return "bloqueado";
  if (!valid || !account) {
    if (account) await asAccess((tx) => tx`select private.login_failed(${account.user_id})`);
    return "invalido";
  }
  const token = randomBytes(32).toString("base64url");
  await asAccess((tx) => tx`select private.session_start(${account.user_id}, ${digest(token)})`);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: HOURS * 3600,
  });
  return "ok";
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await asAccess((tx) => tx`select private.session_end(${digest(token)})`);
  jar.delete(COOKIE);
}
