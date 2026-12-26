import Link from "next/link";
import type { ComponentProps } from "react";

const BASE =
  "inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full px-6 py-3 text-base font-medium transition-colors duration-200 disabled:cursor-wait disabled:opacity-60";

const VARIANTS = {
  primary: "bg-luzu text-white hover:bg-leaf",
  secondary: "border border-field text-ink hover:border-luzu hover:bg-tint",
  light: "bg-white text-forest hover:bg-glow",
  "outline-light": "border border-white/45 text-white hover:border-white hover:bg-white/10",
  ghost: "px-4! text-luzu hover:bg-tint",
} as const;
export type ButtonVariant = keyof typeof VARIANTS;

export const buttonClass = (variant: ButtonVariant = "primary", extra = "") => `${BASE} ${VARIANTS[variant]} ${extra}`;

export function ButtonLink({
  variant,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link {...props} className={buttonClass(variant, className)} />;
}

export function Button({
  variant,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return <button {...props} type={type} className={buttonClass(variant, className)} />;
}
