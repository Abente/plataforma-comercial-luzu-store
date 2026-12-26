"use client";

import type { ComponentProps } from "react";
import { ButtonLink } from "@/components/ui/button";
import type { Selection } from "@/domain/product";
import { selectedProduct } from "./visit";

/** Lleva a otra página con el equipo ya elegido. */
export function SelectLink({ select, ...props }: ComponentProps<typeof ButtonLink> & { select: Selection }) {
  return <ButtonLink {...props} onClick={() => selectedProduct.set(select)} />;
}
