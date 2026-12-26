import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Panel", template: "%s | Panel Luzu" }, robots: { index: false, follow: false } };
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
