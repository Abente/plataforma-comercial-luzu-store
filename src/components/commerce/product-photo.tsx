import Image from "next/image";
import type { PublicProduct } from "@/domain/product";

interface Props {
  photo: PublicProduct["photos"][number] | undefined;
  sizes: string;
  preload?: boolean;
}

export function ProductPhoto({ photo, sizes, preload }: Props) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-panel bg-mist">
      {photo ? (
        <Image
          src={photo.src} alt={photo.alt} fill sizes={sizes} preload={preload}
          className="object-cover"
        />
      ) : (
        <p className="grid h-full place-items-center p-6 text-center text-soft">Pedinos fotos de este equipo</p>
      )}
    </div>
  );
}
