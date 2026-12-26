/** Nombre en texto, NO es un logo. Existe un logo oficial: reemplazar apenas se reciba el archivo. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`text-[1.6rem] font-semibold leading-none tracking-[-0.045em] ${className}`}>
      Luzu<span className="font-normal opacity-75"> Store</span>
    </span>
  );
}
