import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const sign = (secret: string, body: string) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
/** Compara en tiempo constante, sin revelar siquiera el largo esperado. */
export const sameSecret = (a: string, b: string) => {
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(a), digest(b));
};
