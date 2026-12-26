import { env } from "@/config/env";
import { asPublic, asStaff } from "@/repositories/db";
import { currentUser } from "@/services/session";

/** Fotos de las unidades. El público solo recibe las de equipos publicados; el equipo de Luzu, todas. */
export async function GET(_: Request, { params }: RouteContext<"/fotos/[archivo]">) {
  const id = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.webp$/.exec((await params).archivo)?.[1];
  if (!id || !env.hasDatabase) return new Response(null, { status: 404 });
  const find = (tx: Parameters<Parameters<typeof asPublic>[0]>[0]) => tx<{ data: Uint8Array }[]>`select data from public.product_photos where id = ${id}`;
  let [photo] = await asPublic(find);
  const visible = photo !== undefined;
  if (!photo) {
    const user = await currentUser();
    if (user) [photo] = await asStaff(user, find);
  }
  if (!photo) return new Response(null, { status: 404 });
  return new Response(Buffer.from(photo.data), {
    headers: { "Content-Type": "image/webp", "Cache-Control": visible ? "public, max-age=3600, s-maxage=3600" : "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
