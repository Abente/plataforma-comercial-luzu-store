import { PanelTitle } from "@/components/panel/ui";
import { requireUser } from "@/services/session";
import { ProductForm } from "../product-form";

export const metadata = { title: "Nuevo equipo" };
export default async function NewProductPage() {
  await requireUser("admin");
  return <><PanelTitle>Nuevo equipo</PanelTitle><p className="mb-6 max-w-2xl text-soft">Entra «En revisión». Para que se vea en la web tiene que estar publicado y disponible.</p><ProductForm /></>;
}
