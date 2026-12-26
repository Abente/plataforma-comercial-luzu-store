/** Navegación de la demo: una sola página, con la ruta en el hash (#equipos--slug). */
import { useSyncExternalStore } from "react";

const queries = new Map<string, string>();
const listeners = new Set<() => void>();
let snapshot = "";

const toHash = (path: string) => (path === "/" ? "inicio" : path.slice(1).replaceAll("/", "--"));
const toPath = (hash: string) => (hash === "" || hash === "inicio" ? "/" : `/${hash.replaceAll("--", "/")}`);

function refresh() {
  const path = toPath(location.hash.slice(1));
  snapshot = `${path}?${queries.get(path) ?? ""}`;
  for (const notify of listeners) notify();
}
refresh();
addEventListener("hashchange", () => {
  // "Saltar al contenido" también usa el hash: no es una ruta.
  if (location.hash !== "#contenido") refresh();
});

export function navigate(href: string, scroll = true) {
  const [path = "/", query = ""] = href.split("?");
  queries.set(path, query);
  const hash = `#${toHash(path)}`;
  if (location.hash === hash) refresh();
  else location.hash = hash;
  if (scroll) scrollTo(0, 0);
}

export const hashFor = (href: string) => `#${toHash(href.split("?")[0] ?? "/")}`;

export const useLocation = () =>
  useSyncExternalStore((notify) => {
    listeners.add(notify);
    return () => listeners.delete(notify);
  }, () => snapshot);

export const usePathname = () => useLocation().split("?")[0] ?? "/";
const router = { replace: (href: string, options?: { scroll?: boolean }) => navigate(href, options?.scroll) };
export const useRouter = () => router;
export function notFound(): never {
  throw new Error("NOT_FOUND");
}
