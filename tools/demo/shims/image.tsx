import type { StaticImageData } from "next/dist/shared/lib/image-external";
import type { ImgHTMLAttributes } from "react";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string | StaticImageData; fill?: boolean; preload?: boolean;
};

export default function Image({ src, alt, fill, preload, style, ...props }: Props) {
  const file = typeof src === "string" ? { src } : { src: src.src, width: src.width, height: src.height };
  return (
    // La demo no tiene servidor que optimice: las imágenes ya van en WebP.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...props}
      {...file}
      src={file.src.replace(/^\//, "")}
      alt={alt ?? ""}
      loading={preload ? "eager" : "lazy"}
      style={fill ? { position: "absolute", inset: 0, width: "100%", height: "100%", ...style } : style}
    />
  );
}
