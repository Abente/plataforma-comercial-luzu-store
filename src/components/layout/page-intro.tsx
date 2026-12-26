import type { ReactNode } from "react";

export function PageIntro({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="shell pb-10 pt-14 lg:pb-14 lg:pt-20">
      <h1 className="max-w-4xl text-title">{title}</h1>
      {children && <div className="mt-5 max-w-2xl text-lg text-soft">{children}</div>}
    </div>
  );
}
