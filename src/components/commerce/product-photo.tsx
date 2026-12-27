import Image from "next/image";
import type { PublicProduct } from "@/domain/product";

interface Props {
  photo: PublicProduct["photos"][number] | undefined;
  sizes: string;
  preload?: boolean;
  /** Esquinas más chicas en el celular, donde va de a dos o tres por fila. */
  compact?: boolean;
}

export function ProductPhoto({ photo, sizes, preload, compact }: Props) {
  return (
    <div className={`relative aspect-square overflow-hidden rounded-panel bg-mist ${compact ? "max-sm:rounded-control" : ""}`}>
      {photo ? (
        <Image
          src={photo.src} alt={photo.alt} fill sizes={sizes} preload={preload}
          className="object-cover"
        />
      ) : (
        <p className="grid h-full place-items-center p-3 text-center sm:p-6 text-soft">Pedinos fotos de este equipo</p>
      )}
    </div>
  );
}
