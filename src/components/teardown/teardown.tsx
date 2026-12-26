"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ANIMATED, frameAt, frameUrl, LAST_FRAME, stageAt, STAGES, WIDE, type Layout } from "./config";
import { PartLabels } from "./part-labels";
import { FrameSequence } from "./sequence";

/**
 * El equipo se desarma con el scroll y se vuelve a armar al subir. La escena queda fija con
 * `position: sticky`: no se toca el scroll del navegador y el alto está reservado por CSS desde el inicio.
 * Con movimiento reducido, sin JavaScript o en pantallas muy bajas se ve el despiece final, quieto.
 */
export function Teardown({ children }: { children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [frame, setFrame] = useState({ stage: 0, open: false });

  useEffect(() => {
    const trackEl = track.current!;
    let cancelled = false;
    let stop: (() => void) | undefined;

    const start = async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia();
      const run = (layout: Layout) => () => {
        const sequence = new FrameSequence(canvas.current!, layout, (drawn) => {
          canvas.current!.dataset.frame = String(drawn);
          const next = { stage: stageAt(drawn), open: drawn === LAST_FRAME };
          setFrame((now) => (now.stage === next.stage && now.open === next.open ? now : next));
        });
        const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
        sequence.load(connection?.saveData ? 4 : 1);
        const state = { progress: 0 };
        gsap.to(state, {
          progress: 1,
          ease: "none",
          onUpdate: () => sequence.show(frameAt(state.progress)),
          scrollTrigger: {
            trigger: trackEl,
            start: () => `top ${getComputedStyle(scene.current!).top}`,
            end: "bottom bottom",
            scrub: 0.3,
            invalidateOnRefresh: true,
          },
        });
        return () => sequence.destroy();
      };
      media.add(`${ANIMATED} and ${WIDE}`, run("escritorio"));
      media.add(`${ANIMATED} and (max-width: 63.99rem)`, run("celular"));
      stop = () => media.revert();
    };

    // Nada se descarga hasta que la sección está cerca.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || !matchMedia(ANIMATED).matches) return;
        near.disconnect();
        void start();
      },
      { rootMargin: "120% 0px" },
    );
    near.observe(trackEl);
    return () => {
      cancelled = true;
      near.disconnect();
      stop?.();
    };
  }, []);

  return (
    <div ref={track} data-testid="desarme" className="desarme:h-[340svh] lg:desarme:h-[460svh]">
      <div
        ref={scene}
        className="flex flex-col pt-14 desarme:sticky desarme:top-16 desarme:h-[calc(100svh-4rem)] desarme:pt-6 lg:desarme:top-[4.5rem] lg:desarme:h-[calc(100svh-4.5rem)] lg:desarme:pt-10"
      >
        <div className="shell grid gap-x-16 gap-y-3 lg:grid-cols-[1.5fr_1fr] lg:items-end">
          <div>{children}</div>
          <ol className="grid *:col-start-1 *:row-start-1">
            {STAGES.map((stage, i) => (
              <li
                key={stage.title}
                className={`transition-opacity duration-300 ${i === STAGES.length - 1 ? "" : "max-desarme:hidden"} ${i === frame.stage ? "" : "desarme:opacity-0"}`}
              >
                <p className="font-semibold">{stage.title}</p>
                <p className="text-base text-soft">{stage.text}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="desarme:min-h-0 desarme:flex-1 desarme:[container-type:size]">
          <div className="relative mx-auto aspect-[45/62] w-full max-w-md desarme:w-[min(100cqw,calc(100cqh*45/62))] desarme:max-w-none lg:aspect-[8/5] lg:max-w-6xl lg:desarme:w-[min(100cqw,160cqh)]">
            <Still frame={0} className="max-desarme:hidden" />
            <Still frame={LAST_FRAME} className="desarme:hidden" />
            <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full max-desarme:hidden" />
            <PartLabels visible={frame.open} />
          </div>
        </div>
        <p className="shell pb-4 text-sm text-soft max-lg:desarme:pr-24">Ilustración de referencia: el interior cambia según el modelo.</p>
      </div>
    </div>
  );
}

/** Imagen quieta: punto de partida mientras baja la secuencia, o despiece completo cuando no hay animación. */
function Still({ frame, className }: { frame: number; className: string }) {
  return (
    <picture className={className}>
      <source media={WIDE} srcSet={frameUrl("escritorio", frame)} width={1440} height={900} />
      {/* Ya viene en WebP a tamaño final; next/image no elige entre dos encuadres. */}
      <img
        src={frameUrl("celular", frame)}
        alt={frame === 0 ? "Teléfono armado, visto de frente" : "Teléfono desarmado, con sus piezas separadas"}
        width={900}
        height={1240}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 size-full"
      />
    </picture>
  );
}
