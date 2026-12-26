"use client";

import { addPhoto } from "@/app/admin/actions";
import { ActionForm } from "./action-form";
import { Field } from "./ui";

/** Las fotos de un celular pesan varios MB: se achican acá para que suban rápido. El servidor las vuelve a validar. */
async function shrink(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.86));
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export function PhotoForm({ productId, title }: { productId: string; title: string }) {
  return (
    <ActionForm
      reset
      submit="Subir foto"
      variant="secondary"
      className="grid gap-4 sm:grid-cols-2"
      action={async (data) => {
        const file = data.get("photo");
        if (file instanceof File && file.size > 0) data.set("photo", await shrink(file));
        return addPhoto(data);
      }}
    >
      <input type="hidden" name="product_id" value={productId} />
      <Field label="Foto de esta unidad" type="file" name="photo" accept="image/*" required hint="Que no se vean números de serie, datos ni caras." />
      <Field label="Qué se ve" name="alt" required maxLength={160} defaultValue={`${title}, `} hint="Por ejemplo: vista trasera, detalle en el marco." />
    </ActionForm>
  );
}
