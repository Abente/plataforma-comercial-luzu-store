import { PanelTitle } from "@/components/panel/ui";
import { requireUser } from "@/services/session";
import { LeadForm } from "../lead-form";

export const metadata = { title: "Nuevo cliente" };
export default async function NewLeadPage() {
  await requireUser();
  return <><PanelTitle>Nuevo cliente</PanelTitle><LeadForm /></>;
}
