import "server-only";
import { asStaff, type Tx } from "@/repositories/db";
import { requireUser, type StaffUser } from "./session";

/** Lectura del panel: exige sesión en cada página, no solo en el marco que las envuelve. */
export async function panel<T>(run: (tx: Tx, user: StaffUser) => Promise<T>, role?: "admin"): Promise<T> {
  const user = await requireUser(role);
  return asStaff(user, (tx) => run(tx, user));
}
