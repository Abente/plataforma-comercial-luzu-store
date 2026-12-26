import "server-only";
import postgres, { type TransactionSql } from "postgres";
import { env } from "@/config/env";

export type Tx = TransactionSql;

const connect = () =>
  postgres(env.databaseUrl!, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    // Compatible con poolers en modo transacción, como el de Supabase.
    prepare: false,
    onnotice: () => {},
    types: {
      numeric: { to: 1700, from: [1700], serialize: String, parse: Number },
      bigint: { to: 20, from: [20], serialize: String, parse: Number },
      // Las fechas sin hora viajan como "AAAA-MM-DD": un Date las correría de día según el huso.
      date: { to: 1082, from: [1082], serialize: String, parse: (v: string) => v },
    },
  });

// En desarrollo cada recarga reevalúa el módulo: sin esto se acumulan conexiones.
const store = globalThis as unknown as { luzuDb?: ReturnType<typeof connect> };
const db = () => (store.luzuDb ??= connect());

/** Toda consulta corre con un rol de permisos mínimos; la conexión nunca se usa con los suyos. */
async function as<T>(role: "luzu_publico" | "luzu_equipo" | "luzu_acceso", userId: string, run: (tx: Tx) => Promise<T>): Promise<T> {
  return (await db().begin(async (tx) => {
    await tx.unsafe(`set local role ${role}`);
    await tx`select set_config('luzu.user_id', ${userId}, true)`;
    return run(tx);
  })) as T;
}

export const asPublic = <T>(run: (tx: Tx) => Promise<T>) => as("luzu_publico", "", run);
export const asAccess = <T>(run: (tx: Tx) => Promise<T>) => as("luzu_acceso", "", run);
export const asStaff = <T>(user: { id: string }, run: (tx: Tx) => Promise<T>) => as("luzu_equipo", user.id, run);

export const dbErrorCode = (error: unknown): string | undefined =>
  error instanceof Error && "code" in error ? String(error.code) : undefined;
