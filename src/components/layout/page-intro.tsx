import type { ReactNode } from "react";

export function PageIntro({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="shell pb-6 pt-9 sm:pb-10 sm:pt-14 lg:pb-14 lg:pt-20">
      <h1 className="max-w-4xl text-title">{title}</h1>
      {children && <div className="mt-3 max-w-2xl sm:mt-5 text-lg text-soft">{children}</div>}
    </div>
  );
}
