import { SiteShell } from "@/components/layout/site-shell";
import NotFound from "./(sitio)/not-found";

/** Direcciones que no existen: se responden con el encabezado y el pie del sitio. */
export default function UnmatchedRoute() {
  return <SiteShell><NotFound /></SiteShell>;
}
