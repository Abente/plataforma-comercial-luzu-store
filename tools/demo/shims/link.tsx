import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { hashFor, navigate } from "./navigation";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; scroll?: boolean };

export default function Link({ href, scroll, onClick, ...props }: Props) {
  const go = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    navigate(href, scroll);
  };
  return <a {...props} href={hashFor(href)} onClick={go} />;
}
