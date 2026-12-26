import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ZodType } from "zod";
import { asStaff, dbErrorCode, type Tx } from "@/repositories/db";
import { requireUser, type StaffUser } from "./session";

export type ActionState = { ok: boolean; message: string };

const MESSAGE: Record<string, string> = {
  "42501": "Tu usuario no tiene permiso para hacer esto.",
  "23505": "Ya existe un registro con esos datos.",
  "23503": "No se puede: hay otros registros que dependen de este.",
  "23P01": "Se superpone con otro turno pendiente o confirmado.",
  "23514": "Hay un dato que no cumple las reglas. Revisá que no falte nada.",
  "22003": "Hay un importe demasiado grande.",
};

/** Sesión, validación, permisos de la base, errores claros y refresco del sitio: igual para todas las acciones. */
export async function staffAction<T>(
  schema: ZodType<T>,
  input: FormData,
  run: (tx: Tx, data: T, user: StaffUser) => Promise<{ message?: string; to?: string } | void>,
  role?: "admin",
): Promise<ActionState> {
  const user = await requireUser(role);
  const parsed = schema.safeParse(Object.fromEntries(input));
  if (!parsed.success) return { ok: false, message: parsed.error.issues.map((i) => i.message).join(" ") };
  let result: { message?: string; to?: string } | void;
  try {
    result = await asStaff(user, (tx) => run(tx, parsed.data, user));
  } catch (error) {
    const code = dbErrorCode(error);
    // P0001: reglas del negocio escritas para que las lea una persona.
    if (code === "P0001" && error instanceof Error) return { ok: false, message: `${error.message.charAt(0).toUpperCase()}${error.message.slice(1)}.` };
    const known = code && MESSAGE[code];
    if (!known) console.error(`[panel] acción fallida (${code ?? (error instanceof Error ? error.name : "sin código")})`);
    return { ok: false, message: known || "No se pudo guardar. Probá de nuevo." };
  }
  // Precio, estado y datos del negocio se ven en casi todo el sitio.
  revalidatePath("/", "layout");
  if (result?.to) redirect(result.to);
  return { ok: true, message: result?.message ?? "Guardado." };
}
