"use client";

import { useEffect } from "react";
import { track } from "./visit";

/** Cuenta la visita a la ficha, sin datos personales. */
export function ViewItem({ sku }: { sku: string }) {
  useEffect(() => track("view_item", { origin: "ficha", sku }), [sku]);
  return null;
}
